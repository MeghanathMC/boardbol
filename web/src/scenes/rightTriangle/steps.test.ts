import { buildTriangleSteps, hypotenuse, validateTriangle } from './steps';

describe('right triangle', () => {
  it('3, 4 -> 25 = 5²', () => {
    const steps = buildTriangleSteps({ sides: [3, 4] });
    expect(steps.map((s) => s.data.phase)).toEqual([1, 2, 3, 4]);
    expect(steps[3]).toMatchObject({
      captionKey: 'rt.hyp',
      captionVars: { a2: 9, b2: 16, c2: 25, c: 5 },
      reply: { key: 'rt.hyp' },
    });
  });
  it('non-whole hypotenuse is shown to 2 decimals', () => {
    const last = buildTriangleSteps({ sides: [2, 3] })[3];
    expect(last?.captionKey).toBe('rt.hypRoot');
    expect(last?.captionVars).toMatchObject({ c2: 13, c: 3.61 });
  });
  it('validates sides 1 to 12', () => {
    expect(validateTriangle({})).toMatchObject({ missing: ['sides'], errorKey: 'askSides' });
    expect(validateTriangle({ sides: [0, 4] })).toMatchObject({ errorKey: 'sideRange' });
    expect(validateTriangle({ sides: [3, 13] })).toMatchObject({ errorKey: 'sideRange' });
    expect(validateTriangle({ sides: [12, 5] }).ok).toBe(true);
  });
  it('hypotenuse', () => {
    expect(hypotenuse(5, 12)).toEqual({ c2: 169, c: 13, whole: true });
    expect(hypotenuse(1, 1).whole).toBe(false);
  });
});
