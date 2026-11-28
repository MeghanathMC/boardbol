import { pickTarget } from '../../core/ruleHelpers';
import type { CommandRule } from '../../core/types';

export const binarySearchRules: CommandRule[] = [
  {
    id: 'binary_search.run',
    patterns: [/\bbinary\s+search\b/, /\bsearch\b.*\b(?:using|with|by)\s+binary\b/],
    toIntent: (_m, text) => {
      const target = pickTarget(text);
      return {
        action: 'run',
        scene: 'binary_search',
        params: target === undefined ? {} : { target },
      };
    },
  },
];
