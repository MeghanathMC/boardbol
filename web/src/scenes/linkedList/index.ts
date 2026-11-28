import type { SceneDefinition } from '../types';
import { LinkedListRenderer } from './Renderer';
import { linkedListRules } from './rules';
import {
  buildLinkedListSteps,
  linkedListSchema,
  resolveLinkedList,
  validateLinkedList,
  type LlParams,
  type LlStepData,
} from './steps';

export const linkedListScene: SceneDefinition<LlParams, LlStepData> = {
  id: 'linked_list',
  domain: 'cs',
  label: 'Linked list',
  schema: linkedListSchema,
  validate: validateLinkedList,
  resolve: resolveLinkedList,
  buildSteps: (p) => buildLinkedListSteps(p),
  Renderer: LinkedListRenderer,
  rules: linkedListRules,
  examples: ['linked list 3, 7, 9', 'insert 5 after 3'],
};
