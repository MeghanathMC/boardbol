import { resolveSearch, searchSchema, validateSearch, type SearchParams } from '../binarySearch/steps';
import type { SceneDefinition } from '../types';
import { LinearSearchRenderer } from './Renderer';
import { linearSearchRules } from './rules';
import { buildLinearSteps, type LsStepData } from './steps';

export const linearSearchScene: SceneDefinition<SearchParams, LsStepData> = {
  id: 'linear_search',
  domain: 'cs',
  label: 'Linear search',
  schema: searchSchema,
  requires: ['array'],
  validate: validateSearch,
  resolve: resolveSearch,
  buildSteps: (p) => buildLinearSteps(p),
  Renderer: LinearSearchRenderer,
  rules: linearSearchRules,
  examples: ['linear search for 8'],
};
