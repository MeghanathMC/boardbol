/**
 * Tokens and expressions shared by the C/Java and Python parsers. Pure.
 */
import { ProgramError, type BinOp, type Expr, type Lang } from '../ast';

export interface Tok {
  t: 'num' | 'str' | 'fstr' | 'id' | 'op' | 'end';
  v: string;
  line: number;
}

const OPS = ['//=', '+=', '-=', '*=', '/=', '%=', '++', '--', '==', '!=', '<=', '>=', '&&', '||', '//', '**', '+', '-', '*', '/', '%', '<', '>', '=', '!', '(', ')', '{', '}', '[', ']', ';', ',', ':', '.', '?', '&'];

/** Turn source text into tokens. `lineBase` is the line number of the first character. */
export function lex(src: string, lineBase = 1): Tok[] {
  const out: Tok[] = [];
  let line = lineBase;
  let i = 0;
  while (i < src.length) {
    const c = src[i] as string;
    if (c === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    const fstr = (c === 'f' || c === 'F') && (src[i + 1] === '"' || src[i + 1] === "'");
    if (c === '"' || c === "'" || fstr) {
      const quote = fstr ? (src[i + 1] as string) : c;
      let j = i + (fstr ? 2 : 1);
      let text = '';
      while (j < src.length && src[j] !== quote) {
        if (src[j] === '\n') throw new ProgramError(line, 'a string is missing its closing quote');
        if (src[j] === '\\' && j + 1 < src.length) {
          const e = src[j + 1] as string;
          text += e === 'n' ? '\n' : e === 't' ? '\t' : e;
          j += 2;
        } else {
          text += src[j];
          j += 1;
        }
      }
      if (j >= src.length) throw new ProgramError(line, 'a string is missing its closing quote');
      out.push({ t: fstr ? 'fstr' : 'str', v: text, line });
      i = j + 1;
      continue;
    }
    if (/\d/.test(c)) {
      let j = i;
      while (j < src.length && /[\d_]/.test(src[j] as string)) j += 1;
      if (src[j] === '.' && /\d/.test(src[j + 1] ?? '')) throw new ProgramError(line, 'only whole numbers are supported (no decimals)');
      out.push({ t: 'num', v: src.slice(i, j).replace(/_/g, ''), line });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j] as string)) j += 1;
      out.push({ t: 'id', v: src.slice(i, j), line });
      i = j;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ProgramError(line, `"${c}" isn't something this board can read`);
    out.push({ t: 'op', v: op, line });
    i += op.length;
  }
  out.push({ t: 'end', v: '', line });
  return out;
}

export class Stream {
  pos = 0;
  constructor(readonly toks: Tok[]) {}
  peek(n = 0): Tok {
    return this.toks[Math.min(this.pos + n, this.toks.length - 1)] as Tok;
  }
  next(): Tok {
    const t = this.peek();
    if (this.pos < this.toks.length - 1) this.pos += 1;
    return t;
  }
  is(v: string, n = 0): boolean {
    const t = this.peek(n);
    return (t.t === 'op' || t.t === 'id') && t.v === v;
  }
  eat(v: string): boolean {
    if (this.is(v)) {
      this.next();
      return true;
    }
    return false;
  }
  expect(v: string, what?: string): Tok {
    if (!this.is(v)) {
      const t = this.peek();
      throw new ProgramError(t.line, `expected ${what ?? `"${v}"`}${t.t === 'end' ? ' at the end' : ` before "${t.v}"`}`);
    }
    return this.next();
  }
  name(what = 'a name'): string {
    const t = this.peek();
    if (t.t !== 'id') throw new ProgramError(t.line, `expected ${what}${t.t === 'end' ? '' : ` but found "${t.v}"`}`);
    return this.next().v;
  }
  get line(): number {
    return this.peek().line;
  }
}

const LEVELS: { ops: Record<string, BinOp>; }[] = [
  { ops: { '||': '||', or: '||' } },
  { ops: { '&&': '&&', and: '&&' } },
  { ops: { '==': '==', '!=': '!=' } },
  { ops: { '<': '<', '<=': '<=', '>': '>', '>=': '>=' } },
  { ops: { '+': '+', '-': '-' } },
  { ops: { '*': '*', '/': '/', '//': '/', '%': '%' } },
];

/** Things we can't run, with a pointed hint. */
function unsupported(t: Tok, lang: Lang): never {
  const v = t.v;
  if (['scanf', 'input', 'Scanner', 'nextInt', 'gets', 'cin'].includes(v)) throw new ProgramError(t.line, `reading input (${v}) isn't supported; give the variable a value instead, like ${lang === 'python' ? 'n = 5' : 'int n = 5;'}`);
  if (['float', 'double', 'long', 'char', 'String', 'str'].includes(v)) throw new ProgramError(t.line, `only whole numbers (int) are supported, not ${v}`);
  throw new ProgramError(t.line, `"${v}" isn't supported yet`);
}

/** Parse one expression (precedence climbing). */
export function parseExpr(s: Stream, lang: Lang, level = 0): Expr {
  if (level >= LEVELS.length) return unary(s, lang);
  let l = parseExpr(s, lang, level + 1);
  for (;;) {
    const t = s.peek();
    const op = (LEVELS[level] as { ops: Record<string, BinOp> }).ops[t.v];
    if (!op || (t.t !== 'op' && t.t !== 'id')) return l;
    if (lang === 'python' && t.v === '/') throw new ProgramError(t.line, 'use // for whole-number division (this board works with whole numbers)');
    if (lang !== 'python' && (t.v === 'and' || t.v === 'or')) return l;
    if (lang === 'python' && (t.v === '&&' || t.v === '||')) throw new ProgramError(t.line, `Python writes ${t.v === '&&' ? 'and' : 'or'}, not ${t.v}`);
    s.next();
    const r = parseExpr(s, lang, level + 1);
    l = { k: 'bin', op, l, r };
  }
}

function unary(s: Stream, lang: Lang): Expr {
  const t = s.peek();
  if (t.v === '-' && t.t === 'op') {
    s.next();
    const e = unary(s, lang);
    return e.k === 'num' ? { k: 'num', v: -e.v } : { k: 'un', op: '-', e };
  }
  if ((t.v === '!' && t.t === 'op') || (lang === 'python' && t.v === 'not' && t.t === 'id')) {
    s.next();
    return { k: 'un', op: '!', e: unary(s, lang) };
  }
  if (t.v === '**') throw new ProgramError(t.line, 'powers (**) aren\'t supported; multiply instead, like i * i');
  return primary(s, lang);
}

function primary(s: Stream, lang: Lang): Expr {
  const t = s.next();
  if (t.t === 'num') return { k: 'num', v: Number(t.v) };
  if (t.t === 'str') return { k: 'str', v: t.v };
  if (t.t === 'fstr') throw new ProgramError(t.line, 'f-strings only work inside print()');
  if (t.t === 'op' && t.v === '(') {
    const e = parseExpr(s, lang);
    s.expect(')');
    return e;
  }
  if (t.t === 'op' && t.v === '[' && lang === 'python') {
    const items: Expr[] = [];
    if (!s.is(']')) {
      do items.push(parseExpr(s, lang));
      while (s.eat(','));
    }
    s.expect(']');
    // [0] * n: an array of n zeros.
    if (s.is('*') && items.length === 1 && items[0]?.k === 'num' && items[0].v === 0) {
      s.next();
      return { k: 'newArr', size: unary(s, lang) };
    }
    return { k: 'arr', items };
  }
  if (t.t === 'op' && t.v === '{' && lang !== 'python') {
    const items: Expr[] = [];
    if (!s.is('}')) {
      do items.push(parseExpr(s, lang));
      while (s.eat(','));
    }
    s.expect('}');
    return { k: 'arr', items };
  }
  if (t.t === 'id') {
    const v = t.v;
    if (v === 'true' || v === 'True') return { k: 'bool', v: true };
    if (v === 'false' || v === 'False') return { k: 'bool', v: false };
    if (lang !== 'python' && v === 'new') {
      s.expect('int', 'int after new (only int arrays are supported)');
      s.expect('[');
      const size = parseExpr(s, lang);
      s.expect(']');
      return { k: 'newArr', size };
    }
    if (v === 'len' && lang === 'python' && s.is('(')) {
      s.next();
      const name = s.name('an array name');
      s.expect(')');
      return { k: 'len', name };
    }
    if (v === 'sizeof' && lang !== 'python') {
      // sizeof(arr) / sizeof(arr[0]) — the C way to get an array's length.
      s.expect('(');
      const name = s.name('an array name');
      s.expect(')');
      s.expect('/', '/ sizeof(...[0]) after sizeof(array)');
      s.expect('sizeof');
      s.expect('(');
      s.name();
      s.expect('[');
      parseExpr(s, lang);
      s.expect(']');
      s.expect(')');
      return { k: 'len', name };
    }
    if (s.is('(')) {
      if (['scanf', 'input', 'Scanner', 'nextInt', 'gets', 'printf', 'print', 'malloc', 'pow', 'sqrt', 'Math', 'max', 'min', 'abs', 'range', 'str', 'int'].includes(v)) unsupported(t, lang);
      s.next();
      const args: Expr[] = [];
      if (!s.is(')')) {
        do args.push(parseExpr(s, lang));
        while (s.eat(','));
      }
      s.expect(')');
      return { k: 'call', name: v, args };
    }
    if (['float', 'double', 'long', 'char', 'String', 'input', 'scanf', 'Scanner'].includes(v)) unsupported(t, lang);
    if (s.is('[')) {
      s.next();
      const i = parseExpr(s, lang);
      s.expect(']');
      return { k: 'index', name: v, i };
    }
    if (s.is('.') && s.peek(1).v === 'length' && lang === 'java') {
      s.next();
      s.next();
      return { k: 'len', name: v };
    }
    return { k: 'var', name: v };
  }
  throw new ProgramError(t.line, t.t === 'end' ? 'the line ends too early' : `unexpected "${t.v}"`);
}

/**
 * Java/JavaScript-style string building ("i = " + i + "!") as print parts:
 * numbers before the first string add up; after it, each piece is printed.
 */
export function concatParts(e: Expr): Expr[] {
  const terms: Expr[] = [];
  const flat = (x: Expr) => {
    if (x.k === 'bin' && x.op === '+' && hasStr(x)) {
      flat(x.l);
      flat(x.r);
    } else terms.push(x);
  };
  flat(e);
  const firstStr = terms.findIndex((x) => x.k === 'str');
  if (firstStr <= 0) return terms.length ? (firstStr < 0 ? [e] : terms) : [];
  const head = terms.slice(0, firstStr).reduce((a, b) => ({ k: 'bin', op: '+', l: a, r: b }) as Expr);
  return [head, ...terms.slice(firstStr)];
}

function hasStr(x: Expr): boolean {
  return x.k === 'str' || (x.k === 'bin' && x.op === '+' && (hasStr(x.l) || hasStr(x.r)));
}

/** Split an f-string's text into print parts: "i = {i}" -> ["i = ", i]. */
export function fstringParts(text: string, line: number): Expr[] {
  const parts: Expr[] = [];
  let i = 0;
  let buf = '';
  while (i < text.length) {
    const c = text[i];
    if (c === '{' && text[i + 1] === '{') {
      buf += '{';
      i += 2;
    } else if (c === '}' && text[i + 1] === '}') {
      buf += '}';
      i += 2;
    } else if (c === '{') {
      const close = text.indexOf('}', i);
      if (close < 0) throw new ProgramError(line, 'an f-string { has no closing }');
      if (buf) parts.push({ k: 'str', v: buf });
      buf = '';
      const inner = text.slice(i + 1, close);
      if (inner.includes(':')) throw new ProgramError(line, 'f-string formatting (:) isn\'t supported');
      const st = new Stream(lex(inner, line));
      parts.push(parseExpr(st, 'python'));
      if (st.peek().t !== 'end') throw new ProgramError(line, `couldn't read {${inner}}`);
      i = close + 1;
    } else {
      buf += c;
      i += 1;
    }
  }
  if (buf) parts.push({ k: 'str', v: buf });
  return parts;
}
