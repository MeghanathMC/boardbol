import type { SceneDefinition } from '../types';
import { ArrayRenderer } from './Renderer';
import { arrayRules } from './rules';
import {
  arraySchema,
  buildArraySteps,
  resolveArray,
  validateArray,
  type ArrayParams,
  type ArrayStepData,
} from './steps';

export const arrayScene: SceneDefinition<ArrayParams, ArrayStepData> = {
  id: 'array',
  domain: 'cs',
  label: 'Array',
  schema: arraySchema,
  validate: validateArray,
  resolve: resolveArray,
  buildSteps: (p) => buildArraySteps(p),
  Renderer: ArrayRenderer,
  rules: arrayRules,
  examples: [
    'make an array of 10 elements, 5 to 14',
    'change 14 to 40',
    'add 20 at the end',
    'make the middle box red',
    'sort it',
  ],
};
