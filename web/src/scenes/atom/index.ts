import type { SceneDefinition } from '../types';
import { AtomRenderer } from './Renderer';
import { atomRules } from './rules';
import { atomSchema, buildAtomSteps, resolveAtom, validateAtom, type AtomParams, type AtomStepData } from './steps';

export const atomScene: SceneDefinition<AtomParams, AtomStepData> = {
  id: 'atom',
  domain: 'chemistry',
  label: 'Atomic structure',
  schema: atomSchema,
  validate: (p) => validateAtom(p),
  resolve: (p) => resolveAtom(p),
  buildSteps: (p) => buildAtomSteps(p),
  Renderer: AtomRenderer,
  rules: atomRules,
  examples: ['show the structure of sodium', 'Bohr model of carbon', 'atomic number 17'],
};
