/**
 * Run a teaching program and record what the computer does, frame by frame:
 * the line running, every variable in stack memory, arrays on the heap, the
 * output so far, and the check a loop or if is making. Pure.
 *
 * The board draws these frames; nothing on screen is guessed. Language rules
 * that differ are honoured: C and Java drop a loop's counter when the loop
 * ends, Python keeps it; Python's range() is worked out once; C/Java division
 * truncates, Python's // floors.
 */
import type { MessageKey, MessageVars } from '../types';
import { LIMITS, rangeOf, type CallExpr, type Expr, type FuncDef, type Lang, type Part, type Program, type Stmt, type ValueType } from './ast';
import { exprText } from './render';

export type Value = number | boolean;

export interface VarView {
  name: string;
  /** Type as the language writes it ("int", "boolean"); empty for Python. */
  type: string;
  /** What the box shows: "5", "true", "?" (no value yet), or an address for arrays. */
  shown: string;
  /** Address of the heap block this variable points to (arrays). */
  ref: number | null;
  changed: boolean;
  /** Old value, struck through, when it just changed. */
  prev: string | null;
  isNew: boolean;
}

export interface HeapView {
  addr: number;
  owner: string;
  cells: number[];
  active: number | null;
  activeKind: 'read' | 'write' | null;
}

export type FrameEvent =
  | 'start'
  | 'decl'
  | 'assign'
  | 'incr'
  | 'loopCheck'
  | 'ifCheck'
  | 'rangeStart'
  | 'rangeNext'
  | 'rangeEnd'
  | 'update'
  | 'item'
  | 'scopeEnd'
  | 'print'
  | 'break'
  | 'continue'
  | 'call'
  | 'return'
  | 'done'
  | 'error';

export interface CheckView {
  /** The condition as written: "i < 5". */
  text: string;
  /** With values put in: "2 < 5". */
  sub: string;
  result: boolean;
}

/** One function's memory on the call stack. */
export interface StackView {
  /** "main()", "global" (Python), or "fact(n=3)". */
  label: string;
  name: string;
  vars: VarView[];
  /** The frame running now (the top of the stack). */
  active: boolean;
}

export interface ExecFrame {
  event: FrameEvent;
  at: { stmt: number; part: Part } | null;
  /** Variables of the running function (the top frame). */
  vars: VarView[];
  /** Every frame, main first, the running one last. */
  stack: StackView[];
  /** A value on its way back to the caller: "return 6". */
  returning: { text: string; calc: string; value: string } | null;
  heap: HeapView[];
  output: string[];
  check: CheckView | null;
  /** Variables that just left memory (shown fading out). */
  removed: string[];
  captionKey: MessageKey;
  captionVars: MessageVars;
  level: 'detail' | 'pass';
  error: boolean;
}

export interface RunResult {
  frames: ExecFrame[];
  output: string[];
  /** Final values (for tests): name -> number/boolean, arrays as number[]. */
  finals: Record<string, Value | number[]>;
  error: string | null;
}

interface Slot {
  name: string;
  type: ValueType;
  value: Value | null;
  ref: number | null;
  order: number;
  /** This function made the array (it goes when the function ends); a parameter only points at it. */
  owned?: boolean;
}

interface CallFrame {
  name: string;
  label: string;
  scopes: Slot[][];
}

class RunError extends Error {
  constructor(
    readonly key: MessageKey,
    readonly vars: MessageVars,
  ) {
    super(key);
  }
}

class Break {}
class Continue {}
class TooLong {}
class Return {
  constructor(readonly value: Value | null) {}
}

const showValue = (v: Value | null, lang: Lang): string =>
  v === null ? '?' : typeof v === 'boolean' ? (lang === 'python' ? (v ? 'True' : 'False') : String(v)) : String(v);

const hex = (addr: number) => `0x${addr.toString(16).toUpperCase()}`;

export function runProgram(program: Program, lang: Lang): RunResult {
  const blockScope = lang !== 'python';
  const mainLabel = lang === 'python' ? 'global' : 'main()';
  const stack: CallFrame[] = [{ name: 'main', label: mainLabel, scopes: [[]] }];
  const top = () => stack[stack.length - 1] as CallFrame;
  const sc = () => top().scopes;
  const funcs = new Map<string, FuncDef>((program.functions ?? []).map((f) => [f.name, f]));
  // What each call expression gave back last time, for captions like "3 * 2 = 6".
  const callResults = new Map<Expr, Value>();
  let returning: ExecFrame['returning'] = null;
  const heap = new Map<number, { owner: string; cells: number[] }>();
  let nextAddr = 0x1a40;
  let order = 0;
  const out: string[] = [''];
  const frames: ExecFrame[] = [];
  let loopDepth = 0;

  // Per-frame change tracking.
  let changed = new Map<string, string | null>(); // name -> previous shown value
  let fresh = new Set<string>();
  let removed: string[] = [];
  let heapTouch: { addr: number; index: number; kind: 'read' | 'write' } | null = null;

  const find = (name: string): Slot | undefined => {
    for (let i = sc().length - 1; i >= 0; i -= 1) {
      const s = (sc()[i] as Slot[]).find((x) => x.name === name);
      if (s) return s;
    }
    return undefined;
  };

  const typeLabel = (t: ValueType) => (lang === 'python' ? '' : t === 'bool' ? (lang === 'java' ? 'boolean' : 'bool') : t === 'int[]' ? (lang === 'java' ? 'int[]' : 'int[]') : 'int');

  const outputLines = () => (out[out.length - 1] === '' ? out.slice(0, -1) : [...out]);

  const emit = (event: FrameEvent, at: ExecFrame['at'], captionKey: MessageKey, captionVars: MessageVars = {}, check: CheckView | null = null, error = false) => {
    if (frames.length >= LIMITS.frames - 1 && event !== 'error' && event !== 'done') throw new TooLong();
    const view = (f: CallFrame, active: boolean): VarView[] =>
      f.scopes
        .flat()
        .sort((a, b) => a.order - b.order)
        .map((s) => ({
          name: s.name,
          type: typeLabel(s.type),
          shown: s.ref !== null ? hex(s.ref) : showValue(s.value, lang),
          ref: s.ref,
          changed: active && changed.has(s.name),
          prev: active ? (changed.get(s.name) ?? null) : null,
          isNew: active && fresh.has(s.name),
        }));
    const stackView = stack.map((f, i) => ({ label: f.label, name: f.name, vars: view(f, i === stack.length - 1), active: i === stack.length - 1 }));
    frames.push({
      event,
      at,
      vars: stackView[stackView.length - 1]?.vars ?? [],
      stack: stackView,
      returning,
      heap: [...heap.entries()].map(([addr, b]) => ({
        addr,
        owner: b.owner,
        cells: [...b.cells],
        active: heapTouch && heapTouch.addr === addr ? heapTouch.index : null,
        activeKind: heapTouch && heapTouch.addr === addr ? heapTouch.kind : null,
      })),
      output: outputLines(),
      check,
      removed,
      captionKey,
      captionVars,
      level: event === 'start' || event === 'done' || event === 'error' || event === 'call' || event === 'return' || loopDepth === 0 || ((event === 'loopCheck' || event === 'rangeNext' || event === 'item' || event === 'rangeEnd' || event === 'scopeEnd') && loopDepth <= 1) ? 'pass' : 'detail',
      error,
    });
    changed = new Map();
    fresh = new Set();
    removed = [];
    heapTouch = null;
    returning = null;
  };

  const big = (v: number) => {
    if (!Number.isFinite(v) || Math.abs(v) > LIMITS.maxAbs) throw new RunError('code.errBig', { max: LIMITS.maxAbs.toLocaleString('en-IN') });
    return v;
  };

  const arrayOf = (name: string) => {
    const s = find(name);
    if (!s) throw new RunError('code.errUndeclared', { name });
    if (s.ref === null) throw new RunError('code.errNotArray', { name });
    return { slot: s, block: heap.get(s.ref) as { owner: string; cells: number[] } };
  };

  const indexOk = (name: string, i: number, n: number): number => {
    const j = lang === 'python' && i < 0 ? n + i : i;
    if (j < 0 || j >= n) throw new RunError('code.errBounds', { name, index: i, last: n - 1 });
    return j;
  };

  function evaluate(e: Expr): Value {
    switch (e.k) {
      case 'num':
        return e.v;
      case 'bool':
        return e.v;
      case 'str':
        throw new RunError('code.errText', {});
      case 'var': {
        const s = find(e.name);
        if (!s) throw new RunError('code.errUndeclared', { name: e.name });
        if (s.ref !== null) throw new RunError('code.errArrayValue', { name: e.name });
        if (s.value === null) throw new RunError('code.errNoValue', { name: e.name });
        return s.value;
      }
      case 'index': {
        const { slot, block } = arrayOf(e.name);
        const j = indexOk(e.name, num(evaluate(e.i)), block.cells.length);
        heapTouch = { addr: slot.ref as number, index: j, kind: 'read' };
        return block.cells[j] as number;
      }
      case 'len':
        return arrayOf(e.name).block.cells.length;
      case 'arr':
      case 'newArr':
        throw new RunError('code.errArrayValue', { name: '[…]' });
      case 'call': {
        const v = callFunction(e);
        if (v === null) throw new RunError('code.errVoidValue', { name: e.name });
        return v;
      }
      case 'un': {
        const v = evaluate(e.e);
        return e.op === '!' ? !truthy(v) : big(-num(v));
      }
      case 'bin': {
        if (e.op === '&&') return truthy(evaluate(e.l)) ? truthy(evaluate(e.r)) : false;
        if (e.op === '||') return truthy(evaluate(e.l)) ? true : truthy(evaluate(e.r));
        const a = evaluate(e.l);
        const b = evaluate(e.r);
        switch (e.op) {
          case '==':
            return num(a) === num(b);
          case '!=':
            return num(a) !== num(b);
          case '<':
            return num(a) < num(b);
          case '<=':
            return num(a) <= num(b);
          case '>':
            return num(a) > num(b);
          case '>=':
            return num(a) >= num(b);
          case '+':
            return big(num(a) + num(b));
          case '-':
            return big(num(a) - num(b));
          case '*':
            return big(num(a) * num(b));
          case '/': {
            if (num(b) === 0) throw new RunError('code.errDivZero', { expr: exprText(e, lang) });
            const q = num(a) / num(b);
            return lang === 'python' ? Math.floor(q) : Math.trunc(q);
          }
          case '%': {
            if (num(b) === 0) throw new RunError('code.errDivZero', { expr: exprText(e, lang) });
            const r = num(a) % num(b);
            return lang === 'python' && r !== 0 && Math.sign(r) !== Math.sign(num(b)) ? r + num(b) : r === 0 ? 0 : r;
          }
        }
      }
    }
    return 0;
  }

  const num = (v: Value): number => (typeof v === 'boolean' ? (v ? 1 : 0) : v);
  const truthy = (v: Value): boolean => (typeof v === 'boolean' ? v : v !== 0);

  /** The expression with each variable replaced by its value: "sum + i" -> "3 + 2". */
  function withValues(e: Expr): string {
    const touched = heapTouch;
    const sub = (x: Expr): Expr => {
      switch (x.k) {
        case 'call': {
          const v = callResults.get(x);
          return v === undefined ? x : typeof v === 'boolean' ? { k: 'bool', v } : { k: 'num', v };
        }
        case 'var': {
          const s = find(x.name);
          if (!s || s.ref !== null || s.value === null) return x;
          return typeof s.value === 'boolean' ? { k: 'bool', v: s.value } : { k: 'num', v: s.value };
        }
        case 'index': {
          const s = find(x.name);
          if (!s || s.ref === null || hasCall(x.i)) return x;
          try {
            const cells = heap.get(s.ref)?.cells ?? [];
            const iv = num(evaluate(x.i));
            const j = lang === 'python' && iv < 0 ? cells.length + iv : iv;
            heapTouch = null;
            return j >= 0 && j < cells.length ? { k: 'num', v: cells[j] as number } : x;
          } catch {
            return x;
          }
        }
        case 'len': {
          const s = find(x.name);
          return s && s.ref !== null ? { k: 'num', v: heap.get(s.ref)?.cells.length ?? 0 } : x;
        }
        case 'bin':
          return { ...x, l: sub(x.l), r: sub(x.r) };
        case 'un':
          return { ...x, e: sub(x.e) };
        default:
          return x;
      }
    };
    const text = exprText(sub(e), lang);
    heapTouch = touched;
    return text;
  }

  const shownOf = (s: Slot) => (s.ref !== null ? hex(s.ref) : showValue(s.value, lang));

  const setVar = (s: Slot, v: Value) => {
    changed.set(s.name, s.value === null ? null : shownOf(s));
    s.value = s.type === 'bool' ? truthy(v) : v;
  };

  function declare(st: Extract<Stmt, { k: 'decl' }>, at: ExecFrame['at']) {
    const scope = sc()[sc().length - 1] as Slot[];
    // Python: assigning again to an existing name just changes it.
    const existing = lang === 'python' ? find(st.name) : scope.find((x) => x.name === st.name);
    if (existing && lang !== 'python') throw new RunError('code.errRedeclared', { name: st.name });
    if (st.type === 'int[]') {
      const init = st.init;
      let cells: number[] = [];
      if (init?.k === 'arr') cells = init.items.map((x) => num(evaluate(x)));
      else if (init?.k === 'newArr') {
        const n = num(evaluate(init.size));
        if (n < 0 || n > LIMITS.arrayCells) throw new RunError('code.errArraySize', { max: LIMITS.arrayCells });
        cells = Array.from({ length: n }, () => 0);
      }
      if (cells.length > LIMITS.arrayCells) throw new RunError('code.errArraySize', { max: LIMITS.arrayCells });
      const addr = nextAddr;
      nextAddr += 0x40;
      heap.set(addr, { owner: st.name, cells });
      const slot: Slot = existing ?? { name: st.name, type: 'int[]', value: null, ref: null, order: order++, owned: true };
      if (!existing) scope.push(slot);
      slot.ref = addr;
      fresh.add(st.name);
      emit('decl', at, 'code.declArray', { name: st.name, n: cells.length, addr: hex(addr) });
      return;
    }
    const value = st.init ? evaluate(st.init) : null;
    // Worked out after the value, so a call shows what it gave back.
    withValuesBefore = st.init ? withValues(st.init) : '';
    const fromCall = st.init?.k === 'call';
    if (existing) {
      if (value !== null) setVar(existing, value);
      emit('assign', at, fromCall ? 'code.assignCall' : 'code.assign', { target: st.name, expr: st.init ? exprText(st.init, lang) : '', calc: st.init ? withValuesBefore : '', value: shownOf(existing) });
      return;
    }
    const slot: Slot = { name: st.name, type: st.type, value: value === null ? null : st.type === 'bool' ? truthy(value) : value, ref: null, order: order++ };
    scope.push(slot);
    fresh.add(st.name);
    if (value === null) emit('decl', at, 'code.declEmpty', { name: st.name, type: typeLabel(st.type) });
    else emit('decl', at, fromCall ? 'code.declCall' : st.init && st.init.k !== 'num' && st.init.k !== 'bool' ? 'code.declCalc' : 'code.decl', { name: st.name, value: shownOf(slot), expr: st.init ? exprText(st.init, lang) : '', calc: withValuesBefore });
  }

  // The substituted text has to be taken before the assignment changes the values.
  let withValuesBefore = '';
  // The statement running now, so an error points at the right line.
  let executing: ExecFrame['at'] = null;

  function exec(st: Stmt, at: ExecFrame['at'] = { stmt: st.id, part: 'head' }) {
    executing = at;
    switch (st.k) {
      case 'decl': {
        declare(st, at);
        return;
      }
      case 'assign': {
        const s = find(st.name);
        if (!s) throw new RunError('code.errUndeclared', { name: st.name });
        const sym = st.op === '=' ? null : (st.op.slice(0, -1) as '+' | '-' | '*' | '/' | '%');
        const target: Expr = st.index ? { k: 'index', name: st.name, i: st.index } : { k: 'var', name: st.name };
        const full: Expr = sym ? { k: 'bin', op: sym, l: target, r: st.value } : st.value;
        const v = evaluate(full);
        const calc = withValues(full);
        const targetText = st.index ? `${st.name}[${exprText(st.index, lang)}]` : st.name;
        if (st.index) {
          const { slot, block } = arrayOf(st.name);
          const j = indexOk(st.name, num(evaluate(st.index)), block.cells.length);
          block.cells[j] = num(v);
          heapTouch = { addr: slot.ref as number, index: j, kind: 'write' };
          emit('assign', at, 'code.assignCell', { target: targetText, calc, value: num(v), index: j });
          return;
        }
        if (s.ref !== null) throw new RunError('code.errArrayValue', { name: st.name });
        setVar(s, v);
        const opText = lang === 'python' && st.op === '/=' ? '//=' : st.op;
        emit('assign', at, sym ? 'code.assignOp' : full.k === 'call' ? 'code.assignCall' : full.k === 'num' || full.k === 'bool' ? 'code.assignPlain' : 'code.assign', {
          target: targetText,
          op: opText,
          expr: exprText(full, lang),
          calc,
          value: shownOf(s),
        });
        return;
      }
      case 'incr': {
        const s = find(st.name);
        if (!s) throw new RunError('code.errUndeclared', { name: st.name });
        const before = s.value === null ? null : shownOf(s);
        if (s.value === null) throw new RunError('code.errNoValue', { name: st.name });
        setVar(s, big(num(s.value) + st.delta));
        emit(at?.part === 'update' ? 'update' : 'incr', at, at?.part === 'update' ? 'code.update' : 'code.incr', {
          text: lang === 'python' ? `${st.name} ${st.delta > 0 ? '+=' : '-='} 1` : `${st.name}${st.delta > 0 ? '++' : '--'}`,
          name: st.name,
          from: before ?? '?',
          value: shownOf(s),
        });
        return;
      }
      case 'print': {
        const text = st.parts.map((p) => (p.k === 'str' ? p.v : showValue(evaluate(p), lang))).join('');
        const chunks = text.split('\n');
        out[out.length - 1] = (out[out.length - 1] ?? '') + (chunks[0] ?? '');
        for (const c of chunks.slice(1)) out.push(c);
        if (st.newline) out.push('');
        emit('print', at, 'code.print', { text: text.replace(/\n/g, ' ') || ' ' });
        return;
      }
      case 'callStmt':
        callFunction(st.call);
        return;
      case 'return': {
        const v = st.value ? evaluate(st.value) : null;
        const calc = st.value ? withValues(st.value) : '';
        const text = st.value ? exprText(st.value, lang) : '';
        const caller = stack[stack.length - 2];
        if (v !== null) returning = { text, calc, value: showValue(v, lang) };
        emit(
          'return',
          at,
          !caller ? 'code.returnMain' : v === null ? 'code.returnVoid' : st.value && (st.value.k === 'num' || st.value.k === 'bool' || st.value.k === 'var') ? 'code.returnPlain' : 'code.return',
          { name: top().name, expr: text, calc, value: v === null ? '' : showValue(v, lang), caller: caller?.label ?? '' },
        );
        throw new Return(v);
      }
      case 'break':
        emit('break', at, 'code.break');
        throw new Break();
      case 'continue':
        emit('continue', at, 'code.continue');
        throw new Continue();
      case 'if': {
        const result = truthy(evaluate(st.cond));
        const check = { text: exprText(st.cond, lang), sub: withValues(st.cond), result };
        emit('ifCheck', { stmt: st.id, part: 'head' }, result ? 'code.ifTrue' : st.else ? 'code.ifFalseElse' : 'code.ifFalse', { cond: check.text, sub: check.sub }, check);
        if (result) runBlock(st.then);
        else if (st.else) runBlock(st.else);
        return;
      }
      case 'while': {
        loopDepth += 1;
        let first = true;
        try {
          for (;;) {
            const result = truthy(evaluate(st.cond));
            const sub = withValues(st.cond);
            const check = { text: exprText(st.cond, lang), sub, result };
            emit('loopCheck', { stmt: st.id, part: 'head' }, result ? (first ? 'code.checkTrueFirst' : 'code.checkTrue') : 'code.checkFalse', { cond: check.text, sub }, check);
            first = false;
            if (!result) break;
            try {
              runBlock(st.body);
            } catch (x) {
              if (x instanceof Break) break;
              if (!(x instanceof Continue)) throw x;
            }
          }
        } finally {
          loopDepth -= 1;
        }
        return;
      }
      case 'forEach': {
        const { slot, block } = arrayOf(st.arr);
        loopDepth += 1;
        if (blockScope) sc().push([]);
        try {
          for (let k = 0; k < block.cells.length; k += 1) {
            const v = block.cells[k] as number;
            const scope = sc()[sc().length - 1] as Slot[];
            const s = find(st.name);
            if (s && (lang === 'python' || scope.includes(s))) setVar(s, v);
            else {
              scope.push({ name: st.name, type: 'int', value: v, ref: null, order: order++ });
              fresh.add(st.name);
            }
            heapTouch = { addr: slot.ref as number, index: k, kind: 'read' };
            emit('item', { stmt: st.id, part: 'item' }, 'code.item', { name: st.name, arr: st.arr, index: k, value: v });
            try {
              runBlock(st.body);
            } catch (x) {
              if (x instanceof Break) break;
              if (!(x instanceof Continue)) throw x;
            }
          }
        } finally {
          loopDepth -= 1;
        }
        emit('rangeEnd', { stmt: st.id, part: 'head' }, 'code.itemEnd', { arr: st.arr });
        if (blockScope) closeScope({ stmt: st.id, part: 'end' }, true);
        return;
      }
      case 'for': {
        const range = lang === 'python' ? rangeOf(st) : null;
        if (range) return pythonRange(st, range);
        if (blockScope) sc().push([]);
        if (st.init) exec(st.init, { stmt: st.id, part: 'init' });
        loopDepth += 1;
        let first = true;
        try {
          for (;;) {
            if (st.cond) {
              executing = { stmt: st.id, part: 'cond' };
              const result = truthy(evaluate(st.cond));
              const sub = withValues(st.cond);
              const check = { text: exprText(st.cond, lang), sub, result };
              emit('loopCheck', { stmt: st.id, part: 'cond' }, result ? (first ? 'code.checkTrueFirst' : 'code.checkTrue') : 'code.checkFalse', { cond: check.text, sub }, check);
              if (!result) break;
            }
            first = false;
            try {
              runBlock(st.body);
            } catch (x) {
              if (x instanceof Break) break;
              if (!(x instanceof Continue)) throw x;
            }
            if (st.update) exec(st.update, { stmt: st.id, part: 'update' });
          }
        } finally {
          loopDepth -= 1;
        }
        if (blockScope) closeScope({ stmt: st.id, part: 'end' }, true);
        return;
      }
    }
  }

  /** Python: range(...) is worked out once; the counter takes each number in turn. */
  function pythonRange(st: Extract<Stmt, { k: 'for' }>, r: NonNullable<ReturnType<typeof rangeOf>>) {
    const start = num(evaluate(r.start));
    const end = num(evaluate(r.end));
    const nums: number[] = [];
    for (let v = start; r.step > 0 ? v < end : v > end; v += r.step) {
      nums.push(v);
      if (nums.length > LIMITS.frames) break;
    }
    const args = [start, end, ...(r.step !== 1 ? [r.step] : [])].join(', ');
    const list = nums.length > 8 ? `${nums.slice(0, 6).join(', ')}, …, ${nums[nums.length - 1]}` : nums.join(', ');
    emit('rangeStart', { stmt: st.id, part: 'cond' }, nums.length ? 'code.rangeStart' : 'code.rangeEmpty', { args, list, n: nums.length });
    loopDepth += 1;
    try {
      for (const v of nums) {
        const s = find(r.name);
        if (s) setVar(s, v);
        else {
          (sc()[sc().length - 1] as Slot[]).push({ name: r.name, type: 'int', value: v, ref: null, order: order++ });
          fresh.add(r.name);
        }
        emit('rangeNext', { stmt: st.id, part: 'init' }, 'code.rangeNext', { name: r.name, value: v });
        try {
          runBlock(st.body);
        } catch (x) {
          if (x instanceof Break) break;
          if (!(x instanceof Continue)) throw x;
        }
      }
    } finally {
      loopDepth -= 1;
    }
    const s = find(r.name);
    emit('rangeEnd', { stmt: st.id, part: 'cond' }, s ? 'code.rangeEnd' : 'code.rangeEndNone', { name: r.name, value: s ? shownOf(s) : '' });
  }

  /**
   * Call a function: work out the arguments here, push a new frame with the
   * parameters, run the body, and come back with the returned value (null
   * for a void function). Arrays are passed by reference: the parameter
   * holds the same address, so both frames point at one block on the heap.
   */
  function callFunction(c: CallExpr): Value | null {
    const f = funcs.get(c.name);
    if (!f) throw new RunError('code.errUnknownFn', { name: c.name });
    if (c.args.length !== f.params.length) throw new RunError('code.errArgs', { name: f.name, n: f.params.length, m: c.args.length });
    if (stack.length > LIMITS.callDepth) throw new RunError('code.errDepth', { max: LIMITS.callDepth });
    const args = f.params.map((p, i) => {
      const a = c.args[i] as Expr;
      if (p.type === 'int[]') {
        if (a.k !== 'var') throw new RunError('code.errArgArray', { name: p.name });
        return { ref: arrayOf(a.name).slot.ref as number, value: null };
      }
      return { ref: null, value: evaluate(a) };
    });
    const shownArg = (a: { ref: number | null; value: Value | null }) => (a.ref !== null ? hex(a.ref) : showValue(a.value, lang));
    const caller = top();
    const label = `${f.name}(${f.params.map((p, i) => (f.params.length === 1 ? shownArg(args[i] as { ref: number | null; value: Value | null }) : `${p.name}=${shownArg(args[i] as { ref: number | null; value: Value | null })}`)).join(', ')})`;
    const frame: CallFrame = { name: f.name, label, scopes: [[]] };
    stack.push(frame);
    f.params.forEach((p, i) => {
      const a = args[i] as { ref: number | null; value: Value | null };
      (frame.scopes[0] as Slot[]).push({ name: p.name, type: p.type, value: a.value, ref: a.ref, order: order++ });
      fresh.add(p.name);
    });
    const params = f.params.map((p, i) => `${p.name} = ${shownArg(args[i] as { ref: number | null; value: Value | null })}`).join(', ');
    emit('call', { stmt: f.id, part: 'head' }, params ? 'code.call' : 'code.callNoArgs', { call: `${f.name}(${args.map(shownArg).join(', ')})`, name: f.name, params, caller: caller.label });
    const savedLoop = loopDepth;
    loopDepth = 0;
    let result: Value | null = null;
    try {
      runBlock(f.body);
      if (f.ret !== 'void') throw new RunError('code.errNoReturn', { name: f.name });
      emit('return', { stmt: f.id, part: 'end' }, 'code.returnVoid', { name: f.name, caller: caller.label, expr: '', calc: '', value: '' });
    } catch (x) {
      if (x instanceof Return) result = x.value;
      else if (x instanceof Break || x instanceof Continue) throw new RunError('code.errBreak', {});
      else throw x;
    } finally {
      loopDepth = savedLoop;
    }
    if (f.ret !== 'void' && result === null) throw new RunError('code.errNoReturn', { name: f.name });
    // The frame leaves the stack, with any array this call made.
    for (const s of frame.scopes.flat()) if (s.ref !== null && s.owned) heap.delete(s.ref);
    stack.pop();
    if (result !== null) callResults.set(c, result);
    return result;
  }

  function closeScope(at: ExecFrame['at'], announce: boolean) {
    const gone = sc().pop() ?? [];
    if (!gone.length) return;
    for (const s of gone) if (s.ref !== null && s.owned) heap.delete(s.ref);
    removed = gone.map((s) => s.name);
    if (announce) emit('scopeEnd', at, 'code.scopeEnd', { names: removed.join(', '), lang: lang === 'c' ? 'C' : 'Java' });
  }

  function runBlock(body: Stmt[]) {
    if (blockScope) sc().push([]);
    try {
      for (const st of body) exec(st);
    } finally {
      // Variables made inside a { } block leave quietly when it ends.
      if (blockScope) {
        const gone = sc().pop() ?? [];
        for (const s of gone) if (s.ref !== null && s.owned) heap.delete(s.ref);
        if (gone.length) removed = [...removed, ...gone.map((s) => s.name)];
      }
    }
  }

  let error: string | null = null;
  emit('start', null, 'code.start', { lang: lang === 'c' ? 'C' : lang === 'java' ? 'Java' : 'Python' });
  try {
    try {
      for (const st of program.body) exec(st);
    } catch (x) {
      // `return` in main ends the program early.
      if (!(x instanceof Return)) throw x;
    }
    emit('done', null, 'code.done', { lines: outputLines().length });
  } catch (x) {
    if (x instanceof TooLong) {
      error = 'too long';
      emit('error', frames[frames.length - 1]?.at ?? null, 'code.errSteps', { n: LIMITS.frames }, null, true);
    } else if (x instanceof RunError) {
      error = x.key;
      emit('error', lastAt(), x.key, x.vars, null, true);
    } else if (x instanceof Break || x instanceof Continue) {
      error = 'break outside loop';
      emit('error', lastAt(), 'code.errBreak', {}, null, true);
    } else throw x;
  }

  function lastAt() {
    return executing ?? frames[frames.length - 1]?.at ?? null;
  }

  const finals: RunResult['finals'] = {};
  for (const s of (stack[0] as CallFrame).scopes.flat()) finals[s.name] = s.ref !== null ? [...(heap.get(s.ref)?.cells ?? [])] : (s.value ?? 0);
  return { frames, output: outputLines(), finals, error };
}

function hasCall(e: Expr): boolean {
  switch (e.k) {
    case 'call':
      return true;
    case 'bin':
      return hasCall(e.l) || hasCall(e.r);
    case 'un':
      return hasCall(e.e);
    case 'index':
      return hasCall(e.i);
    default:
      return false;
  }
}
