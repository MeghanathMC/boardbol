import { fixVocab, levenshtein } from '../vocab';

describe('levenshtein', () => {
  it('measures edits', () => {
    expect(levenshtein('minary', 'binary')).toBe(1);
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });
});

describe('fixVocab', () => {
  it.each([
    ['minary search for 12', 'binary search for 12', ['binary']],
    ['binery search for 12', 'binary search for 12', ['binary']],
    ['liner search for 8', 'linear search for 8', ['linear']],
    ['insert note 5 after 3', 'insert node 5 after 3', ['node']],
    ['show the hippo tenuse', 'show the hypotenuse', ['hypotenuse']],
    ['by nary search for 12', 'binary search for 12', ['binary']],
    ['short it', 'sort it', ['sort']],
    ['make an arrey of 5 elements', 'make an array of 5 elements', ['array']],
    ['right triangel with sides 3 and 4', 'right triangle with sides 3 and 4', ['triangle']],
  ])('%s -> %s', (input, expected, corrected) => {
    const r = fixVocab(input);
    expect(r.text).toBe(expected);
    expect(r.corrected).toEqual(corrected);
  });

  it.each([
    ['binary search for 12'],
    ['go away'],
    ['share this'],
    ['add 20 at the end'],
    ['change 14 to 40'],
    ['make the middle box red'],
    ['linked list 3 7 9'],
  ])('leaves "%s" alone', (input) => {
    const r = fixVocab(input);
    expect(r.text).toBe(input);
    expect(r.corrected).toEqual([]);
  });
});
