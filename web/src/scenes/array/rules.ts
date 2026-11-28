import { readArrayValues } from '../../core/ruleHelpers';
import type { CommandRule } from '../../core/types';

export const COLOURS = ['red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink'] as const;
const COLOUR_RE = new RegExp(`\\b(${COLOURS.join('|')})\\b`);

/** Which box an edit points at: a position word, an index, or a value. */
function readTarget(text: string): Record<string, unknown> | null {
  if (/\b(?:middle|center|centre|beech|mid)\b/.test(text)) return { position: 'middle' };
  if (/\bfirst\b/.test(text)) return { position: 'first' };
  if (/\blast\b/.test(text)) return { position: 'last' };
  const idx = /\b(?:index|box|position|cell)\s+(\d+)/.exec(text);
  if (idx) return { index: Number(idx[1]) };
  const val = /\b(\d+)\b/.exec(text);
  if (val) return { value: Number(val[1]) };
  return null;
}

export const arrayRules: CommandRule[] = [
  {
    id: 'array.sort',
    patterns: [/\bsort\b/],
    toIntent: () => ({ action: 'sort', scene: 'array', params: { op: 'sort' } }),
  },
  {
    id: 'array.change.index',
    patterns: [
      /^(?!.*\barray\b).*\b(?:change|replace|update|set|make)\s+(?:the\s+)?(?:index|box|position|cell)\s+(\d+)\s+(?:to|into|as|with)\s+(\d+)\b/,
    ],
    toIntent: (m) => ({
      action: 'edit',
      scene: 'array',
      params: { op: 'change', index: Number(m[1]), to: Number(m[2]) },
    }),
  },
  {
    id: 'array.change.value',
    patterns: [
      // Not "make" here: "array make 1 to 10" is a create, and "make 9 blue" a colour.
      /^(?!.*\barray\b).*\b(?:change|replace|update|set)\s+(?:the\s+)?(?:value\s+|number\s+)?(\d+)\s+(?:to|into|as|with|by)\s+(\d+)\b/,
      // Hinglish: "14 ko 40 se change", "14 ko 40 change"
      /\b(\d+)\s+ko\s+(\d+)(?:\s+se)?\s+change\b/,
      // "14 ki jagah 40" (40 in place of 14)
      /\b(\d+)\s+ki\s+jagah\s+(\d+)/,
    ],
    toIntent: (m) => ({
      action: 'edit',
      scene: 'array',
      params: { op: 'change', from: Number(m[1]), to: Number(m[2]) },
    }),
  },
  {
    id: 'array.colour',
    patterns: [COLOUR_RE],
    toIntent: (m, text) => ({
      action: 'edit',
      scene: 'array',
      params: { op: 'colour', colour: m[1], ...(readTarget(text.replace(COLOUR_RE, ' ')) ?? {}) },
    }),
  },
  {
    id: 'array.add',
    patterns: [
      /\b(?:add|append|push|insert)\s+(\d+)(?:\s+(?:at|to|in|on)\s+(?:the\s+)?(?:end|last|array|back))?\s*$/,
      // Hinglish: "end mein 20 add", "20 add"
      /^(?:end\s+(?:mein|me|par)\s+)?(\d+)\s+add$/,
    ],
    toIntent: (m) => ({ action: 'edit', scene: 'array', params: { op: 'add', value: Number(m[1]) } }),
  },
  {
    id: 'array.create',
    patterns: [/\barray\b/],
    toIntent: (_m, text) => ({ action: 'create', scene: 'array', params: { ...readArrayValues(text) } }),
  },
];
