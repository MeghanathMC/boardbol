/** Binary search scene logic (T24). Pure: no React. */
import { z } from 'zod';
import type { BoardState, Step, Validation } from '../../core/types';
import { boardColours, boardValues, hasEmpty } from '../array/steps';
import { isSortedAsc } from '../shared/arrayLayout';

export const searchSchema = z.object({ target: z.number().int().optional() }).passthrough();

export interface SearchParams {
  target?: number;
  values?: number[];
  colours?: Record<number, string>;
}

export type BsPhase = 'setup' | 'check' | 'crossed';

export interface BsStepData {
  values: number[];
  colours: Record<number, string>;
  target: number;
  phase: BsPhase;
  /** Search range before this step's decision. */
  low: number;
  high: number;
  /** Search range after it (where low/high slide to). */
  nextLow: number;
  nextHigh: number;
  mid?: number;
  found?: number;
}

/** Shared by binary and linear search: an array must be on the board. */
export function validateSearch(p: SearchParams, board: BoardState): Validation {
  const values = boardValues(board);
  if (!values) return { ok: false, errorKey: 'noArray' };
  if (hasEmpty(values)) return { ok: false, errorKey: 'arrayEmpty' };
  if (p.target === undefined) return { ok: false, missing: ['target'], errorKey: 'askTarget' };
  return { ok: true };
}

export function validateBinary(p: SearchParams, board: BoardState): Validation {
  const v = validateSearch(p, board);
  if (!v.ok) return v;
  // Teaching mistake: never silently sort.
  if (!isSortedAsc(boardValues(board) as number[])) return { ok: false, errorKey: 'notSorted' };
  return { ok: true };
}

export function resolveSearch(p: SearchParams, board: BoardState): SearchParams {
  // validateSearch has already ruled out empty boxes.
  return { target: p.target, values: (boardValues(board) ?? []) as number[], colours: boardColours(board) };
}

const plural = (n: number) => (n === 1 ? 'step' : 'steps');

export function buildBinarySteps(p: SearchParams): Step<BsStepData>[] {
  const values = p.values ?? [];
  const colours = p.colours ?? {};
  const target = p.target as number;
  const base = { values, colours, target };

  let low = 0;
  let high = values.length - 1;
  const steps: Step<BsStepData>[] = [
    {
      id: 'bs.setup',
      data: { ...base, phase: 'setup', low, high, nextLow: low, nextHigh: high },
      captionKey: 'bs.setup',
      captionVars: { target, low, high },
      holdMs: 1200,
    },
  ];

  let checks = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = values[mid] as number;
    checks++;
    const vars = { mid, value, target };

    if (value === target) {
      steps.push({
        id: `bs.check${checks}`,
        data: { ...base, phase: 'check', low, high, nextLow: low, nextHigh: high, mid, found: mid },
        captionKey: 'bs.hit',
        captionVars: vars,
        reply: {
          key: 'bs.found',
          vars: { target, index: mid, checks, checksWord: plural(checks) },
          tone: 'success',
        },
      });
      return steps;
    }

    const goRight = value < target;
    const nextLow = goRight ? mid + 1 : low;
    const nextHigh = goRight ? high : mid - 1;
    steps.push({
      id: `bs.check${checks}`,
      data: { ...base, phase: 'check', low, high, nextLow, nextHigh, mid },
      captionKey: goRight ? 'bs.right' : 'bs.left',
      captionVars: vars,
    });
    low = nextLow;
    high = nextHigh;
  }

  steps.push({
    id: 'bs.crossed',
    data: { ...base, phase: 'crossed', low, high, nextLow: low, nextHigh: high },
    captionKey: 'bs.crossed',
    captionVars: { low, high, target },
    reply: { key: 'bs.notFound', vars: { target }, tone: 'warn' },
  });
  return steps;
}
