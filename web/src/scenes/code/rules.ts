/**
 * Voice rules for code in memory (they see normalised text: "for loop from 1
 * to 5", Hinglish "1 se 5 tak" already turned into "1 to 5"). Every rule
 * needs a loop word or a code phrase, so array sentences are never taken.
 */
import type { CommandRule } from '../../core/types';

const LANG = '(python|java|c)';
/** "in python" at the end of a request. */
const langOf = (text: string): { lang?: 'c' | 'java' | 'python' } => {
  const m = new RegExp(`\\bin\\s+${LANG}(?:\\s+language)?$`).exec(text);
  return m ? { lang: m[1] as 'c' | 'java' | 'python' } : {};
};

/** "1 to 5", "from 0 to 4", "up to 8", "till 6". */
function range(text: string): { from?: number; to?: number } {
  const m = /\b(?:from\s+)?(-?\d+)\s+(?:to|till|until|upto|up to)\s+(-?\d+)\b/.exec(text);
  if (m) return { from: Number(m[1]), to: Number(m[2]) };
  const up = /\b(?:up\s*to|upto|till|until)\s+(\d+)\b/.exec(text);
  return up ? { to: Number(up[1]) } : {};
}

/** A request, not talk about a loop ("this loop runs 5 times" draws nothing). */
const ASK = '(?=.*\\b(?:show|explain|draw|make|create|demonstrate|run|visuali[sz]e|teach|write|how|give|start|call|dikhao|samjhao|batao|banao|chalao)\\b)';
const LOOP_WORD = '(?:\\b(?:for|4)\\s+loops?\\b|\\bloops?\\b)';

export const codeRules: CommandRule[] = [
  {
    // "show it in python", "convert this to java", "python mein dikhao"
    id: 'code.lang',
    patterns: [
      new RegExp(`^(?:now\\s+)?(?:show|write|convert|change|switch|translate|do|explain|run)?\\s*(?:it|this|that|the\\s+code|the\\s+program|same)?\\s*(?:in|to|into)\\s+${LANG}(?:\\s+language)?$`),
      // Normalised: "dikhao" arrives as "show".
      new RegExp(`^${LANG}\\s+(?:mein|me|main)(?:\\s+(?:show|dikhao|likho|batao|karo|write))?$`),
    ],
    toIntent: (m) => ({ action: 'edit', scene: 'code', params: { lang: (m[1] ?? 'java') as 'c' | 'java' | 'python' } }),
  },
  {
    // "factorial of 5 using recursion", "explain recursion", "show the call stack"
    id: 'code.factorial',
    patterns: [/\bfactorial\b/, new RegExp(`^${ASK}.*\\b(?:recursion|recursive|call\\s+stack|stack\\s+frames?)\\b`)],
    toIntent: (_m, text) => {
      const n = /\bfactorial\s+(?:of\s+)?(\d+)\b/.exec(text) ?? /\b(\d+)\s*(?:factorial|!)/.exec(text) ?? /\b(\d+)\b/.exec(text);
      return { action: 'create', scene: 'code', params: { template: 'factorial', ...(n ? { value: Number(n[1]) } : {}), ...langOf(text) } };
    },
  },
  {
    // "fibonacci of 5", "fibonacci using recursion"
    id: 'code.fibonacci',
    patterns: [/\bfibonacci\b|\bfibo\b|\bfib\b/],
    toIntent: (_m, text) => {
      const n = /\b(\d+)\b/.exec(text);
      return { action: 'create', scene: 'code', params: { template: 'fibonacci', ...(n ? { value: Number(n[1]) } : {}), ...langOf(text) } };
    },
  },
  {
    // "pass an array to a function", "function that adds up an array"
    id: 'code.arraysum',
    patterns: [/^(?=.*\b(?:functions?|methods?)\b)(?=.*\barrays?\b)/],
    toIntent: (_m, text) => {
      const nums = [...text.matchAll(/-?\d+/g)].map((m) => Number(m[0]));
      return { action: 'create', scene: 'code', params: { template: 'arraysum', ...(nums.length >= 2 ? { values: nums.slice(0, 8) } : {}), ...langOf(text) } };
    },
  },
  {
    // "show how a function works", "function call", "function that adds 4 and 7"
    id: 'code.add',
    patterns: [new RegExp(`^${ASK}.*\\b(?:functions?|methods?)\\b`), /\bfunction\s+calls?\b/, /\bfunction\s+(?:that|to)\s+adds?\b/],
    toIntent: (_m, text) => {
      const nums = [...text.matchAll(/-?\d+/g)].map((m) => Number(m[0]));
      return { action: 'create', scene: 'code', params: { template: 'add', ...(nums.length >= 2 ? { values: nums.slice(0, 2) } : {}), ...langOf(text) } };
    },
  },
  {
    // "multiplication table of 7", "3 ka table"
    id: 'code.table',
    patterns: [/\b(?:multiplication\s+)?table\s+of\s+(\d+)\b/, /\b(\d+)\s+ka\s+table\b/],
    toIntent: (m, text) => ({ action: 'create', scene: 'code', params: { template: 'table', value: Number(m[1]), ...(range(text).to ? { to: range(text).to } : {}), ...langOf(text) } }),
  },
  {
    // "nested loop", "nested for loop with 4 rows"
    id: 'code.nested',
    patterns: [/\bnested\s+(?:for\s+|4\s+)?loops?\b/],
    toIntent: (_m, text) => {
      const rows = /\b(\d+)\s+(?:rows?|lines?|times)\b/.exec(text) ?? /\b(\d+)\b/.exec(text);
      return { action: 'create', scene: 'code', params: { template: 'nested', ...(rows ? { count: Number(rows[1]) } : {}), ...langOf(text) } };
    },
  },
  {
    // "while loop countdown from 5", "countdown from 10", "explain while loop"
    id: 'code.countdown',
    patterns: [/\bcount\s*down\b/, new RegExp(`^${ASK}.*\\bwhile\\s+loops?\\b`)],
    toIntent: (_m, text) => {
      const n = /\bfrom\s+(\d+)\b/.exec(text) ?? /\b(\d+)\b/.exec(text);
      return { action: 'create', scene: 'code', params: { template: 'countdown', ...(n ? { from: Number(n[1]) } : {}), ...langOf(text) } };
    },
  },
  {
    // "sum of 1 to 10 using a for loop", "add numbers from 1 to 5 with a loop"
    id: 'code.sum',
    patterns: [/\bsum\s+of\b.*\b\d+\s+to\s+\d+/, new RegExp(`^${ASK}(?=.*\\b(?:sum|adds?|adding|total|addition)\\b).*${LOOP_WORD}`)],
    toIntent: (_m, text) => ({ action: 'create', scene: 'code', params: { template: 'sum', ...range(text), ...langOf(text) } }),
  },
  {
    // "print squares of 1 to 5", "squares using a loop"
    id: 'code.squares',
    patterns: [/\bsquares?\s+of\b.*\b\d+\s+to\s+\d+/, new RegExp(`^${ASK}(?=.*\\bsquares?\\b).*${LOOP_WORD}`)],
    toIntent: (_m, text) => ({ action: 'create', scene: 'code', params: { template: 'squares', ...range(text), ...langOf(text) } }),
  },
  {
    // "for loop from 1 to 5", "explain for loop", "show how a loop works"
    id: 'code.count',
    patterns: [new RegExp(`^${ASK}.*${LOOP_WORD}`), new RegExp(`${LOOP_WORD}.*\\b\\d+\\s+to\\s+\\d+|\\b\\d+\\s+to\\s+\\d+.*${LOOP_WORD}`)],
    toIntent: (_m, text) => ({ action: 'create', scene: 'code', params: { template: 'count', ...range(text), ...langOf(text) } }),
  },
];
