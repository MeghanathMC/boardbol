import type { SceneDefinition } from '../types';
import { CodeRenderer } from './Renderer';
import { codeRules } from './rules';
import { buildCodeSteps, codeSchema, resolveCode, validateCode, type CodeParams, type CodeStepData } from './steps';

export const codeScene: SceneDefinition<CodeParams, CodeStepData> = {
  id: 'code',
  domain: 'cs',
  label: 'Code in memory',
  schema: codeSchema,
  validate: validateCode,
  resolve: resolveCode,
  buildSteps: (p) => buildCodeSteps(p),
  Renderer: CodeRenderer,
  rules: codeRules,
  examples: ['explain for loop from 1 to 5', 'sum of 1 to 10 using a for loop', 'while loop countdown from 5', 'multiplication table of 3', 'nested loop', 'show how a function works', 'factorial of 4 using recursion', 'fibonacci of 5', 'pass an array to a function', 'show it in Python'],
};
