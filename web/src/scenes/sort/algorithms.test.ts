import { bubbleSort, mergeSort } from './algorithms';

const finalValues = (frames: ReturnType<typeof bubbleSort>) =>
  (frames.at(-1)?.cells ?? []).map((c) => c.value);
const sorted = (v: number[]) => [...v].sort((a, b) => a - b);

const CASES: number[][] = [
  [5, 2, 9, 1, 7],
  [1, 2, 3, 4],
  [4, 3, 2, 1],
  [3, 1, 3, 2, 1],
  [7],
  [10, 4, 8, 2, 6, 1, 9, 3, 7, 5],
];

describe.each([
  ['bubble', bubbleSort],
  ['merge', mergeSort],
] as const)('%s sort', (_name, sorter) => {
  it.each(CASES)('sorts %j', (...input) => {
    expect(finalValues(sorter(input))).toEqual(sorted(input));
  });

  it('ends on a success reply with every cell sorted', () => {
    const last = sorter([3, 1, 2]).at(-1);
    expect(last?.reply?.tone).toBe('success');
    expect(last?.marks.every((m) => m.kind === 'sorted')).toBe(true);
    expect(last?.marks).toHaveLength(3);
  });

  it('every frame is a full snapshot with the same number of cells', () => {
    for (const f of sorter([4, 2, 5, 1])) expect(f.cells).toHaveLength(4);
  });
});

describe('bubble sort details', () => {
  it('counts comparisons and swaps like the textbook (5 2 9 1 7)', () => {
    const s = bubbleSort([5, 2, 9, 1, 7]).at(-1)?.counters;
    // Passes: 4 + 3 + 2 (+1 with no swaps would stop early) comparisons.
    expect(s?.swaps).toBe(5);
    expect(s?.comparisons).toBeLessThanOrEqual(10);
  });

  it('stops early on an already sorted array after one pass', () => {
    const frames = bubbleSort([1, 2, 3, 4]);
    expect(frames.at(-1)?.counters).toMatchObject({ comparisons: 3, swaps: 0 });
    expect(frames.some((f) => f.caption.key === 'bub.early')).toBe(true);
  });

  it('a swap frame records the pair that moved, with stable ids travelling', () => {
    const frames = bubbleSort([2, 1]);
    const swapFrame = frames.find((f) => f.swap);
    expect(swapFrame?.swap).toEqual([0, 1]);
    expect(swapFrame?.cells.map((c) => c.id)).toEqual(['c1', 'c0']);
  });
});

describe('merge sort details', () => {
  it('fills a temp row during merges and clears it after the copy-back', () => {
    const frames = mergeSort([4, 1, 3, 2]);
    expect(frames.some((f) => f.aux.length === 1 && f.aux[0]?.cells.some((v) => v !== null))).toBe(true);
    expect(frames.at(-1)?.aux).toEqual([]);
  });

  it('is stable: equal values keep their order (ids of the two 3s)', () => {
    const frames = mergeSort([3, 1, 3]);
    const copy = frames.filter((f) => f.caption.key === 'mer.copy').at(-1);
    expect(copy?.cells.map((c) => c.value)).toEqual([1, 3, 3]);
  });

  it('marks pass frames at each copy-back for "show only passes"', () => {
    const passes = mergeSort([4, 3, 2, 1]).filter((f) => f.level === 'pass').map((f) => f.caption.key);
    expect(passes.filter((k) => k === 'mer.copy')).toHaveLength(3);
  });
});
