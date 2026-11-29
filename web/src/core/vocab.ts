/**
 * Vocabulary fix (T16). The speech engine mishears teaching words, especially
 * in Indian English ("minary search", "note" for node, "hippo tenuse"). Each
 * word close to a teaching word is snapped to it.
 */

export const TEACHING_VOCAB = [
  'array',
  'binary',
  'linear',
  'search',
  'node',
  'nodes',
  'index',
  'insert',
  'triangle',
  'hypotenuse',
  'square',
  'squares',
  'pointer',
  'linked',
  'element',
  'elements',
  'sort',
  'replay',
  'undo',
  'redo',
  'explain',
  'slower',
  'faster',
  'middle',
] as const;

const VOCAB = new Set<string>(TEACHING_VOCAB);

/** Real words the rules rely on; never "correct" these. */
const PROTECTED = new Set([
  'after', 'and', 'add', 'at', 'back', 'box', 'change', 'clear', 'colour', 'color', 'end', 'find',
  'first', 'for', 'green', 'last', 'list', 'make', 'next', 'pause', 'play', 'red', 'blue',
  'show', 'side', 'sides', 'start', 'the', 'with', 'yellow', 'search', 'into', 'value', 'values',
  // Command verbs one or two letters away from a teaching word ("replace" vs "replay").
  'replace', 'update', 'append', 'push', 'place', 'put', 'remove', 'delete', 'erase', 'sorted',
  'using', 'insert', 'linear', 'inside', 'faster', 'slower', 'lower', 'master',
  // Code in memory: "code" is one letter from "node".
  'code', 'codes', 'loop', 'loops', 'print', 'while', 'python', 'java', 'nested', 'table', 'typed', 'program', 'memory', 'variable', 'count',
]);

/** Classic Levenshtein edit distance. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + cost);
    }
    prev = cur;
  }
  return prev[b.length] as number;
}

/**
 * How far a word may be from a vocabulary word. Short words get less room,
 * because "away" vs "array" or "share" vs "square" are real, different words.
 */
function allowedDistance(len: number): number {
  if (len < 4) return 0;
  if (len <= 5) return 1;
  return 2;
}

function closest(word: string): { target: string; distance: number } | null {
  const max = allowedDistance(word.length);
  if (max === 0) return null;
  let best: { target: string; distance: number } | null = null;
  for (const target of TEACHING_VOCAB) {
    // Cheap length filter before the full distance.
    if (Math.abs(target.length - word.length) > max) continue;
    const d = levenshtein(word, target);
    if (d <= max && (!best || d < best.distance)) best = { target, distance: d };
  }
  return best;
}

const isWord = (w: string | undefined): w is string => !!w && /^\p{L}+$/u.test(w);

export interface VocabFix {
  text: string;
  /** Teaching words that replaced a misheard word, e.g. ['binary']. */
  corrected: string[];
}

/**
 *   fixVocab("minary search for 12")  -> "binary search for 12", corrected ['binary']
 *   fixVocab("insert note 5")         -> "insert node 5"
 *   fixVocab("show hippo tenuse")     -> "show hypotenuse"
 */
export function fixVocab(text: string): VocabFix {
  const words = text.split(' ').filter(Boolean);
  const out: string[] = [];
  const corrected: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i] as string;
    const next = words[i + 1];

    const keep = !isWord(w) || VOCAB.has(w) || PROTECTED.has(w);

    // Two words that together sound like one teaching word: "hippo tenuse", "by nary".
    if (isWord(w) && isWord(next) && !VOCAB.has(w) && !VOCAB.has(next) && !PROTECTED.has(next)) {
      const joined = w + next;
      const pair = joined.length >= 6 ? closest(joined) : null;
      if (pair) {
        out.push(pair.target);
        corrected.push(pair.target);
        i++;
        continue;
      }
    }

    if (keep) {
      out.push(w);
      continue;
    }

    const single = closest(w);
    if (single) {
      out.push(single.target);
      corrected.push(single.target);
    } else {
      out.push(w);
    }
  }

  return { text: out.join(' '), corrected };
}
