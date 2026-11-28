import { buildAtomSteps, findElement, resolveAtom, shells, validateAtom, valency } from './steps';

describe('electron shells (2, 8, 8, 2)', () => {
  it.each([
    [1, [1]],
    [2, [2]],
    [6, [2, 4]],
    [10, [2, 8]],
    [11, [2, 8, 1]],
    [17, [2, 8, 7]],
    [18, [2, 8, 8]],
    [20, [2, 8, 8, 2]],
  ])('Z = %i -> %j', (z, expected) => {
    expect(shells(z)).toEqual(expected);
  });

  it('valency: Na 1, Cl 1, O 2, C 4, noble gases 0', () => {
    expect(valency(11)).toEqual({ valence: 1, valency: 1 });
    expect(valency(17)).toEqual({ valence: 7, valency: 1 });
    expect(valency(8).valency).toBe(2);
    expect(valency(6).valency).toBe(4);
    for (const z of [2, 10, 18]) expect(valency(z).valency).toBe(0);
  });
});

describe('finding elements', () => {
  it('by name, symbol, number and alias', () => {
    expect(findElement('sodium')?.z).toBe(11);
    expect(findElement('Na')?.z).toBe(11);
    expect(findElement(17)?.name).toBe('Chlorine');
    expect(findElement('11')?.symbol).toBe('Na');
    expect(findElement('sulfur')?.z).toBe(16);
  });
  it('unknown or beyond 20 is refused', () => {
    expect(findElement('iron')).toBeUndefined();
    expect(validateAtom({ element: 'iron' })).toMatchObject({ errorKey: 'atomRange' });
    expect(validateAtom({ z: 26 })).toMatchObject({ errorKey: 'atomRange' });
    expect(validateAtom({})).toMatchObject({ missing: ['element'], errorKey: 'atomAsk' });
  });
});

describe('atom steps', () => {
  it('sodium: nucleus, shells, one fill step per shell, then the summary', () => {
    const steps = buildAtomSteps(resolveAtom({ element: 'sodium' }));
    expect(steps.map((s) => s.id)).toEqual(['atom.nucleus', 'atom.shells', 'atom.fill0', 'atom.fill1', 'atom.fill2', 'atom.summary']);
    expect(steps[0]?.captionVars).toMatchObject({ p: 11, n: 12 });
    expect(steps.at(-1)?.reply).toMatchObject({ key: 'atom.summary', vars: { config: '2, 8, 1', valence: 1, valency: 1 } });
  });
});
