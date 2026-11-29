/**
 * The teaching programs BoardBol can run: a small, language-neutral form that
 * C, Java and Python code is parsed into and printed from. Pure: no React.
 *
 * Whole numbers only (plus booleans, strings in print, and int arrays), so
 * every value fits in a box on the board and every result is exact.
 */

export type Lang = 'c' | 'java' | 'python';
export const LANGS: readonly Lang[] = ['c', 'java', 'python'];

export type BinOp = '+' | '-' | '*' | '/' | '%' | '==' | '!=' | '<' | '<=' | '>' | '>=' | '&&' | '||';

export type Expr =
  | { k: 'num'; v: number }
  | { k: 'bool'; v: boolean }
  | { k: 'str'; v: string }
  | { k: 'var'; name: string }
  | { k: 'bin'; op: BinOp; l: Expr; r: Expr }
  | { k: 'un'; op: '-' | '!'; e: Expr }
  | { k: 'index'; name: string; i: Expr }
  | { k: 'len'; name: string }
  | { k: 'arr'; items: Expr[] }
  | { k: 'newArr'; size: Expr }
  /** A function call: add(2, 3), fact(n - 1). */
  | { k: 'call'; name: string; args: Expr[] };

export type CallExpr = Extract<Expr, { k: 'call' }>;

export type ValueType = 'int' | 'bool' | 'int[]';

export type AssignOp = '=' | '+=' | '-=' | '*=' | '/=' | '%=';

/** Every statement has an id, so the board can find its line in any language. */
export type Stmt =
  | { k: 'decl'; id: number; type: ValueType; name: string; init: Expr | null }
  | { k: 'assign'; id: number; name: string; index: Expr | null; op: AssignOp; value: Expr }
  | { k: 'incr'; id: number; name: string; delta: 1 | -1 }
  | { k: 'print'; id: number; parts: Expr[]; newline: boolean }
  | { k: 'if'; id: number; cond: Expr; then: Stmt[]; else: Stmt[] | null }
  | { k: 'while'; id: number; cond: Expr; body: Stmt[] }
  /** C/Java-style for. Python's `for i in range(...)` is stored as this too (see rangeOf). */
  | { k: 'for'; id: number; init: Stmt | null; cond: Expr | null; update: Stmt | null; body: Stmt[] }
  | { k: 'forEach'; id: number; name: string; arr: string; body: Stmt[] }
  | { k: 'break'; id: number }
  | { k: 'continue'; id: number }
  /** A call on its own line: greet(); printTotal(arr); */
  | { k: 'callStmt'; id: number; call: CallExpr }
  | { k: 'return'; id: number; value: Expr | null };

export type ReturnType = 'int' | 'bool' | 'void';

/** A function other than main. Parameters are ints, booleans or int arrays (passed by reference). */
export interface FuncDef {
  id: number;
  name: string;
  params: { name: string; type: ValueType }[];
  ret: ReturnType;
  body: Stmt[];
}

export interface Program {
  /** main: the code that runs first. */
  body: Stmt[];
  /** Functions main can call (shown above main). */
  functions?: FuncDef[];
}

/** Which part of a statement is running, so the board can underline it (`i < 5` in a for line). */
export type Part = 'head' | 'init' | 'cond' | 'update' | 'else' | 'item' | 'end';

/**
 * A for loop that counts in steps (`for (int i = a; i < b; i++)`): exactly what
 * Python writes as `for i in range(a, b)`. Null when it isn't that shape.
 */
export interface RangeShape {
  name: string;
  start: Expr;
  /** Python's exclusive end. */
  end: Expr;
  step: number;
}

export function rangeOf(s: Extract<Stmt, { k: 'for' }>): RangeShape | null {
  const { init, cond, update } = s;
  if (!init || !cond || !update || init.k !== 'decl' || init.type !== 'int' || !init.init) return null;
  const name = init.name;
  let step: number | null = null;
  if (update.k === 'incr' && update.name === name) step = update.delta;
  if (update.k === 'assign' && update.name === name && !update.index && update.value.k === 'num') {
    if (update.op === '+=') step = update.value.v;
    if (update.op === '-=') step = -update.value.v;
  }
  if (!step) return null;
  if (cond.k !== 'bin' || cond.l.k !== 'var' || cond.l.name !== name) return null;
  const r = cond.r;
  const plus = (e: Expr, n: number): Expr => (e.k === 'num' ? { k: 'num', v: e.v + n } : { k: 'bin', op: '+', l: e, r: { k: 'num', v: n } });
  if (step > 0 && cond.op === '<') return { name, start: init.init, end: r, step };
  if (step > 0 && cond.op === '<=') return { name, start: init.init, end: plus(r, 1), step };
  if (step < 0 && cond.op === '>') return { name, start: init.init, end: r, step };
  if (step < 0 && cond.op === '>=') return { name, start: init.init, end: plus(r, -1), step };
  return null;
}

/** Walk every statement (nested ones too). */
export function eachStmt(body: Stmt[], fn: (s: Stmt) => void): void {
  for (const s of body) {
    fn(s);
    if (s.k === 'if') {
      eachStmt(s.then, fn);
      if (s.else) eachStmt(s.else, fn);
    } else if (s.k === 'while' || s.k === 'forEach') {
      eachStmt(s.body, fn);
    } else if (s.k === 'for') {
      if (s.init) fn(s.init);
      if (s.update) fn(s.update);
      eachStmt(s.body, fn);
    }
  }
}

/** Every statement in main and in every function. */
export function eachProgramStmt(p: Program, fn: (s: Stmt) => void): void {
  for (const f of p.functions ?? []) eachStmt(f.body, fn);
  eachStmt(p.body, fn);
}

/** Give every statement (and function) a fresh, unique id, after parsing or building from a template. */
export function numberStmts(p: Program): Program {
  let id = 0;
  const walk = (body: Stmt[]): Stmt[] =>
    body.map((s): Stmt => {
      id += 1;
      const me = id;
      switch (s.k) {
        case 'if':
          return { ...s, id: me, then: walk(s.then), else: s.else ? walk(s.else) : null };
        case 'while':
        case 'forEach':
          return { ...s, id: me, body: walk(s.body) };
        case 'for': {
          const init = s.init ? (walk([s.init])[0] as Stmt) : null;
          const update = s.update ? (walk([s.update])[0] as Stmt) : null;
          return { ...s, id: me, init, update, body: walk(s.body) };
        }
        default:
          return { ...s, id: me };
      }
    });
  const functions = (p.functions ?? []).map((f) => {
    id += 1;
    const me = id;
    return { ...f, id: me, body: walk(f.body) };
  });
  const body = walk(p.body);
  return functions.length ? { body, functions } : { body };
}

/** A problem with a program, with the line it's on (1-based) and a teacher-friendly reason. */
export class ProgramError extends Error {
  constructor(
    readonly line: number,
    readonly reason: string,
  ) {
    super(`line ${line}: ${reason}`);
    this.name = 'ProgramError';
  }
}

export const LIMITS = {
  /** Frames recorded before the run is stopped ("infinite loop?"). */
  frames: 200,
  arrayCells: 16,
  lines: 40,
  /** Keep numbers readable in a box. */
  maxAbs: 1_000_000,
  /** Calls inside calls before it counts as a stack overflow. */
  callDepth: 12,
} as const;
