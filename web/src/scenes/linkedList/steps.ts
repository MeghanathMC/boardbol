/** Linked list scene logic (T26). Pure: no React. */
import { z } from 'zod';
import type { BoardState, Step, Validation } from '../../core/types';

export const MAX_NODES = 8;

export const linkedListSchema = z
  .object({
    values: z.array(z.number().int()).optional(),
    insert: z.number().int().optional(),
    after: z.number().int().optional(),
  })
  .passthrough();

export interface LlParams {
  values?: number[];
  insert?: number;
  after?: number;
  /** The list before an insert. */
  prev?: number[];
  afterIndex?: number;
}

export type LlPhase = 'draw' | 'newNode' | 'connect' | 'repoint';

export interface LlStepData {
  phase: LlPhase;
  /** draw: the list. Insert phases: the list before the insert. */
  values: number[];
  build: boolean;
  insert?: number;
  afterIndex?: number;
}

/** Per-node build time for the draw, in seconds at 1x. */
export const NODE_BUILD_S = 0.6;

const boardList = (board: BoardState): number[] | null =>
  board.scene === 'linked_list' && Array.isArray(board.params.values)
    ? (board.params.values as number[])
    : null;

export function validateLinkedList(p: LlParams, board: BoardState): Validation {
  if (p.insert === undefined) {
    if (!p.values?.length) return { ok: false, missing: ['values'], errorKey: 'askList' };
    if (p.values.length > MAX_NODES) return { ok: false, errorKey: 'listTooLong' };
    return { ok: true };
  }
  const list = boardList(board);
  if (!list) return { ok: false, errorKey: 'noList' };
  if (p.after === undefined || !list.includes(p.after)) {
    return { ok: false, errorKey: 'afterMissing', vars: { after: p.after ?? '?' } };
  }
  if (list.length >= MAX_NODES) return { ok: false, errorKey: 'listTooLong' };
  return { ok: true };
}

export function resolveLinkedList(p: LlParams, board: BoardState): LlParams {
  if (p.insert === undefined) return { values: p.values ?? [] };
  const prev = boardList(board) ?? [];
  const afterIndex = prev.indexOf(p.after as number);
  const values = [...prev.slice(0, afterIndex + 1), p.insert, ...prev.slice(afterIndex + 1)];
  return { values, prev, insert: p.insert, after: p.after, afterIndex };
}

export function buildLinkedListSteps(p: LlParams): Step<LlStepData>[] {
  if (p.insert === undefined || p.prev === undefined || p.afterIndex === undefined) {
    const values = p.values ?? [];
    return [
      {
        id: 'll.draw',
        data: { phase: 'draw', values, build: true },
        captionKey: 'll.drawn',
        captionVars: { list: values.join(' → ') },
        holdMs: Math.round((values.length * NODE_BUILD_S + 0.6) * 1000),
        reply: { key: 'll.drawn', vars: { list: values.join(' → ') }, tone: 'success' },
      },
    ];
  }

  // Insert in the order the algorithm does it: connect the new node first,
  // then re-point. Re-pointing first would lose the rest of the list.
  const { prev, insert, afterIndex } = p;
  const after = prev[afterIndex] as number;
  const next = prev[afterIndex + 1];
  const base = { values: prev, build: false, insert, afterIndex };
  return [
    {
      id: 'll.newNode',
      data: { ...base, phase: 'newNode' },
      captionKey: 'll.newNode',
      captionVars: { value: insert },
      holdMs: 1400,
    },
    {
      id: 'll.connect',
      data: { ...base, phase: 'connect' },
      captionKey: 'll.connect',
      captionVars: { after, next: next ?? 'null' },
      holdMs: 1400,
    },
    {
      id: 'll.repoint',
      data: { ...base, phase: 'repoint' },
      captionKey: 'll.repoint',
      captionVars: { after },
      holdMs: 1900,
      reply: { key: 'll.inserted', vars: { value: insert, after }, tone: 'success' },
    },
  ];
}
