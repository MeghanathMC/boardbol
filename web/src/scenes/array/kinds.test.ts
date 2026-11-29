/**
 * "Put some three even numbers" once filled 1, 3, 6: the fill rule ignored
 * "even". The rules now honour even/odd/prime and stand aside for any other
 * condition, so the language model (or "didn't understand") handles it.
 */
import { describe, expect, it } from 'vitest';
import { parse } from '../../core/parser';
import type { BoardState } from '../../core/types';
import { initialBoardState } from '../../store/board';
import { ALL_RULES } from '../registry';
import { generateValues, resolveArray } from './steps';

const say = (t: string) => parse([{ transcript: t, confidence: 0.92 }], ALL_RULES);
const intentOf = (t: string) => {
  const r = say(t);
  if (r.kind !== 'intent') throw new Error(`"${t}" gave ${r.kind}`);
  return r.intent;
};
const emptyBoxes = (n: number): BoardState => ({ ...initialBoardState(), scene: 'array', params: { values: Array(n).fill(null) } });
const isPrime = (n: number) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d !== 0);

describe('number kinds in the rules', () => {
  it.each([
    ['put some three even numbers', 'even'],
    ['put three even numbers', 'even'],
    ['fill it with odd numbers', 'odd'],
    ['add some prime numbers', 'prime'],
  ])('"%s" fills with %s numbers', (t, kind) => {
    expect(intentOf(t)).toMatchObject({ action: 'edit', scene: 'array', params: { op: 'fill', kind } });
  });

  it('"make an array of 5 even numbers" makes five even numbers', () => {
    expect(intentOf('make an array of 5 even numbers')).toMatchObject({ action: 'create', scene: 'array', params: { count: 5, kind: 'even' } });
  });

  it('numbers the teacher says still win over the kind', () => {
    expect(intentOf('put the even numbers 2 4 6')).toMatchObject({ params: { op: 'fill', values: [2, 4, 6] } });
  });

  it('"put some more numbers" is still a plain fill', () => {
    expect(intentOf('put some more numbers')).toMatchObject({ params: { op: 'fill' } });
  });

  it.each([
    'put some negative numbers',
    'fill it with numbers between 10 and 50',
    'add three multiples of 5',
    'put numbers in descending order',
    'make an array of 5 two digit numbers',
  ])('"%s" is left to the language model, not guessed', (t) => {
    expect(say(t).kind).not.toBe('intent');
  });
});

describe('generated numbers of a kind', () => {
  const seeds = [0, 0.2, 0.5, 0.8, 0.999];
  it.each(seeds)('even, odd and prime are always right, rising, for up to 16 boxes (rng %s)', (r) => {
    for (const n of [1, 3, 10, 16]) {
      const even = generateValues(n, () => r, 'even');
      const odd = generateValues(n, () => r, 'odd');
      const prime = generateValues(n, () => r, 'prime');
      for (const v of [even, odd, prime]) {
        expect(v).toHaveLength(n);
        expect(v).toEqual([...v].sort((a, b) => a - b));
        expect(new Set(v).size).toBe(n);
      }
      expect(even.every((x) => x % 2 === 0)).toBe(true);
      expect(odd.every((x) => x % 2 === 1)).toBe(true);
      expect(prime.every(isPrime)).toBe(true);
    }
  });

  it('the exact case: 3 empty boxes + "put some three even numbers" gives three even numbers', () => {
    const { params } = intentOf('put some three even numbers');
    const out = resolveArray(params, emptyBoxes(3), () => 0.7);
    expect(out.values).toHaveLength(3);
    expect(out.values!.every((v) => typeof v === 'number' && v % 2 === 0)).toBe(true);
  });

  it('a create with a kind fills its boxes', () => {
    const out = resolveArray({ count: 4, kind: 'odd' }, initialBoardState(), () => 0.3);
    expect(out.values!.every((v) => typeof v === 'number' && v % 2 === 1)).toBe(true);
  });
});
