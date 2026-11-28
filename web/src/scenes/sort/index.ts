import type { SceneDefinition } from '../types';
import { SortRenderer } from './Renderer';
import { sortRules } from './rules';
import { buildSortSteps, resolveSort, sortSchema, validateSort, type SortParams, type SortStepData } from './steps';

export const sortScene: SceneDefinition<SortParams, SortStepData> = {
  id: 'sort',
  domain: 'cs',
  label: 'Sorting',
  schema: sortSchema,
  validate: validateSort,
  resolve: resolveSort,
  buildSteps: (p) => buildSortSteps(p),
  Renderer: SortRenderer,
  rules: sortRules,
  examples: ['bubble sort it', 'sort using merge sort', 'merge sort 8 3 5 1 9 2'],
};
