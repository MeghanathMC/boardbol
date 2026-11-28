/** Right triangle (Pythagoras) scene logic (T27). Pure: no React. */
import { z } from 'zod';
import type { Step, Validation } from '../../core/types';

export const MIN_SIDE = 1;
export const MAX_SIDE = 12;

export const triangleSchema = z.object({ sides: z.array(z.number()).length(2).optional() }).passthrough();

export interface TriangleParams {
  sides?: number[];
}

export interface TriangleStepData {
  a: number;
  b: number;
  /** 1 triangle, 2 square on a, 3 square on b, 4 square on the hypotenuse. */
  phase: 1 | 2 | 3 | 4;
}

export function hypotenuse(a: number, b: number) {
  const c2 = a * a + b * b;
  const c = Math.sqrt(c2);
  return { c2, c, whole: Number.isInteger(c) };
}

export function validateTriangle(p: TriangleParams): Validation {
  if (!p.sides || p.sides.length < 2) return { ok: false, missing: ['sides'], errorKey: 'askSides' };
  if (p.sides.some((s) => !Number.isInteger(s) || s < MIN_SIDE || s > MAX_SIDE)) {
    return { ok: false, errorKey: 'sideRange' };
  }
  return { ok: true };
}

export function buildTriangleSteps(p: TriangleParams): Step<TriangleStepData>[] {
  const [a, b] = p.sides as [number, number];
  const { c2, c, whole } = hypotenuse(a, b);
  const cText = whole ? c : Number(c.toFixed(2));
  const eq = whole
    ? { key: 'rt.hyp', vars: { a, b, a2: a * a, b2: b * b, c2, c: cText } }
    : { key: 'rt.hypRoot', vars: { a, b, a2: a * a, b2: b * b, c2, c: cText } };
  return [
    { id: 'rt.triangle', data: { a, b, phase: 1 }, captionKey: 'rt.triangle', captionVars: { a, b }, holdMs: 2400 },
    { id: 'rt.squareA', data: { a, b, phase: 2 }, captionKey: 'rt.squareA', captionVars: { a, a2: a * a }, holdMs: 1800 },
    { id: 'rt.squareB', data: { a, b, phase: 3 }, captionKey: 'rt.squareB', captionVars: { b, b2: b * b }, holdMs: 1800 },
    {
      id: 'rt.hyp',
      data: { a, b, phase: 4 },
      captionKey: eq.key,
      captionVars: eq.vars,
      holdMs: 3000,
      reply: { key: eq.key, vars: eq.vars, tone: 'success' },
    },
  ];
}
