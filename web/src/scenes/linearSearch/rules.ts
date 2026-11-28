import { pickTarget } from '../../core/ruleHelpers';
import type { CommandRule } from '../../core/types';

export const linearSearchRules: CommandRule[] = [
  {
    id: 'linear_search.run',
    patterns: [
      /\b(?:linear|sequential)\s+search\b/,
      /\bsearch\b.*\b(?:using|with|by)\s+(?:linear|sequential)\b/,
    ],
    toIntent: (_m, text) => {
      const target = pickTarget(text);
      return {
        action: 'run',
        scene: 'linear_search',
        params: target === undefined ? {} : { target },
      };
    },
  },
];
