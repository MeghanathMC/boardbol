/**
 * Python (the teaching subset). Blocks come from indentation; a counting
 * `for i in range(a, b, step)` becomes the same for loop C and Java use, so
 * one program can be shown in all three. Pure.
 */
import { eachStmt, ProgramError, type AssignOp, type Expr, type FuncDef, type Program, type Stmt, type ValueType } from '../ast';
import { fstringParts, lex, parseExpr, Stream } from './lex';

interface Line {
  indent: number;
  text: string;
  no: number;
}

/** Drop a # comment, but not a # inside a string. */
function stripComment(text: string): string {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '#') return text.slice(0, i);
  }
  return text;
}

export function parsePython(src: string): Program {
  const lines: Line[] = [];
  src.split('\n').forEach((raw, i) => {
    const text = stripComment(raw.replace(/\t/g, '    ')).trimEnd();
    if (!text.trim()) return;
    lines.push({ indent: text.length - text.trimStart().length, text: text.trim(), no: i + 1 });
  });
  const declared = new Set<string>();
  const functions: FuncDef[] = [];
  const ctx: Ctx = { lines, pos: 0, declared, functions, inDef: false };
  const body = suite(ctx, lines[0]?.indent ?? 0);
  if (ctx.pos < lines.length) {
    const l = lines[ctx.pos] as Line;
    throw new ProgramError(l.no, 'this line is indented more than the lines around it');
  }
  return functions.length ? { body, functions } : { body };
}

/** def name(a, b): — a function with its own memory; parameters used as arrays are int arrays. */
function defStmt(c: Ctx, l: Line): null {
  if (c.inDef) throw new ProgramError(l.no, 'functions inside functions aren\'t supported');
  const m = /^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$/.exec(l.text);
  if (!m) throw new ProgramError(l.no, 'write a function like: def add(a, b):');
  const name = m[1] as string;
  if (c.functions.some((f) => f.name === name)) throw new ProgramError(l.no, `there are two functions called ${name}`);
  const names = (m[2] as string).split(',').map((x) => x.trim()).filter(Boolean);
  for (const n of names) if (!/^[A-Za-z_]\w*$/.test(n)) throw new ProgramError(l.no, `"${n}" can't be a parameter (no default values yet)`);
  const inner: Ctx = { ...c, declared: new Set(names), inDef: true };
  const body = child(inner, l);
  c.pos = inner.pos;
  const arrays = new Set<string>();
  let returnsValue = false;
  let returnsBool = true;
  eachStmt(body, (st) => {
    const scan = (e: Expr | null | undefined) => {
      if (!e) return;
      if ((e.k === 'index' || e.k === 'len') && names.includes(e.name)) arrays.add(e.name);
      if (e.k === 'bin') { scan(e.l); scan(e.r); }
      if (e.k === 'un') scan(e.e);
      if (e.k === 'index') scan(e.i);
      if (e.k === 'call') e.args.forEach(scan);
    };
    if (st.k === 'forEach' && names.includes(st.arr)) arrays.add(st.arr);
    if (st.k === 'assign' && st.index && names.includes(st.name)) arrays.add(st.name);
    if (st.k === 'return' && st.value) {
      returnsValue = true;
      if (typeOf(st.value) !== 'bool') returnsBool = false;
    }
    if (st.k === 'decl') scan(st.init);
    if (st.k === 'assign') { scan(st.value); scan(st.index); }
    if (st.k === 'print') st.parts.forEach(scan);
    if (st.k === 'if' || st.k === 'while') scan(st.cond);
    if (st.k === 'return') scan(st.value);
    if (st.k === 'callStmt') scan(st.call);
  });
  c.functions.push({ id: id0, name, params: names.map((n) => ({ name: n, type: arrays.has(n) ? 'int[]' : 'int' })), ret: returnsValue ? (returnsBool ? 'bool' : 'int') : 'void', body });
  return null;
}

interface Ctx {
  lines: Line[];
  pos: number;
  declared: Set<string>;
  functions: FuncDef[];
  inDef: boolean;
}

function suite(c: Ctx, indent: number): Stmt[] {
  const out: Stmt[] = [];
  while (c.pos < c.lines.length) {
    const l = c.lines[c.pos] as Line;
    if (l.indent < indent) break;
    if (l.indent > indent) throw new ProgramError(l.no, 'this line is indented more than the lines around it');
    c.pos += 1;
    const st = statement(c, l);
    if (st) out.push(st);
  }
  return out;
}

/** The block under a line ending in ":". */
function child(c: Ctx, head: Line): Stmt[] {
  const next = c.lines[c.pos];
  if (!next || next.indent <= head.indent) throw new ProgramError(head.no, 'the lines after ":" need to be indented');
  return suite(c, next.indent);
}

const id0 = 0;

function exprOf(text: string, no: number): Expr {
  const s = new Stream(lex(text, no));
  const e = parseExpr(s, 'python');
  if (s.peek().t !== 'end') throw new ProgramError(no, `couldn't read "${s.peek().v}" here`);
  return e;
}

function headExpr(l: Line, keyword: string): Expr {
  if (!l.text.endsWith(':')) throw new ProgramError(l.no, `${keyword} needs a ":" at the end`);
  return exprOf(l.text.slice(keyword.length, -1).trim(), l.no);
}

function typeOf(e: Expr): ValueType {
  if (e.k === 'arr' || e.k === 'newArr') return 'int[]';
  if (e.k === 'bool' || (e.k === 'un' && e.op === '!')) return 'bool';
  if (e.k === 'bin' && ['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(e.op)) return 'bool';
  return 'int';
}

/** print(a, b, end="") -> parts with Python's spaces between values. */
function printStmt(l: Line): Stmt {
  const inner = l.text.slice(l.text.indexOf('(') + 1, l.text.lastIndexOf(')'));
  const s = new Stream(lex(inner, l.no));
  const parts: Expr[] = [];
  let newline = true;
  let first = true;
  while (s.peek().t !== 'end') {
    if (s.peek().t === 'id' && s.is('=', 1)) {
      const kw = s.next().v;
      s.next();
      const v = s.next();
      if (kw === 'end' && v.t === 'str') newline = v.v.endsWith('\n') ? true : (v.v && parts.push({ k: 'str', v: v.v }), false);
      else throw new ProgramError(l.no, `print(${kw}=...) isn't supported`);
    } else {
      if (!first) parts.push({ k: 'str', v: ' ' });
      const t = s.peek();
      if (t.t === 'fstr') {
        s.next();
        parts.push(...fstringParts(t.v, l.no));
      } else parts.push(parseExpr(s, 'python'));
      first = false;
    }
    if (!s.eat(',')) break;
  }
  if (s.peek().t !== 'end') throw new ProgramError(l.no, `couldn't read "${s.peek().v}" in print`);
  // Merge neighbouring strings ("i =" + " ") for a cleaner program.
  const merged: Expr[] = [];
  for (const p of parts) {
    const last = merged[merged.length - 1];
    if (p.k === 'str' && last?.k === 'str') merged[merged.length - 1] = { k: 'str', v: last.v + p.v };
    else merged.push(p);
  }
  return { k: 'print', id: id0, parts: merged, newline };
}

function statement(c: Ctx, l: Line): Stmt | null {
  const text = l.text;
  const word = /^[A-Za-z_]\w*/.exec(text)?.[0] ?? '';
  switch (word) {
    case 'pass':
      return null;
    case 'break':
    case 'continue':
      return { k: word, id: id0 };
    case 'def':
      return defStmt(c, l);
    case 'return':
      if (!c.inDef) throw new ProgramError(l.no, 'return only works inside a function');
      return { k: 'return', id: id0, value: text === 'return' ? null : exprOf(text.slice(6).trim(), l.no) };
    case 'import':
    case 'from':
      throw new ProgramError(l.no, 'imports aren\'t supported');
    case 'print':
      if (text.startsWith('print(') && text.endsWith(')')) return printStmt(l);
      if (text.startsWith('print(')) throw new ProgramError(l.no, 'print( is missing its closing )');
      if (/^print\s+\S/.test(text)) throw new ProgramError(l.no, 'Python 3 needs brackets: print(...)');
      break;
    case 'while':
      return { k: 'while', id: id0, cond: headExpr(l, 'while'), body: child(c, l) };
    case 'if':
      return ifStmt(c, l, 'if');
    case 'elif':
    case 'else':
      throw new ProgramError(l.no, `${word} needs an if above it at the same indentation`);
    case 'for': {
      const m = /^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/.exec(text);
      if (!m) throw new ProgramError(l.no, 'write the loop like: for i in range(1, 6):');
      const name = m[1] as string;
      const what = (m[2] as string).trim();
      const r = /^range\((.*)\)$/.exec(what);
      if (!r) {
        if (/^[A-Za-z_]\w*$/.test(what)) {
          c.declared.add(name);
          return { k: 'forEach', id: id0, name, arr: what, body: child(c, l) };
        }
        throw new ProgramError(l.no, 'loop over range(...) or an array');
      }
      const s = new Stream(lex(r[1] as string, l.no));
      const args: Expr[] = [];
      if (s.peek().t !== 'end') {
        do args.push(parseExpr(s, 'python'));
        while (s.eat(','));
      }
      if (args.length < 1 || args.length > 3) throw new ProgramError(l.no, 'range takes 1 to 3 numbers');
      const [start, end] = args.length === 1 ? [{ k: 'num', v: 0 } as Expr, args[0] as Expr] : [args[0] as Expr, args[1] as Expr];
      const stepE = args[2];
      if (stepE && stepE.k !== 'num') throw new ProgramError(l.no, 'the step of range must be a number, like range(10, 0, -1)');
      const step = stepE?.k === 'num' ? stepE.v : 1;
      if (step === 0) throw new ProgramError(l.no, 'range can\'t step by 0');
      c.declared.add(name);
      const update: Stmt = Math.abs(step) === 1 ? { k: 'incr', id: id0, name, delta: step as 1 | -1 } : { k: 'assign', id: id0, name, index: null, op: step > 0 ? '+=' : '-=', value: { k: 'num', v: Math.abs(step) } };
      return {
        k: 'for',
        id: id0,
        init: { k: 'decl', id: id0, type: 'int', name, init: start },
        cond: { k: 'bin', op: step > 0 ? '<' : '>', l: { k: 'var', name }, r: end },
        update,
        body: child(c, l),
      };
    }
  }
  if (/^input\s*\(/.test(text) || /=\s*(?:int\()?\s*input\s*\(/.test(text)) throw new ProgramError(l.no, 'reading input isn\'t supported; give the variable a value instead, like n = 5');
  if (/^[A-Za-z_]\w*\s*,/.test(text) && text.includes('=')) throw new ProgramError(l.no, 'assigning two variables at once isn\'t supported; use a temp variable, like t = a');
  // A call on its own line: greet(), show_all(marks)
  if (/^[A-Za-z_]\w*\s*\(.*\)$/.test(text)) {
    const call = exprOf(text, l.no);
    if (call.k === 'call') return { k: 'callStmt', id: id0, call };
  }
  // Assignment: x = e, x += e, a[i] = e
  const m = /^([A-Za-z_]\w*)\s*(?:\[(.+)\])?\s*(\/\/=|\+=|-=|\*=|%=|\/=|=)(?!=)\s*(.+)$/.exec(text);
  if (m) {
    const name = m[1] as string;
    const op = m[3] as string;
    if (op === '/=') throw new ProgramError(l.no, 'use //= for whole-number division');
    const value = exprOf(m[4] as string, l.no);
    const index = m[2] ? exprOf(m[2], l.no) : null;
    if (!index && op === '=' && !c.declared.has(name)) {
      c.declared.add(name);
      return { k: 'decl', id: id0, type: typeOf(value), name, init: value };
    }
    if (!c.declared.has(name)) throw new ProgramError(l.no, `${name} is used before it gets a value`);
    return { k: 'assign', id: id0, name, index, op: (op === '//=' ? '/=' : op) as AssignOp, value };
  }
  throw new ProgramError(l.no, `couldn't understand "${text.length > 30 ? text.slice(0, 30) + '…' : text}"`);
}

function ifStmt(c: Ctx, l: Line, keyword: 'if' | 'elif'): Stmt {
  const cond = headExpr(l, keyword);
  const then = child(c, l);
  let els: Stmt[] | null = null;
  const next = c.lines[c.pos];
  if (next && next.indent === l.indent) {
    if (/^elif\b/.test(next.text)) {
      c.pos += 1;
      els = [ifStmt(c, next, 'elif')];
    } else if (/^else\s*:$/.test(next.text)) {
      c.pos += 1;
      els = child(c, next);
    }
  }
  return { k: 'if', id: id0, cond, then, else: els };
}
