import type { SceneDefinition } from '../types';
import { BinarySearchRenderer } from './Renderer';
import { binarySearchRules } from './rules';
import {
  buildBinarySteps,
  resolveSearch,
  searchSchema,
  validateBinary,
  type BsStepData,
  type SearchParams,
} from './steps';

export const binarySearchScene: SceneDefinition<SearchParams, BsStepData> = {
  id: 'binary_search',
  domain: 'cs',
  label: 'Binary search',
  schema: searchSchema,
  requires: ['array'],
  validate: validateBinary,
  resolve: resolveSearch,
  buildSteps: (p) => buildBinarySteps(p),
  Renderer: BinarySearchRenderer,
  rules: binarySearchRules,
  examples: ['binary search for 12', 'now search for 3'],
};
