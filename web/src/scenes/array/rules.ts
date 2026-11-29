import { extractNumbers } from '../../core/numbers';
import { readArrayValues, readNumberKind, unlessCondition } from '../../core/ruleHelpers';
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
    // "add some numbers", "fill it", "put values in", "numbers daalo"
    id: 'array.fill',
    // "even", "odd" and "prime" are honoured; other conditions go to the model.
    patterns: unlessCondition([
      /\b(?:add|put|fill|insert|enter|give|write)\b.*\b(?:numbers?|values?|data)\b/,
      /\b(?:numbers?|values?)\b.*\b(?:add|put|fill)\b/,
      /^fill(?:\s+(?:it|them|in|up|the\s+array|the\s+boxes))*$/,
    ]),
    toIntent: (_m, text) => {
      const nums = extractNumbers(text);
      const kind = readNumberKind(text);
      if (nums.length >= 2) return { action: 'edit', scene: 'array', params: { op: 'fill', values: nums } };
      return { action: 'edit', scene: 'array', params: kind ? { op: 'fill', kind } : { op: 'fill' } };
    },
  },
  {
    id: 'array.remove',
    patterns: [
      /\b(?:remove|delete|drop|erase|take\s+out)\s+(?:the\s+)?(?:number\s+|value\s+)?(\d+)\b/,
      /\b(\d+)\s+(?:ko\s+)?remove\b/,
      /\b(?:remove|delete|drop)\s+(?:the\s+)?(first|last|middle)\b/,
      /\b(?:remove|delete|drop)\s+(?:the\s+)?(?:index|box|position)\s+(\d+)/,
    ],
    toIntent: (m, text) => {
      const pos = /\b(first|last|middle)\b/.exec(text)?.[1];
      const idx = /\b(?:index|box|position)\s+(\d+)/.exec(text)?.[1];
      const params: Record<string, unknown> = { op: 'remove' };
      if (pos) params.position = pos;
      else if (idx) params.index = Number(idx);
      else params.value = Number(m[1]);
      return { action: 'edit', scene: 'array', params };
    },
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
    // Needs an action word ("make an array of 10") or actual numbers ("array 3 7 9"),
    // so teaching talk like "an array is a row of boxes" doesn't draw anything.
    id: 'array.create',
    patterns: unlessCondition([
      /^(?=.*\b(?:make|create|draw|build|show|give|need|want|new|start|only)\b).*\barray\b/,
      /\barray\b.*\b\d+\s+(?:to\s+)?\d+/,
    ]),
    toIntent: (_m, text) => {
      const kind = readNumberKind(text);
      const read = readArrayValues(text);
      // "an array of 5 even numbers": five boxes filled with even numbers.
      return { action: 'create', scene: 'array', params: kind && !read.values ? { ...read, kind } : { ...read } };
    },
  },
];
