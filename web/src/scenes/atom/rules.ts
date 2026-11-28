import type { CommandRule } from '../../core/types';
import { ELEMENTS } from './steps';

const NAMES = [
  ...ELEMENTS.map((e) => e.name.toLowerCase()),
  'aluminum',
  'sulfur',
  'phosphorous',
].join('|');
const NAME_RE = new RegExp(`\\b(${NAMES})\\b`);

/** Element names are distinctive words; symbols ("na", "he", "be") clash with speech, so only names and numbers. */
export const atomRules: CommandRule[] = [
  {
    id: 'atom.byName',
    patterns: [
      new RegExp(`\\b(?:atom|atomic|structure|bohr|electron|electrons|configuration|shells?|model|draw|show|make|explain)\\b.*\\b(?:${NAMES})\\b`),
      new RegExp(`\\b(?:${NAMES})\\b.*\\b(?:atom|atomic|structure|bohr|electron|electrons|configuration|shells?|model)\\b`),
      new RegExp(`^(?:what about|and|now)\\s+(?:${NAMES})$`),
    ],
    toIntent: (_m, text) => ({ action: 'create', scene: 'atom', params: { element: NAME_RE.exec(text)?.[1] ?? '' } }),
  },
  {
    id: 'atom.byNumber',
    patterns: [/\b(?:atomic number|element|atom number|element number)\s+(\d+)\b/],
    toIntent: (m) => ({ action: 'create', scene: 'atom', params: { z: Number(m[1]) } }),
  },
];
