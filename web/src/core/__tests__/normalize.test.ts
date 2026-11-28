import { normalize } from '../normalize';

const text = (s: string) => normalize(s).text;

describe('normalize: text', () => {
  it.each([
    ['Make an array of 10 elements, 5 to 14.', 'make an array of 10 elements 5 to 14'],
    ['Make an array of ten elements, five to fourteen', 'make an array of 10 elements 5 to 14'],
    ['um, binary search for 12', 'binary search for 12'],
    ['Okay so, binary search for twelve please', 'binary search for 12'],
    ['array 5-14', 'array 5 to 14'],
    ['12 ko search karo', '12 ko search'],
    ['12 ko dhoondo', '12 ko search'],
    ['das elements ka array banao, 1 se 10', '10 elements ka array make 1 to 10'],
    ['14 ko 40 se badlo', '14 ko 40 se change'],
    ['thoda dheere', 'slower'],
    ['phir se', 'again'],
    ['saaf karo', 'clear'],
    ['link list 3, 7, 9', 'linked list 3 7 9'],
    ['right angled triangle with sides 3 and 4', 'right triangle with sides 3 and 4'],
    ['beech wala box laal karo', 'beech wala box red'],
    ["Don't explain", 'dont explain'],
    ['  BINARY   Search   ', 'binary search'],
  ])('%s -> %s', (input, expected) => {
    expect(text(input)).toBe(expected);
  });
});

describe('normalize: language', () => {
  it.each([
    ['binary search for 12', 'en'],
    ['make an array of 10 elements 5 to 14', 'en'],
    ['12 ko search karo', 'hi'],
    ['das elements ka array banao 1 se 10', 'mixed'],
    ['binary search karo 12 ke liye', 'mixed'],
    ['dheere', 'hi'],
  ])('%s -> %s', (input, expected) => {
    expect(normalize(input).language).toBe(expected);
  });
});
