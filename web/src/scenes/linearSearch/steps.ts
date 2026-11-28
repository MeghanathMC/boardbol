/** Linear search scene logic (T25). Pure: no React. */
import type { Step } from '../../core/types';
import type { SearchParams } from '../binarySearch/steps';

export interface LsStepData {
  values: number[];
  colours: Record<number, string>;
  target: number;
  /** Cell being checked; values.length means "past the end". */
  at: number;
  found?: number;
}

const plural = (n: number) => (n === 1 ? 'check' : 'checks');

export function buildLinearSteps(p: SearchParams): Step<LsStepData>[] {
  const values = p.values ?? [];
  const colours = p.colours ?? {};
  const target = p.target as number;
  const steps: Step<LsStepData>[] = [];

  for (let i = 0; i < values.length; i++) {
    const value = values[i] as number;
    const hit = value === target;
    steps.push({
      id: `ls.check${i}`,
      data: { values, colours, target, at: i, found: hit ? i : undefined },
      captionKey: hit ? 'ls.hit' : 'ls.check',
      captionVars: { index: i, value, target },
      holdMs: 1100,
      reply: hit
        ? { key: 'ls.found', vars: { target, index: i, checks: i + 1, checksWord: plural(i + 1) }, tone: 'success' }
        : undefined,
    });
    if (hit) return steps;
  }

  steps.push({
    id: 'ls.end',
    data: { values, colours, target, at: values.length },
    captionKey: 'ls.end',
    captionVars: { n: values.length, target },
    reply: { key: 'ls.notFound', vars: { target }, tone: 'warn' },
  });
  return steps;
}
