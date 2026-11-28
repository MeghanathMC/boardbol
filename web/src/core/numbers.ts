/**
 * Number words to digits, and value ranges (T15).
 * English 0–100 ("fourteen", "twenty one", "a hundred") and Hindi 0–20
 * ("das", "baarah"), plus helpers that read ranges and lists from a sentence.
 */

const EN_UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};

const EN_TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80,
  ninety: 90,
};

/** Hindi 0–20, with the spellings Chrome tends to produce. */
export const HI_NUMBERS: Record<string, number> = {
  shunya: 0, sifar: 0,
  ek: 1,
  do: 2, doh: 2,
  teen: 3, tin: 3,
  chaar: 4, char: 4, chār: 4,
  paanch: 5, panch: 5, paanc: 5,
  chhe: 6, chhah: 6, che: 6, chhay: 6, chah: 6,
  saat: 7, sat: 7,
  aath: 8, aat: 8, ath: 8,
  nau: 9,
  das: 10, dus: 10,
  gyaarah: 11, gyarah: 11, gyara: 11, gyaara: 11,
  baarah: 12, barah: 12, baara: 12, bara: 12,
  terah: 13, tera: 13,
  chaudah: 14, chaudha: 14, chauda: 14,
  pandrah: 15, pandra: 15,
  solah: 16, sola: 16,
  satrah: 17, satra: 17,
  athaarah: 18, atharah: 18, athara: 18,
  unnees: 19, unnis: 19, unees: 19,
  bees: 20, bis: 20,
};

/**
 * Hindi number words that are also everyday English words. They are only
 * read as numbers next to other number context, so "do a binary search" and
 * "sat on it" keep their English meaning. ("no" is never read as nau.)
 */
const AMBIGUOUS_HI = new Set(['do', 'tin', 'sat', 'bis', 'char', 'che', 'tera', 'bara', 'sola']);

/** Words that make a neighbouring ambiguous Hindi word a number. */
const NUMBER_CONTEXT = new Set([
  'se', 'tak', 'aur', 'elements', 'element', 'items', 'numbers', 'boxes', 'nodes', 'ka', 'ki',
  'ke', 'ko', 'to', 'and',
]);

const isDigits = (w: string | undefined) => w !== undefined && /^\d+$/.test(w);

export interface DigitResult {
  text: string;
  /** Hindi number words that were converted, for language detection. */
  hindi: string[];
}

/**
 * Replace number words with digits.
 *   "array of ten elements five to fourteen" -> "array of 10 elements 5 to 14"
 *   "das elements 1 se 10"                   -> "10 elements 1 se 10"
 */
export function wordsToDigits(text: string): DigitResult {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  const hindi: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i] as string;

    // English: "twenty one", "twenty", "one hundred", "a hundred", "hundred"
    if (w in EN_TENS) {
      const tens = EN_TENS[w] as number;
      const next = words[i + 1];
      const unit = next !== undefined ? EN_UNITS[next] : undefined;
      if (unit !== undefined && unit > 0 && unit < 10) {
        out.push(String(tens + unit));
        i++;
      } else {
        out.push(String(tens));
      }
      continue;
    }
    if (w === 'hundred') {
      const prev = out[out.length - 1];
      if (prev === '1' || prev === 'a') out.pop();
      out.push('100');
      continue;
    }
    if (w in EN_UNITS) {
      out.push(String(EN_UNITS[w]));
      continue;
    }

    // Hindi
    if (w in HI_NUMBERS) {
      if (AMBIGUOUS_HI.has(w)) {
        const prev = out[out.length - 1];
        const next = words[i + 1];
        const nearNumber =
          isDigits(prev) ||
          isDigits(next) ||
          (prev !== undefined && NUMBER_CONTEXT.has(prev)) ||
          (next !== undefined && NUMBER_CONTEXT.has(next)) ||
          (next !== undefined && next in HI_NUMBERS && !AMBIGUOUS_HI.has(next));
        if (!nearNumber) {
          out.push(w);
          continue;
        }
      }
      out.push(String(HI_NUMBERS[w]));
      hindi.push(w);
      continue;
    }

    out.push(w);
  }

  return { text: out.join(' '), hindi };
}

/** "5-14", "5 se 10", "5 till 14" -> "5 to 14"; drops a trailing "tak". */
export function normalizeRanges(text: string): string {
  return text
    .replace(/(\d+)\s*[-–—]\s*(\d+)/g, '$1 to $2')
    .replace(/(\d+)\s+(?:se|till|until|through|thru)\s+(\d+)(?:\s+tak)?/g, '$1 to $2');
}

export const MAX_RANGE = 50;

/** First "a to b" range in the text, as the full list of values. */
export function parseRange(text: string): { values: number[]; match: string } | null {
  const m = /(\d+)\s+to\s+(\d+)/.exec(text);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const len = Math.abs(b - a) + 1;
  if (len > MAX_RANGE) return null;
  const step = a <= b ? 1 : -1;
  const values = Array.from({ length: len }, (_, i) => a + i * step);
  return { values, match: m[0] };
}

/** All whole numbers in the text, in order. */
export function extractNumbers(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number);
}
