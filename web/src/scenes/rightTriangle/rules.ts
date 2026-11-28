import { extractNumbers } from '../../core/numbers';
import type { CommandRule } from '../../core/types';

export const rightTriangleRules: CommandRule[] = [
  {
    id: 'right_triangle.create',
    patterns: [/\btriangle\b/, /\bhypotenuse\b/],
    toIntent: (_m, text) => {
      const nums = extractNumbers(text);
      return {
        action: 'create',
        scene: 'right_triangle',
        params: nums.length >= 2 ? { sides: nums.slice(0, 2) } : {},
      };
    },
  },
];
