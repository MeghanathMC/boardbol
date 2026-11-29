/**
 * C and Java (the teaching subset): one parser, since loops, ifs and
 * assignments read the same in both. Accepts a whole program (#include,
 * class, main) or just the lines inside main. Pure.
 */
import { ProgramError, type AssignOp, type Expr, type Lang, type Program, type Stmt, type ValueType } from '../ast';
import { concatParts, lex, parseExpr, Stream } from './lex';

const ASSIGN_OPS = ['=', '+=', '-=', '*=', '/=', '%='];
const NUMERIC_TYPES = ['float', 'double', 'long', 'short', 'char', 'String', 'byte', 'unsigned'];

/** Strip comments, #include/import lines and package lines, keeping line numbers. */
function clean(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '')
    .replace(/^[ \t]*(#include|#define|import|package|using)\b[^\n]*/gm, '');
}

/** Find the body of main (or a class's main) and return its tokens; a bare snippet is returned whole. */
function bodyTokens(s: Stream): Stream {
  const toks = s.toks;
  const mainAt = toks.findIndex((t, i) => t.t === 'id' && t.v === 'main' && toks[i + 1]?.v === '(');
  if (mainAt < 0) {
    if (toks.some((t) => t.t === 'id' && t.v === 'class')) throw new ProgramError(1, 'a class needs a main method to run');
    return s;
  }
  // Skip to the "{" after main(...), then take tokens up to its matching "}".
  let i = mainAt;
  while (i < toks.length && toks[i]?.v !== '{') i += 1;
  if (i >= toks.length) throw new ProgramError(toks[mainAt]?.line ?? 1, 'main has no { body }');
  let depth = 0;
  const start = i + 1;
  for (let j = i; j < toks.length; j += 1) {
    const v = toks[j]?.v;
    if (toks[j]?.t !== 'op') continue;
    if (v === '{') depth += 1;
    if (v === '}') depth -= 1;
    if (depth === 0) {
      const inner = toks.slice(start, j);
      inner.push({ t: 'end', v: '', line: toks[j]?.line ?? 1 });
      return new Stream(inner);
    }
  }
  throw new ProgramError(toks[mainAt]?.line ?? 1, 'main is missing its closing }');
}

export function parseCLike(src: string, lang: Exclude<Lang, 'python'> = 'java'): Program {
  const s = bodyTokens(new Stream(lex(clean(src))));
  const body: Stmt[] = [];
  while (s.peek().t !== 'end') {
    const st = statement(s, lang);
    if (st) body.push(...st);
  }
  return { body };
}

const id0 = 0;

function block(s: Stream, lang: Lang): Stmt[] {
  if (s.eat('{')) {
    const out: Stmt[] = [];
    while (!s.is('}')) {
      if (s.peek().t === 'end') throw new ProgramError(s.line, 'a { block is missing its closing }');
      const st = statement(s, lang);
      if (st) out.push(...st);
    }
    s.expect('}');
    return out;
  }
  // A single statement without braces: for (...) sum += i;
  return statement(s, lang) ?? [];
}

function typeAt(s: Stream): ValueType | null {
  const v = s.peek().v;
  if (s.peek().t !== 'id') return null;
  if (v === 'int') return s.is('[', 1) && s.is(']', 2) ? 'int[]' : 'int';
  if (v === 'bool' || v === 'boolean') return 'bool';
  return null;
}

/** int x = 1, y; int[] a = {..}; int a[5]; — returns one decl per name. */
function declaration(s: Stream, lang: Lang): Stmt[] {
  const t = typeAt(s) as ValueType;
  s.next();
  if (t === 'int[]') {
    s.next();
    s.next();
  }
  const out: Stmt[] = [];
  do {
    const line = s.line;
    const name = s.name('a variable name');
    if (s.is('(')) throw new ProgramError(line, 'functions aren\'t supported yet: put the code inside main');
    let type: ValueType = t;
    let size: Expr | null = null;
    if (s.eat('[')) {
      // C: int a[5] or int a[]
      type = 'int[]';
      if (!s.is(']')) size = parseExpr(s, lang);
      s.expect(']');
    }
    let init: Expr | null = null;
    if (s.eat('=')) init = parseExpr(s, lang);
    if (type === 'int[]') {
      if (init?.k === 'arr' && size && size.k === 'num' && init.items.length === 1 && init.items[0]?.k === 'num' && init.items[0].v === 0 && size.v > 1) {
        init = { k: 'newArr', size }; // int a[5] = {0}
      } else if (!init && size) init = { k: 'newArr', size };
      if (!init) throw new ProgramError(line, `the array ${name} needs a size or values`);
      if (init.k !== 'arr' && init.k !== 'newArr') throw new ProgramError(line, `the array ${name} needs values like {1, 2, 3}`);
    } else if (init && (init.k === 'arr' || init.k === 'newArr')) {
      throw new ProgramError(line, `${name} holds one number; declare it as an array to give it a list`);
    }
    out.push({ k: 'decl', id: id0, type, name, init });
  } while (s.eat(','));
  return out;
}

/** x = e; x += e; a[i] = e; i++; ++i; — no trailing semicolon handled here. */
function simple(s: Stream, lang: Lang): Stmt {
  const line = s.line;
  if (s.is('++') || s.is('--')) {
    const delta = s.next().v === '++' ? 1 : -1;
    return { k: 'incr', id: id0, name: s.name(), delta };
  }
  const name = s.name('a variable name');
  let index: Expr | null = null;
  if (s.eat('[')) {
    index = parseExpr(s, lang);
    s.expect(']');
  }
  if (!index && (s.is('++') || s.is('--'))) return { k: 'incr', id: id0, name, delta: s.next().v === '++' ? 1 : -1 };
  const opTok = s.peek();
  if (!ASSIGN_OPS.includes(opTok.v)) {
    if (s.is('(')) throw new ProgramError(line, `"${name}(...)" isn't supported yet`);
    throw new ProgramError(line, `expected = after ${name}`);
  }
  s.next();
  return { k: 'assign', id: id0, name, index, op: opTok.v as AssignOp, value: parseExpr(s, lang) };
}

/** printf("x = %d\n", x) -> parts ["x = ", x], newline. */
function printfParts(fmt: string, args: Expr[], line: number): { parts: Expr[]; newline: boolean } {
  const newline = fmt.endsWith('\n');
  const text = newline ? fmt.slice(0, -1) : fmt;
  const parts: Expr[] = [];
  let buf = '';
  let a = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '%' && text[i + 1] === '%') {
      buf += '%';
      i += 1;
    } else if (c === '%') {
      const spec = text[i + 1];
      if (spec !== 'd' && spec !== 'i') throw new ProgramError(line, `only %d is supported in printf (whole numbers), not %${spec ?? ''}`);
      if (buf) parts.push({ k: 'str', v: buf });
      buf = '';
      const arg = args[a];
      if (!arg) throw new ProgramError(line, 'printf has more %d than values');
      parts.push(arg);
      a += 1;
      i += 1;
    } else buf += c;
  }
  if (buf) parts.push({ k: 'str', v: buf });
  if (a < args.length) throw new ProgramError(line, 'printf has more values than %d');
  return { parts, newline };
}

function statement(s: Stream, lang: Lang): Stmt[] | null {
  const t = s.peek();
  const line = t.line;
  if (s.eat(';')) return null;
  if (t.t === 'id') {
    switch (t.v) {
      case 'if': {
        s.next();
        s.expect('(');
        const cond = parseExpr(s, lang);
        s.expect(')');
        const then = block(s, lang);
        let els: Stmt[] | null = null;
        if (s.eat('else')) els = s.is('if') ? (statement(s, lang) ?? []) : block(s, lang);
        return [{ k: 'if', id: id0, cond, then, else: els }];
      }
      case 'while': {
        s.next();
        s.expect('(');
        const cond = parseExpr(s, lang);
        s.expect(')');
        return [{ k: 'while', id: id0, cond, body: block(s, lang) }];
      }
      case 'do':
        throw new ProgramError(line, 'do-while isn\'t supported yet; use a while loop');
      case 'switch':
        throw new ProgramError(line, 'switch isn\'t supported yet; use if / else if');
      case 'for': {
        s.next();
        s.expect('(');
        // Java's for-each: for (int x : arr)
        if (s.is('int') && s.peek(1).t === 'id' && s.is(':', 2)) {
          s.next();
          const name = s.next().v;
          s.next();
          const arr = s.name('an array');
          s.expect(')');
          return [{ k: 'forEach', id: id0, name, arr, body: block(s, lang) }];
        }
        let init: Stmt | null = null;
        if (!s.is(';')) {
          if (typeAt(s)) {
            const ds = declaration(s, lang);
            if (ds.length !== 1) throw new ProgramError(line, 'declare one counter in a for loop');
            init = ds[0] as Stmt;
          } else init = simple(s, lang);
        }
        s.expect(';');
        const cond = s.is(';') ? null : parseExpr(s, lang);
        s.expect(';');
        const update = s.is(')') ? null : simple(s, lang);
        s.expect(')');
        return [{ k: 'for', id: id0, init, cond, update, body: block(s, lang) }];
      }
      case 'break':
      case 'continue':
        s.next();
        s.expect(';');
        return [{ k: t.v, id: id0 }];
      case 'return': {
        s.next();
        // `return 0;` at the end of main just ends the program.
        if (s.peek().t === 'num' && s.peek().v === '0') s.next();
        s.expect(';');
        return null;
      }
      case 'printf': {
        s.next();
        s.expect('(');
        const f = s.next();
        if (f.t !== 'str') throw new ProgramError(line, 'printf needs a "format string" first');
        const args: Expr[] = [];
        while (s.eat(',')) args.push(parseExpr(s, lang));
        s.expect(')');
        s.expect(';');
        return [{ k: 'print', id: id0, ...printfParts(f.v, args, line) }];
      }
      case 'puts': {
        s.next();
        s.expect('(');
        const f = s.next();
        if (f.t !== 'str') throw new ProgramError(line, 'puts needs a "string"');
        s.expect(')');
        s.expect(';');
        return [{ k: 'print', id: id0, parts: [{ k: 'str', v: f.v }], newline: true }];
      }
      case 'System': {
        // System.out.println(...) / System.out.print(...)
        s.next();
        s.expect('.');
        s.expect('out');
        s.expect('.');
        const fn = s.name();
        if (fn !== 'println' && fn !== 'print') throw new ProgramError(line, `System.out.${fn} isn't supported; use println or print`);
        s.expect('(');
        const parts = s.is(')') ? [] : concatParts(parseExpr(s, lang));
        s.expect(')');
        s.expect(';');
        return [{ k: 'print', id: id0, parts, newline: fn === 'println' }];
      }
      case 'final':
      case 'const':
        s.next();
        return statement(s, lang);
    }
    if (NUMERIC_TYPES.includes(t.v)) throw new ProgramError(line, `only whole numbers (int) are supported, not ${t.v}`);
    if (['scanf', 'Scanner', 'gets', 'cin'].includes(t.v)) throw new ProgramError(line, `reading input isn't supported; give the variable a value instead, like int n = 5;`);
    if (t.v === 'class' || t.v === 'public' || t.v === 'static' || t.v === 'void') throw new ProgramError(line, 'functions and classes aren\'t supported yet: put the code inside main');
    if (typeAt(s)) {
      const ds = declaration(s, lang);
      s.expect(';');
      return ds;
    }
  }
  if (t.t === 'op' && t.v === '{') return block(s, lang);
  const st = simple(s, lang);
  s.expect(';', `";" at the end of line ${line}`);
  return [st];
}
