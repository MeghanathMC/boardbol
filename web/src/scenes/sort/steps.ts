/** Sort scene: plays bubble or merge sort on the array on the board. Pure. */
import { z } from 'zod';
import type { ArrayFrame } from '../../core/trace/array';
import type { BoardState, Step, Validation } from '../../core/types';
import { boardValues, hasEmpty } from '../array/steps';
import { SORTERS, type SortAlgorithm } from './algorithms';

/** Bubble sort's steps grow with n²; keep a live class able to follow. */
export const MAX_SORT: Record<SortAlgorithm, number> = { bubble: 10, merge: 12 };

export const sortSchema = z
  .object({
    algorithm: z.enum(['bubble', 'merge']).optional(),
    values: z.array(z.number().int()).optional(),
  })
  .passthrough();

export interface SortParams {
  algorithm?: SortAlgorithm;
  /** Numbers given in the sentence ("bubble sort 5 3 8 1"); else the board's array. */
  values?: number[];
  /** The array before sorting (what the animation starts from). */
  start?: number[];
}

export interface SortStepData {
  frame: ArrayFrame;
}

function sourceValues(p: SortParams, board: BoardState): (number | null)[] | null {
  if (p.values?.length) return p.values;
  return boardValues(board);
}

export function validateSort(p: SortParams, board: BoardState): Validation {
  const algorithm = p.algorithm ?? 'bubble';
  const values = sourceValues(p, board);
  if (!values) return { ok: false, errorKey: 'noArray' };
  if (hasEmpty(values)) return { ok: false, errorKey: 'arrayEmpty' };
  if (values.length > MAX_SORT[algorithm]) {
    return { ok: false, errorKey: 'sortTooMany', vars: { max: MAX_SORT[algorithm] } };
  }
  return { ok: true };
}

/** The board keeps the sorted result, so a binary search can follow. */
export function resolveSort(p: SortParams, board: BoardState): SortParams & { values: number[] } {
  const start = (sourceValues(p, board) ?? []) as number[];
  return { algorithm: p.algorithm ?? 'bubble', start, values: [...start].sort((a, b) => a - b) };
}

export function buildSortSteps(p: SortParams): Step<SortStepData>[] {
  const algorithm = p.algorithm ?? 'bubble';
  const frames = SORTERS[algorithm](p.start ?? p.values ?? []);
  return frames.map((frame, k) => ({
    id: `sort.${algorithm}.${k}`,
    data: { frame },
    captionKey: frame.caption.key,
    captionVars: frame.caption.vars,
    holdMs: frame.holdMs,
    level: frame.level,
    reply: frame.reply,
  }));
}
