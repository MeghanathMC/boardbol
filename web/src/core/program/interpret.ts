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
import { LIMITS, rangeOf, type Expr, type Lang, type Part, type Program, type Stmt, type ValueType } from './ast';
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
  | 'done'
  | 'error';

export interface CheckView {
  /** The condition as written: "i < 5". */
  text: string;
  /** With values put in: "2 < 5". */
  sub: string;
  result: boolean;
}

export interface ExecFrame {
  event: FrameEvent;
  at: { stmt: number; part: Part } | null;
  vars: VarView[];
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

const showValue = (v: Value | null, lang: Lang): string =>
  v === null ? '?' : typeof v === 'boolean' ? (lang === 'python' ? (v ? 'True' : 'False') : String(v)) : String(v);

const hex = (addr: number) => `0x${addr.toString(16).toUpperCase()}`;

export function runProgram(program: Program, lang: Lang): RunResult {
  const blockScope = lang !== 'python';
  const scopes: Slot[][] = [[]];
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
    for (let i = scopes.length - 1; i >= 0; i -= 1) {
      const s = (scopes[i] as Slot[]).find((x) => x.name === name);
      if (s) return s;
    }
    return undefined;
  };

  const typeLabel = (t: ValueType) => (lang === 'python' ? '' : t === 'bool' ? (lang === 'java' ? 'boolean' : 'bool') : t === 'int[]' ? (lang === 'java' ? 'int[]' : 'int[]') : 'int');

  const outputLines = () => (out[out.length - 1] === '' ? out.slice(0, -1) : [...out]);

  const emit = (event: FrameEvent, at: ExecFrame['at'], captionKey: MessageKey, captionVars: MessageVars = {}, check: CheckView | null = null, error = false) => {
    if (frames.length >= LIMITS.frames - 1 && event !== 'error' && event !== 'done') throw new TooLong();
    const all = scopes.flat().sort((a, b) => a.order - b.order);
    frames.push({
      event,
      at,
      vars: all.map((s) => ({
        name: s.name,
        type: typeLabel(s.type),
        shown: s.ref !== null ? hex(s.ref) : showValue(s.value, lang),
        ref: s.ref,
        changed: changed.has(s.name),
        prev: changed.get(s.name) ?? null,
        isNew: fresh.has(s.name),
      })),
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
      level: event === 'start' || event === 'done' || event === 'error' || loopDepth === 0 || ((event === 'loopCheck' || event === 'rangeNext' || event === 'item' || event === 'rangeEnd' || event === 'scopeEnd') && loopDepth <= 1) ? 'pass' : 'detail',
      error,
    });
    changed = new Map();
    fresh = new Set();
    removed = [];
    heapTouch = null;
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
    const sub = (x: Expr): Expr => {
      switch (x.k) {
        case 'var': {
          const s = find(x.name);
          if (!s || s.ref !== null || s.value === null) return x;
          return typeof s.value === 'boolean' ? { k: 'bool', v: s.value } : { k: 'num', v: s.value };
        }
        case 'index': {
          const s = find(x.name);
          if (!s || s.ref === null) return x;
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
    return exprText(sub(e), lang);
  }

  const shownOf = (s: Slot) => (s.ref !== null ? hex(s.ref) : showValue(s.value, lang));

  const setVar = (s: Slot, v: Value) => {
    changed.set(s.name, s.value === null ? null : shownOf(s));
    s.value = s.type === 'bool' ? truthy(v) : v;
  };

  function declare(st: Extract<Stmt, { k: 'decl' }>, at: ExecFrame['at']) {
    const scope = scopes[scopes.length - 1] as Slot[];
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
      const slot: Slot = existing ?? { name: st.name, type: 'int[]', value: null, ref: null, order: order++ };
      if (!existing) scope.push(slot);
      slot.ref = addr;
      fresh.add(st.name);
      emit('decl', at, 'code.declArray', { name: st.name, n: cells.length, addr: hex(addr) });
      return;
    }
    const value = st.init ? evaluate(st.init) : null;
    if (existing) {
      if (value !== null) setVar(existing, value);
      emit('assign', at, 'code.assign', { target: st.name, expr: st.init ? exprText(st.init, lang) : '', calc: st.init ? withValuesBefore : '', value: shownOf(existing) });
      return;
    }
    const slot: Slot = { name: st.name, type: st.type, value: value === null ? null : st.type === 'bool' ? truthy(value) : value, ref: null, order: order++ };
    scope.push(slot);
    fresh.add(st.name);
    if (value === null) emit('decl', at, 'code.declEmpty', { name: st.name, type: typeLabel(st.type) });
    else emit('decl', at, st.init && st.init.k !== 'num' && st.init.k !== 'bool' ? 'code.declCalc' : 'code.decl', { name: st.name, value: shownOf(slot), expr: st.init ? exprText(st.init, lang) : '', calc: withValuesBefore });
  }

  // The substituted text has to be taken before the assignment changes the values.
  let withValuesBefore = '';
  // The statement running now, so an error points at the right line.
  let executing: ExecFrame['at'] = null;

  function exec(st: Stmt, at: ExecFrame['at'] = { stmt: st.id, part: 'head' }) {
    executing = at;
    switch (st.k) {
      case 'decl': {
        withValuesBefore = st.init && st.type !== 'int[]' ? withValues(st.init) : '';
        declare(st, at);
        return;
      }
      case 'assign': {
        const s = find(st.name);
        if (!s) throw new RunError('code.errUndeclared', { name: st.name });
        const sym = st.op === '=' ? null : (st.op.slice(0, -1) as '+' | '-' | '*' | '/' | '%');
        const target: Expr = st.index ? { k: 'index', name: st.name, i: st.index } : { k: 'var', name: st.name };
        const full: Expr = sym ? { k: 'bin', op: sym, l: target, r: st.value } : st.value;
        const calc = withValues(full);
        const v = evaluate(full);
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
        emit('assign', at, sym ? 'code.assignOp' : full.k === 'num' || full.k === 'bool' ? 'code.assignPlain' : 'code.assign', {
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
            const sub = withValues(st.cond);
            const result = truthy(evaluate(st.cond));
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
        if (blockScope) scopes.push([]);
        try {
          for (let k = 0; k < block.cells.length; k += 1) {
            const v = block.cells[k] as number;
            const scope = scopes[scopes.length - 1] as Slot[];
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
        if (blockScope) scopes.push([]);
        if (st.init) exec(st.init, { stmt: st.id, part: 'init' });
        loopDepth += 1;
        let first = true;
        try {
          for (;;) {
            if (st.cond) {
              executing = { stmt: st.id, part: 'cond' };
              const sub = withValues(st.cond);
              const result = truthy(evaluate(st.cond));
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
          (scopes[scopes.length - 1] as Slot[]).push({ name: r.name, type: 'int', value: v, ref: null, order: order++ });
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

  function closeScope(at: ExecFrame['at'], announce: boolean) {
    const gone = scopes.pop() ?? [];
    if (!gone.length) return;
    for (const s of gone) if (s.ref !== null) heap.delete(s.ref);
    removed = gone.map((s) => s.name);
    if (announce) emit('scopeEnd', at, 'code.scopeEnd', { names: removed.join(', '), lang: lang === 'c' ? 'C' : 'Java' });
  }

  function runBlock(body: Stmt[]) {
    if (blockScope) scopes.push([]);
    try {
      for (const st of body) exec(st);
    } finally {
      // Variables made inside a { } block leave quietly when it ends.
      if (blockScope) {
        const gone = scopes.pop() ?? [];
        for (const s of gone) if (s.ref !== null) heap.delete(s.ref);
        if (gone.length) removed = [...removed, ...gone.map((s) => s.name)];
      }
    }
  }

  let error: string | null = null;
  emit('start', null, 'code.start', { lang: lang === 'c' ? 'C' : lang === 'java' ? 'Java' : 'Python' });
  try {
    for (const st of program.body) exec(st);
    emit('done', null, 'code.done', { lines: outputLines().length });
  } catch (x) {
    // Unwind scopes left open by the error, keeping what the class saw.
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
  for (const s of scopes.flat()) finals[s.name] = s.ref !== null ? [...(heap.get(s.ref)?.cells ?? [])] : (s.value ?? 0);
  return { frames, output: outputLines(), finals, error };
}

