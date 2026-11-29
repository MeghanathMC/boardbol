/**
 * Built-in teaching programs with a few numbers to fill in. The rules pick
 * one from a sentence ("sum of 1 to 10 using a for loop"), so the most common
 * requests need no AI and start instantly. Pure.
 */
import { numberStmts, type Expr, type FuncDef, type Program, type Stmt } from '../../core/program/ast';

export type TemplateId = 'count' | 'sum' | 'squares' | 'countdown' | 'table' | 'nested' | 'add' | 'factorial' | 'fibonacci' | 'arraysum';
export const TEMPLATE_IDS: readonly TemplateId[] = ['count', 'sum', 'squares', 'countdown', 'table', 'nested', 'add', 'factorial', 'fibonacci', 'arraysum'];

/** Largest n for the recursive programs, so the call stack fits the board. */
export const MAX_RECURSION: Partial<Record<TemplateId, number>> = { factorial: 7, fibonacci: 6 };

export interface TemplateParams {
  from?: number;
  to?: number;
  /** The table's number. */
  value?: number;
  /** Rows of the nested-loop triangle. */
  count?: number;
  /** Numbers for add(a, b), or the array passed to total(arr). */
  values?: number[];
}

/** Rounds of a loop that still fit comfortably on the board. */
export const MAX_ROUNDS = 12;

const n = (v: number): Expr => ({ k: 'num', v });
const v = (name: string): Expr => ({ k: 'var', name });
const s = (text: string): Expr => ({ k: 'str', v: text });
const bin = (op: Extract<Expr, { k: 'bin' }>['op'], l: Expr, r: Expr): Expr => ({ k: 'bin', op, l, r });
const decl = (name: string, init: Expr): Stmt => ({ k: 'decl', id: 0, type: 'int', name, init });
const print = (parts: Expr[], newline = true): Stmt => ({ k: 'print', id: 0, parts, newline });
const forUp = (name: string, from: Expr, to: Expr, body: Stmt[]): Stmt => ({
  k: 'for',
  id: 0,
  init: decl(name, from),
  cond: bin('<=', v(name), to),
  update: { k: 'incr', id: 0, name, delta: 1 },
  body,
});

/** How many times the template's main loop runs (for the size check). */
export function rounds(id: TemplateId, p: TemplateParams): number {
  const r = resolveNumbers(id, p);
  if (id === 'nested') return (r.count * (r.count + 1)) / 2;
  if (id === 'add' || id === 'factorial' || id === 'fibonacci') return 1;
  if (id === 'arraysum') return (p.values ?? [4, 9, 2]).length;
  if (id === 'countdown') return Math.max(0, r.from);
  if (id === 'table') return Math.max(0, r.to);
  return Math.max(0, r.to - r.from + 1);
}

/** Defaults: 1 to 5, a countdown from 5, the table of 3 up to 5, 3 rows. */
export function resolveNumbers(id: TemplateId, p: TemplateParams): Required<TemplateParams> {
  const from = p.from ?? (id === 'countdown' ? 5 : 1);
  const value = p.value ?? (id === 'factorial' || id === 'fibonacci' ? 4 : 3);
  return { from, to: p.to ?? 5, value, count: p.count ?? 3, values: p.values ?? [] };
}

const call = (name: string, args: Expr[]): Extract<Expr, { k: 'call' }> => ({ k: 'call', name, args });
const ret = (value: Expr): Stmt => ({ k: 'return', id: 0, value });
const fn = (name: string, params: FuncDef['params'], r: FuncDef['ret'], body: Stmt[]): FuncDef => ({ id: 0, name, params, ret: r, body });

export function buildTemplate(id: TemplateId, p: TemplateParams): Program {
  const { from, to, value, count, values } = resolveNumbers(id, p);
  let body: Stmt[];
  let functions: FuncDef[] = [];
  switch (id) {
    case 'count':
      body = [forUp('i', n(from), n(to), [print([v('i')])])];
      break;
    case 'sum':
      body = [decl('sum', n(0)), forUp('i', n(from), n(to), [{ k: 'assign', id: 0, name: 'sum', index: null, op: '=', value: bin('+', v('sum'), v('i')) }]), print([s('sum = '), v('sum')])];
      break;
    case 'squares':
      // The square lives inside the loop: in C/Java it is made and removed every round.
      body = [forUp('i', n(from), n(to), [decl('square', bin('*', v('i'), v('i'))), print([v('i'), s(' squared is '), v('square')])])];
      break;
    case 'countdown':
      body = [
        decl('n', n(from)),
        { k: 'while', id: 0, cond: bin('>', v('n'), n(0)), body: [print([v('n')]), { k: 'incr', id: 0, name: 'n', delta: -1 }] },
        print([s('Go!')]),
      ];
      break;
    case 'table':
      body = [decl('n', n(value)), forUp('i', n(1), n(to), [print([v('n'), s(' x '), v('i'), s(' = '), bin('*', v('n'), v('i'))])])];
      break;
    case 'nested':
      body = [forUp('row', n(1), n(count), [forUp('star', n(1), v('row'), [print([s('*')], false)]), print([], true)])];
      break;
    case 'add': {
      const [a = 2, b = 3] = values;
      functions = [fn('add', [{ name: 'a', type: 'int' }, { name: 'b', type: 'int' }], 'int', [decl('sum', bin('+', v('a'), v('b'))), ret(v('sum'))])];
      body = [decl('result', call('add', [n(a), n(b)])), print([s('result = '), v('result')])];
      break;
    }
    case 'factorial':
      functions = [
        fn('fact', [{ name: 'n', type: 'int' }], 'int', [
          { k: 'if', id: 0, cond: bin('<=', v('n'), n(1)), then: [ret(n(1))], else: null },
          ret(bin('*', v('n'), call('fact', [bin('-', v('n'), n(1))]))),
        ]),
      ];
      body = [decl('result', call('fact', [n(value)])), print([s(`${value}! = `), v('result')])];
      break;
    case 'fibonacci':
      functions = [
        fn('fib', [{ name: 'n', type: 'int' }], 'int', [
          { k: 'if', id: 0, cond: bin('<=', v('n'), n(1)), then: [ret(v('n'))], else: null },
          ret(bin('+', call('fib', [bin('-', v('n'), n(1))]), call('fib', [bin('-', v('n'), n(2))]))),
        ]),
      ];
      body = [decl('result', call('fib', [n(value)])), print([s(`fib(${value}) = `), v('result')])];
      break;
    case 'arraysum': {
      const nums = values.length ? values : [4, 9, 2];
      // The length goes in as well: in C an array passed to a function loses its size.
      functions = [
        fn('total', [{ name: 'arr', type: 'int[]' }, { name: 'n', type: 'int' }], 'int', [
          decl('s', n(0)),
          {
            k: 'for',
            id: 0,
            init: decl('i', n(0)),
            cond: bin('<', v('i'), v('n')),
            update: { k: 'incr', id: 0, name: 'i', delta: 1 },
            body: [{ k: 'assign', id: 0, name: 's', index: null, op: '+=', value: { k: 'index', name: 'arr', i: v('i') } }],
          },
          ret(v('s')),
        ]),
      ];
      body = [
        { k: 'decl', id: 0, type: 'int[]', name: 'marks', init: { k: 'arr', items: nums.map(n) } },
        decl('t', call('total', [v('marks'), { k: 'len', name: 'marks' }])),
        print([s('total = '), v('t')]),
      ];
      break;
    }
  }
  return numberStmts(functions.length ? { body, functions } : { body });
}
