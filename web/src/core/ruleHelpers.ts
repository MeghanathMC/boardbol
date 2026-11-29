/** Shared helpers for writing command rules. Pure. */
import { extractNumbers, parseRange } from './numbers';

const PRE = '(?:(?:please|the|a|bit|little|more)\\s+)*';
const POST =
  '(?:\\s+(?:please|a|bit|little|more|it|that|this|step|steps|the|board|animation|everything|all|down|up|one|array|list|canvas|screen|again|now|thing))*';

/**
 * A pattern that must be the whole sentence, with a few harmless words
 * allowed around it. Controls use this so "start" in "start a linked list"
 * can never be read as "play".
 *   anchored('slower|slow down') matches "slower", "slow down a bit", "a little slower"
 */
export function anchored(alternatives: string): RegExp {
  return new RegExp(`^${PRE}(?:${alternatives})${POST}$`);
}

/** The number a search is for: the one after "for"/"find", else the only one. */
export function pickTarget(text: string): number | undefined {
  const m = /\b(?:for|find|search|of|number)\s+(\d+)/.exec(text);
  if (m) return Number(m[1]);
  const nums = extractNumbers(text);
  return nums.length > 0 ? nums[0] : undefined;
}

export interface ArrayValues {
  values?: number[];
  count?: number;
}

/**
 * Read array contents from a sentence.
 *   "array of 10 elements 5 to 14" -> { count: 10, values: [5..14] }
 *   "array 3 7 1 9"                -> { values: [3, 7, 1, 9] }
 *   "array of 10 elements"         -> { count: 10 }
 *   "array of 10 elements 5 2 14"  -> { count: 10, values: [5..14] }  ("to" heard as "2")
 */
export function readArrayValues(raw: string): ArrayValues {
  // "5 even numbers" is five numbers; the kind is read separately.
  const text = raw.replace(/\b(?:even|odd|prime)\s+(?=(?:numbers?|values?|elements?|items?)\b)/g, '');
  const countMatch =
    /(\d+)\s+(?:elements?|items?|numbers?|boxes|values|cells)\b/.exec(text) ??
    /\b(?:size|length)\s+(?:of\s+)?(\d+)/.exec(text);
  let count = countMatch ? Number(countMatch[1]) : undefined;
  const rest = countMatch ? text.replace(countMatch[0], ' ') : text;

  const range = parseRange(rest);
  if (range) return { count, values: range.values };

  const nums = extractNumbers(rest);

  // Speech engines often hear "5 to 14" as "5 2 14".
  if (count !== undefined && nums.length === 3 && nums[1] === 2) {
    const [a, , b] = nums as [number, number, number];
    if (b - a + 1 === count) {
      return { count, values: Array.from({ length: count }, (_, i) => a + i) };
    }
  }

  // "array of 5" on its own means five elements, not the value 5.
  if (count === undefined && nums.length === 1 && /\barray of \d+$/.test(rest.trim())) {
    count = nums[0];
    return { count };
  }

  const out: ArrayValues = {};
  if (count !== undefined) out.count = count;
  if (nums.length > 0) out.values = nums;
  return out;
}

/** Kinds of numbers the rules can make up themselves: "put three even numbers". */
export type NumberKind = 'even' | 'odd' | 'prime';

export function readNumberKind(text: string): NumberKind | undefined {
  const m = /\b(even|odd|prime|sam|visham)\b/.exec(text);
  if (!m) return undefined;
  return m[1] === 'sam' ? 'even' : m[1] === 'visham' ? 'odd' : (m[1] as NumberKind);
}

/**
 * Conditions on numbers the rules can't honour ("negative", "between 10 and
 * 50", "multiples of 5"). A rule that makes up numbers stands aside when it
 * hears one, so the sentence goes to the language model instead of getting
 * numbers that ignore it. With no model, BoardBol says it didn't understand,
 * which beats drawing the wrong numbers.
 */
export const UNHANDLED_NUMBER_CONDITION =
  /\b(?:negative|positive|between|greater|bigger|larger|smaller|less|above|below|under|over|multiples?|squares?|cubes?|descending|decreasing|ascending|increasing|reverse|decimals?|fractions?|digits?|consecutive|fibonacci|divisible|factors?|unique|distinct|repeated|duplicates?|large|big|small|tiny|huge)\b/;

/** Wrap rule patterns so they don't match a sentence with an unhandled condition. */
export function unlessCondition(patterns: RegExp[]): RegExp[] {
  return patterns.map((p) => new RegExp(`^(?![\\s\\S]*${UNHANDLED_NUMBER_CONDITION.source})[\\s\\S]*?${p.source.replace(/^\^/, '')}`, p.flags));
}
