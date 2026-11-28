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
export function readArrayValues(text: string): ArrayValues {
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
