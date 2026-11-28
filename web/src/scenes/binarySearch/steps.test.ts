import type { BoardState } from '../../core/types';
import { initialBoardState } from '../../store/board';
import { buildBinarySteps, validateBinary } from './steps';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const board = (values?: number[]): BoardState => ({
  ...initialBoardState(),
  ...(values ? { scene: 'array' as const, params: { values } } : {}),
});
const run = (values: number[], target: number) => buildBinarySteps({ values, target, colours: {} });

describe('binary search: validate', () => {
  it('needs an array', () => {
    expect(validateBinary({ target: 3 }, board())).toMatchObject({ errorKey: 'noArray' });
  });
  it('refuses an unsorted array instead of silently sorting', () => {
    expect(validateBinary({ target: 3 }, board([3, 1, 2]))).toMatchObject({ errorKey: 'notSorted' });
  });
  it('asks for a missing target', () => {
    expect(validateBinary({}, board([1, 2]))).toMatchObject({ missing: ['target'], errorKey: 'askTarget' });
  });
});

describe('binary search: steps', () => {
  it('12 in 5..14: setup, mid 4 (9 < 12, go right), mid 7 found — 2 checks, not 3', () => {
    const steps = run(range(5, 14), 12);
    expect(steps.map((s) => s.id)).toEqual(['bs.setup', 'bs.check1', 'bs.check2']);
    expect(steps[1]?.data).toMatchObject({ mid: 4, nextLow: 5, nextHigh: 9 });
    expect(steps[1]?.captionKey).toBe('bs.right');
    expect(steps[2]?.data).toMatchObject({ mid: 7, found: 7 });
    expect(steps[2]?.reply).toMatchObject({ key: 'bs.found', vars: { index: 7, checks: 2, checksWord: 'steps' } });
  });

  it('3 in 5..14: range shrinks until low crosses high', () => {
    const steps = run(range(5, 14), 3);
    const last = steps.at(-1);
    expect(last?.id).toBe('bs.crossed');
    expect(last?.data.low).toBeGreaterThan(last?.data.high as number);
    expect(last?.reply).toMatchObject({ key: 'bs.notFound', tone: 'warn' });
    expect(steps.every((s) => s.data.found === undefined)).toBe(true);
  });

  it('target at the first index', () => {
    const steps = run(range(1, 10), 1);
    expect(steps.at(-1)?.data.found).toBe(0);
  });

  it('target at the last index', () => {
    const steps = run(range(1, 10), 10);
    expect(steps.at(-1)?.data.found).toBe(9);
  });

  it('a single element, found in 1 step (singular)', () => {
    const steps = run([7], 7);
    expect(steps.at(-1)?.reply?.vars).toMatchObject({ checks: 1, checksWord: 'step' });
  });

  it('goes left when mid is too big', () => {
    expect(run(range(1, 9), 2)[1]?.captionKey).toBe('bs.left');
  });

  it('never takes more than log2(n)+1 checks', () => {
    const values = range(1, 16);
    for (const t of [...values, 0, 17]) {
      const checks = run(values, t).filter((s) => s.id.startsWith('bs.check')).length;
      expect(checks).toBeLessThanOrEqual(5);
    }
  });
});
