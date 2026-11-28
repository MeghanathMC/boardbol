import type { BoardState } from '../../core/types';
import { initialBoardState } from '../../store/board';
import { buildArraySteps, resolveArray, validateArray } from './steps';

const board = (over: Partial<BoardState> = {}): BoardState => ({ ...initialBoardState(), ...over });
const withArray = (values: number[], colours: Record<number, string> = {}) =>
  board({ scene: 'array', params: { values, colours } });

describe('array: validate', () => {
  it('asks for values when none are given', () => {
    expect(validateArray({}, board())).toMatchObject({ ok: false, missing: ['values'], errorKey: 'askValues' });
    expect(validateArray({ count: 5 }, board())).toMatchObject({ errorKey: 'askValuesCount', vars: { count: 5 } });
  });
  it('caps at 16 boxes', () => {
    expect(validateArray({ values: Array.from({ length: 17 }, (_, i) => i) }, board())).toMatchObject({ errorKey: 'tooMany' });
    expect(validateArray({ values: Array.from({ length: 16 }, (_, i) => i) }, board()).ok).toBe(true);
  });
  it('edits need an array on the board', () => {
    expect(validateArray({ op: 'add', value: 1 }, board())).toMatchObject({ errorKey: 'noArray' });
  });
  it('change needs the value to exist; index must be in range', () => {
    expect(validateArray({ op: 'change', from: 99, to: 1 }, withArray([1, 2]))).toMatchObject({ errorKey: 'valueNotFound' });
    expect(validateArray({ op: 'change', index: 5, to: 1 }, withArray([1, 2]))).toMatchObject({ errorKey: 'indexOut' });
    expect(validateArray({ op: 'change', from: 2, to: 9 }, withArray([1, 2])).ok).toBe(true);
  });
  it('edits work on an array left by a search', () => {
    const b = board({ scene: 'binary_search', params: { values: [1, 2, 3], target: 2 } });
    expect(validateArray({ op: 'add', value: 4 }, b).ok).toBe(true);
  });
});

describe('array: resolve edits', () => {
  it('change 14 to 40', () => {
    const r = resolveArray({ op: 'change', from: 14, to: 40 }, withArray([5, 14, 20]));
    expect(r.values).toEqual([5, 40, 20]);
    expect(r.edit).toEqual({ kind: 'change', index: 1 });
  });
  it('add at the end', () => {
    expect(resolveArray({ op: 'add', value: 20 }, withArray([1, 2])).values).toEqual([1, 2, 20]);
  });
  it('colour the middle box', () => {
    const r = resolveArray({ op: 'colour', colour: 'red', position: 'middle' }, withArray([1, 2, 3, 4, 5]));
    expect(r.colours).toEqual({ 2: 'red' });
  });
  it('sort remembers where each value came from, and colours travel with values', () => {
    const r = resolveArray({ op: 'sort' }, withArray([30, 10, 20], { 0: 'red' }));
    expect(r.values).toEqual([10, 20, 30]);
    expect(r.edit).toEqual({ kind: 'sort', moveFrom: [1, 2, 0] });
    expect(r.colours).toEqual({ 2: 'red' });
  });
});

describe('array: steps', () => {
  it('a new array is one build step with a range caption', () => {
    const steps = buildArraySteps({ values: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14] });
    expect(steps).toHaveLength(1);
    expect(steps[0]?.data.build).toBe(true);
    expect(steps[0]?.reply).toMatchObject({ key: 'arr.range', vars: { n: 10, first: 5, last: 14 } });
    expect(steps[0]?.holdMs).toBeGreaterThan(3000);
  });
  it('a non-consecutive array lists its values', () => {
    expect(buildArraySteps({ values: [3, 7, 1] })[0]?.reply).toMatchObject({ key: 'arr.list', vars: { list: '3, 7, 1' } });
  });
  it('a single element works', () => {
    expect(buildArraySteps({ values: [4] })[0]?.data.values).toEqual([4]);
  });
  it('an edit does not rebuild the array', () => {
    const p = resolveArray({ op: 'change', from: 1, to: 9 }, withArray([1, 2]));
    expect(buildArraySteps(p)[0]?.data.build).toBe(false);
  });
});
