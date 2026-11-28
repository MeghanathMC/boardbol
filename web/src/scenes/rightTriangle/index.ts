import type { SceneDefinition } from '../types';
import { RightTriangleRenderer } from './Renderer';
import { rightTriangleRules } from './rules';
import {
  buildTriangleSteps,
  triangleSchema,
  validateTriangle,
  type TriangleParams,
  type TriangleStepData,
} from './steps';

export const rightTriangleScene: SceneDefinition<TriangleParams, TriangleStepData> = {
  id: 'right_triangle',
  domain: 'maths',
  label: 'Right triangle',
  schema: triangleSchema,
  validate: (p) => validateTriangle(p),
  resolve: (p) => ({ sides: p.sides }),
  buildSteps: (p) => buildTriangleSteps(p),
  Renderer: RightTriangleRenderer,
  rules: rightTriangleRules,
  examples: ['right triangle with sides 3 and 4, show squares'],
};
