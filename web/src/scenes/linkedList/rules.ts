import { extractNumbers } from '../../core/numbers';
import type { CommandRule } from '../../core/types';

export const linkedListRules: CommandRule[] = [
  {
    id: 'linked_list.insert',
    patterns: [/\b(?:insert|add|put|place)\s+(?:a\s+)?(?:node\s+)?(\d+)\s+after\s+(?:node\s+)?(\d+)/],
    toIntent: (m) => ({
      action: 'edit',
      scene: 'linked_list',
      params: { insert: Number(m[1]), after: Number(m[2]) },
    }),
  },
  {
    // Hinglish: "3 ke baad 5 add" (after 3, add 5)
    id: 'linked_list.insert.hi',
    patterns: [/\b(\d+)\s+ke\s+baad\s+(?:node\s+)?(\d+)(?:\s+(?:add|insert))?\b/],
    toIntent: (m) => ({
      action: 'edit',
      scene: 'linked_list',
      params: { insert: Number(m[2]), after: Number(m[1]) },
    }),
  },
  {
    id: 'linked_list.create',
    patterns: [/\blinked\s+list\b/],
    toIntent: (_m, text) => {
      const values = extractNumbers(text);
      return { action: 'create', scene: 'linked_list', params: values.length ? { values } : {} };
    },
  },
];
