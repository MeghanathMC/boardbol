import { extractNumbers } from '../../core/numbers';
import type { CommandRule } from '../../core/types';

/** Numbers in the sentence ("bubble sort 5 3 8 1") sort those; otherwise the board's array. */
const withValues = (text: string, algorithm: 'bubble' | 'merge') => {
  const values = extractNumbers(text);
  return {
    action: 'run' as const,
    scene: 'sort' as const,
    params: values.length >= 2 ? { algorithm, values } : { algorithm },
  };
};

export const sortRules: CommandRule[] = [
  {
    id: 'sort.bubble',
    patterns: [/\bbubble\s*sort/, /\bsort\b.*\b(?:using|with|by)\s+bubble\b/],
    toIntent: (_m, text) => withValues(text, 'bubble'),
  },
  {
    id: 'sort.merge',
    patterns: [/\bmerge\s*sort/, /\bsort\b.*\b(?:using|with|by)\s+merge\b/],
    toIntent: (_m, text) => withValues(text, 'merge'),
  },
];
