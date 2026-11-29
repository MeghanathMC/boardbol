import { describe, expect, it } from 'vitest';
import { brokenCondition } from './numberCheck.js';

describe('brokenCondition', () => {
  it.each([
    ['put some negative numbers', [-5, -3, 0, 2, 7], 'negative'],
    ['put some negative numbers', [-8, -3, -1], null],
    ['put three even numbers', [2, 4, 7], 'even'],
    ['fill it with odd numbers', [1, -3, 9], null],
    ['add some prime numbers', [2, 3, 9], 'prime'],
    ['numbers between 10 and 50', [12, 27, 51], 'between'],
    ['numbers between 50 and 10', [12, 27, 43], null],
    ['three multiples of 5', [5, 10, 15], null],
    ['three multiples of five', [5, 12, 15], 'multiples'],
    ['add three two digit numbers', [10, 25, 38], null],
    ['add three two-digit numbers', [10, 250, 38], 'digits'],
    ['put some big numbers', [1, 2, 3], null],
  ])('"%s" with %j → %s', (heard, values, broken) => expect(brokenCondition(heard, values)).toBe(broken));
});
