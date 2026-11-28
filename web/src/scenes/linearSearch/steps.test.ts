import { buildLinearSteps } from './steps';

const run = (values: number[], target: number) => buildLinearSteps({ values, target, colours: {} });

describe('linear search: steps', () => {
  it('found 8 at index 3 after 4 checks', () => {
    const steps = run([5, 6, 7, 8, 9], 8);
    expect(steps).toHaveLength(4);
    expect(steps.map((s) => s.data.at)).toEqual([0, 1, 2, 3]);
    expect(steps[3]?.reply).toMatchObject({ key: 'ls.found', vars: { index: 3, checks: 4, checksWord: 'checks' } });
  });
  it('target at the first index: 1 check (singular)', () => {
    const steps = run([4, 5], 4);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.reply?.vars).toMatchObject({ checks: 1, checksWord: 'check' });
  });
  it('target at the last index', () => {
    expect(run([1, 2, 3], 3).at(-1)?.data.found).toBe(2);
  });
  it('not found: checks every cell, then a pointer past the end', () => {
    const steps = run([1, 2, 3], 9);
    expect(steps).toHaveLength(4);
    expect(steps.at(-1)).toMatchObject({ id: 'ls.end', data: { at: 3 }, reply: { key: 'ls.notFound' } });
  });
  it('works on unsorted arrays', () => {
    expect(run([9, 3, 7], 7).at(-1)?.data.found).toBe(2);
  });
});
