import { stripWake } from '../wake';

describe('stripWake', () => {
  it.each([
    ['Board, binary search for 12', 'binary search for 12'],
    ['board make an array', 'make an array'],
    ['Bord, sort it', 'sort it'],
    ['boad undo', 'undo'],
    ['Bored. Clear', 'Clear'],
    ['bod slower', 'slower'],
    ['Okay board, replay', 'replay'],
    ['so now board next step', 'next step'],
    ['BOARD: pause', 'pause'],
    ['Board', ''],
    ["Board's linked list 3 7 9", 'linked list 3 7 9'],
  ])('%s -> %s', (input, expected) => {
    expect(stripWake(input)).toBe(expected);
  });

  it.each([
    ['binary search for 12'],
    ['look at the board here'],
    ['so the middle element is 9'],
    [''],
    ['   '],
    ['okay so now we will see board binary search'],
    ['keyboard binary search'],
  ])('ignores "%s"', (input) => {
    expect(stripWake(input)).toBeNull();
  });
});
