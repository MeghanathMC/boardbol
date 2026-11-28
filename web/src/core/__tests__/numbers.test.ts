import { extractNumbers, normalizeRanges, parseRange, wordsToDigits } from '../numbers';

const digits = (s: string) => wordsToDigits(s).text;

describe('wordsToDigits', () => {
  it.each([
    ['fourteen', '14'],
    ['array of ten elements five to fourteen', 'array of 10 elements 5 to 14'],
    ['twenty one', '21'],
    ['ninety nine', '99'],
    ['forty', '40'],
    ['one hundred', '100'],
    ['a hundred', '100'],
    ['zero', '0'],
    ['das', '10'],
    ['baarah', '12'],
    ['baara', '12'],
    ['bees', '20'],
    ['das elements', '10 elements'],
    ['paanch se das', '5 se 10'],
    ['ek do teen', '1 2 3'],
  ])('%s -> %s', (input, expected) => {
    expect(digits(input)).toBe(expected);
  });

  it('keeps ambiguous Hindi words as English when no number is near', () => {
    expect(digits('do a binary search')).toBe('do a binary search');
    expect(digits('no 14')).toBe('no 14');
  });

  it('reads ambiguous Hindi words as numbers next to number context', () => {
    expect(digits('do se das')).toBe('2 se 10');
    expect(digits('1 do 3')).toBe('1 2 3');
  });

  it('reports converted Hindi words', () => {
    expect(wordsToDigits('das elements baarah').hindi).toEqual(['das', 'baarah']);
    expect(wordsToDigits('ten elements').hindi).toEqual([]);
  });
});

describe('normalizeRanges', () => {
  it.each([
    ['5-14', '5 to 14'],
    ['5 - 14', '5 to 14'],
    ['1 se 10', '1 to 10'],
    ['1 se 10 tak', '1 to 10'],
    ['5 till 14', '5 to 14'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeRanges(input)).toBe(expected);
  });
});

describe('parseRange', () => {
  it('expands ascending ranges', () => {
    expect(parseRange('array of 10 elements 5 to 14')?.values).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });
  it('expands descending ranges', () => {
    expect(parseRange('5 to 1')?.values).toEqual([5, 4, 3, 2, 1]);
  });
  it('refuses huge ranges', () => {
    expect(parseRange('1 to 1000')).toBeNull();
  });
  it('returns null without a range', () => {
    expect(parseRange('3 7 9')).toBeNull();
  });
});

describe('extractNumbers', () => {
  it('finds every number in order', () => {
    expect(extractNumbers('linked list 3 7 and 9')).toEqual([3, 7, 9]);
    expect(extractNumbers('no numbers')).toEqual([]);
  });
});
