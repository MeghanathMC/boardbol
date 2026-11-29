/**
 * Checks a model's made-up numbers against what the teacher asked for.
 * Small models understand "negative numbers" but can still write [-5, -3, 0, 2].
 * Conditions it can't read pass, so this only ever blocks clear mistakes.
 */
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORDS[s]);

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

/** Which of the teacher's conditions do these numbers break? Null when they meet all it can check. */
export function brokenCondition(heard: string, values: number[]): string | null {
  const t = heard.toLowerCase();
  const all = (ok: (v: number) => boolean) => values.every(ok);
  if (/\bnegative\b/.test(t) && !all((v) => v < 0)) return 'negative';
  if (/\bpositive\b/.test(t) && !all((v) => v > 0)) return 'positive';
  if (/\beven\b/.test(t) && !all((v) => v % 2 === 0)) return 'even';
  if (/\bodd\b/.test(t) && !all((v) => Math.abs(v % 2) === 1)) return 'odd';
  if (/\bprimes?\b/.test(t) && !all(isPrime)) return 'prime';
  const between = /\bbetween\s+(-?\d+)\s+(?:and|to)\s+(-?\d+)/.exec(t);
  if (between) {
    const [lo, hi] = [Number(between[1]), Number(between[2])].sort((a, b) => a - b) as [number, number];
    if (!all((v) => v >= lo && v <= hi)) return 'between';
  }
  const mult = /\bmultiples?\s+of\s+(\d+|\w+)/.exec(t);
  const m = mult ? num(mult[1] as string) : undefined;
  if (m && !all((v) => v % m === 0)) return 'multiples';
  const digits = /\b(\d+|\w+)[\s-]digits?\b/.exec(t);
  const d = digits ? num(digits[1] as string) : undefined;
  if (d && !all((v) => String(Math.abs(v)).length === d)) return 'digits';
  return null;
}
