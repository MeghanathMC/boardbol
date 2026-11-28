import type { SceneDefinition } from '../types';
import { GraphRenderer } from './Renderer';
import { graphRules } from './rules';
import { buildGraphSteps, graphSchema, resolveGraph, validateGraph, type GraphParams, type GraphStepData } from './steps';

export const graphScene: SceneDefinition<GraphParams, GraphStepData> = {
  id: 'graph',
  domain: 'cs',
  label: 'Graph',
  schema: graphSchema,
  validate: validateGraph,
  resolve: resolveGraph,
  buildSteps: (p) => buildGraphSteps(p),
  Renderer: GraphRenderer,
  rules: graphRules,
  examples: ['show a graph', 'BFS from A', 'shortest path from A to F'],
};
