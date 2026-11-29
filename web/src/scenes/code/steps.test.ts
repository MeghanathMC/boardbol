import { describe, expect, it } from 'vitest';
import { parse } from '../../core/parser';
import { runProgram } from '../../core/program/interpret';
import { programText } from '../../core/program/render';
import type { BoardState } from '../../core/types';
import { initialBoardState, resetBoard, useBoard } from '../../store/board';
import { pipeline } from '../../store/pipeline';
import { configureReplies } from '../../store/replies';
import { ALL_RULES } from '../registry';
import { buildCodeSteps, resolveCode, validateCode } from './steps';
import { buildTemplate, TEMPLATE_IDS } from './templates';

const board = (over: Partial<BoardState> = {}): BoardState => ({ ...initialBoardState(), ...over });
const intentOf = (t: string) => {
  const r = parse([{ transcript: t, confidence: 0.92 }], ALL_RULES);
  if (r.kind !== 'intent') throw new Error(`"${t}" gave ${r.kind}`);
  return r.intent;
};

describe('templates: what each built-in program prints', () => {
  const out = (id: (typeof TEMPLATE_IDS)[number], p = {}) => runProgram(buildTemplate(id, p), 'java').output;
  it.each([
    ['count', { from: 1, to: 3 }, ['1', '2', '3']],
    ['sum', { from: 1, to: 10 }, ['sum = 55']],
    ['squares', { from: 2, to: 3 }, ['2 squared is 4', '3 squared is 9']],
    ['countdown', { from: 3 }, ['3', '2', '1', 'Go!']],
    ['table', { value: 7, to: 3 }, ['7 x 1 = 7', '7 x 2 = 14', '7 x 3 = 21']],
    ['nested', { count: 3 }, ['*', '**', '***']],
    ['add', { values: [4, 7] }, ['result = 11']],
    ['factorial', { value: 5 }, ['5! = 120']],
    ['fibonacci', { value: 6 }, ['fib(6) = 8']],
    ['arraysum', { values: [3, 5, 9] }, ['total = 17']],
  ] as const)('%s %j', (id, p, expected) => expect(out(id, p)).toEqual(expected));

  it('every template prints the same in C, Java and Python, and fits the frame limit', () => {
    for (const id of TEMPLATE_IDS) {
      const p = buildTemplate(id, {});
      const outs = (['c', 'java', 'python'] as const).map((l) => runProgram(p, l));
      expect(outs.every((r) => r.error === null), id).toBe(true);
      expect(outs[1]?.output, id).toEqual(outs[0]?.output);
      expect(outs[2]?.output, id).toEqual(outs[0]?.output);
    }
  });

  it('the squares template shows a variable made and removed inside each round (Java)', () => {
    const r = runProgram(buildTemplate('squares', { from: 1, to: 2 }), 'java');
    const made = r.frames.filter((f) => f.event === 'decl' && f.vars.some((v) => v.name === 'square' && v.isNew));
    expect(made).toHaveLength(2);
  });
});

describe('voice rules', () => {
  it.each([
    ['show how a function works', { template: 'add' }],
    ['function that adds 4 and 7', { template: 'add', values: [4, 7] }],
    ['factorial of 5 using recursion', { template: 'factorial', value: 5 }],
    ['explain recursion', { template: 'factorial' }],
    ['show the call stack', { template: 'factorial' }],
    ['fibonacci of 5', { template: 'fibonacci', value: 5 }],
    ['pass an array to a function', { template: 'arraysum' }],

    ['explain for loop from 1 to 5', { template: 'count', from: 1, to: 5 }],
    ['show me a for loop', { template: 'count' }],
    ['for loop from 0 to 4 in python', { template: 'count', from: 0, to: 4, lang: 'python' }],
    ['sum of 1 to 10 using a for loop', { template: 'sum', from: 1, to: 10 }],
    ['show how a loop adds numbers from 1 to 6', { template: 'sum', from: 1, to: 6 }],
    ['print squares of 1 to 5', { template: 'squares', from: 1, to: 5 }],
    ['while loop countdown from 5', { template: 'countdown', from: 5 }],
    ['explain while loop', { template: 'countdown' }],
    ['multiplication table of 7', { template: 'table', value: 7 }],
    ['3 ka table', { template: 'table', value: 3 }],
    ['nested loop with 4 rows', { template: 'nested', count: 4 }],
    ['1 se 5 tak for loop', { template: 'count', from: 1, to: 5 }],
    ['for loop samjhao', { template: 'count' }],
  ])('"%s"', (said, params) => {
    expect(intentOf(said)).toMatchObject({ action: 'create', scene: 'code', params });
  });

  it.each(['show it in python', 'convert this to java', 'show it in c', 'python mein dikhao'])('"%s" switches language', (said) => {
    expect(intentOf(said)).toMatchObject({ action: 'edit', scene: 'code' });
  });

  it.each(['this loop runs five times', 'so the loop stops when i is 5', 'any doubts about the while loop'])('teaching talk "%s" draws nothing', (said) => {
    const r = parse([{ transcript: said, confidence: 0.92 }], ALL_RULES);
    expect(r.kind === 'intent' && r.intent.scene === 'code').toBe(false);
  });

  it('"explain while you run" still turns narration on; "explain for loop" draws a loop', () => {
    expect(intentOf('explain while you run')).toMatchObject({ action: 'explain' });
    expect(intentOf('explain for loop')).toMatchObject({ scene: 'code' });
  });

  it('array sentences are not taken: "add some numbers", "make an array of 5"', () => {
    expect(intentOf('add some numbers').scene).toBe('array');
    expect(intentOf('make an array of 5 elements').scene).toBe('array');
  });
});

describe('scene logic', () => {
  it('recursion deeper than the board can show is refused with the limit', () => {
    expect(validateCode({ template: 'factorial', value: 12 }, board())).toMatchObject({ ok: false, errorKey: 'code.tooDeep', vars: { max: 7 } });
    expect(validateCode({ template: 'fibonacci', value: 6 }, board())).toEqual({ ok: true });
  });

  it('every function program fits in 200 steps at its largest size, in every language', () => {
    for (const [id, value] of [['factorial', 7], ['fibonacci', 6], ['add', 0], ['arraysum', 0]] as const) {
      for (const lang of ['c', 'java', 'python'] as const) {
        const r = runProgram(buildTemplate(id, { value }), lang);
        expect(r.error, `${id} ${lang}`).toBeNull();
      }
    }
  });

  it('the array program is real C: the length is passed in, not sizeof inside the function', () => {
    const c = programText(buildTemplate('arraysum', {}), 'c');
    expect(c).toContain('int total(int arr[], int n) {');
    expect(c).toContain('total(marks, sizeof(marks) / sizeof(marks[0]))');
  });

  it('too many rounds is refused with a hint', () => {
    expect(validateCode({ template: 'count', from: 1, to: 100 }, board())).toMatchObject({ ok: false, errorKey: 'code.tooMany' });
  });

  it('typed code with a mistake points at the line', () => {
    expect(validateCode({ source: 'int x = 5\nint y = 2;', srcLang: 'c' }, board())).toMatchObject({ ok: false, errorKey: 'code.parseError', vars: { line: 2 } });
  });

  it('"show it in Python" with nothing on the board says so', () => {
    expect(validateCode({ lang: 'python' }, board())).toMatchObject({ ok: false, errorKey: 'code.nothing' });
  });

  it('a language switch re-runs the program on the board in that language', () => {
    const first = resolveCode({ template: 'sum', from: 1, to: 3 }, board({ codeLang: 'java' }));
    expect(first.display).toBe('java');
    const onBoard = board({ scene: 'code', params: first as Record<string, unknown> });
    const py = resolveCode({ lang: 'python' }, onBoard);
    expect(py.program).toBe(first.program);
    expect(py.display).toBe('python');
    expect(buildCodeSteps(py).some((s) => s.data.frame.event === 'rangeNext')).toBe(true);
  });

  it('typed code is shown in the language it was typed in', () => {
    const p = resolveCode({ source: 'x = 3\nprint(x)', srcLang: 'python' }, board({ codeLang: 'java' }));
    expect(p.display).toBe('python');
    expect(programText(p.program!, 'python')).toBe('x = 3\nprint(x)');
  });

  it('steps: one per frame, iteration starts are "pass" steps, the end carries the result', () => {
    const steps = buildCodeSteps(resolveCode({ template: 'count', from: 1, to: 3 }, board()));
    expect(steps.filter((s) => s.data.frame.event === 'loopCheck').every((s) => s.level === 'pass')).toBe(true);
    expect(steps.filter((s) => s.data.frame.event === 'print').every((s) => s.level === 'detail')).toBe(true);
    expect(steps.at(-1)?.reply).toMatchObject({ key: 'code.done', tone: 'success' });
  });
});

describe('through the app', () => {
  configureReplies({ tts: { speak: () => {}, cancel: () => {} }, chime: () => {} });
  beforeEach(() => resetBoard());
  const say = (t: string) => pipeline.handleUtterance([{ transcript: t, confidence: 0.9 }]);

  it('a loop, then "show it in python": same program, Python now the teacher\'s setting, both in Replays', async () => {
    useBoard.getState().setCodeLang('java');
    await say('sum of 1 to 5 using a for loop');
    expect(useBoard.getState().params.display).toBe('java');
    await say('show it in python');
    const s = useBoard.getState();
    expect(s.params.display).toBe('python');
    expect(s.codeLang).toBe('python');
    expect(s.replays.map((r) => r.scene)).toEqual(['code', 'code']);
    expect((s.steps.at(-1)?.data as { frame: { output: string[] } }).frame.output).toEqual(['sum = 15']);
  });
});
