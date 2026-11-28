/** Array scene logic (T23). Pure: no React. */
import { z } from 'zod';
import type { BoardState, Reply, Step, Validation } from '../../core/types';
import { arrayBuildTimes, type ArrayEdit } from '../shared/arrayLayout';

export const MAX_BOXES = 16;

export const arraySchema = z
  .object({
    values: z.array(z.number().int()).optional(),
    count: z.number().int().positive().optional(),
    op: z.enum(['change', 'add', 'colour', 'sort']).optional(),
    from: z.number().int().optional(),
    to: z.number().int().optional(),
    index: z.number().int().optional(),
    value: z.number().int().optional(),
    position: z.enum(['first', 'middle', 'last']).optional(),
    colour: z.string().optional(),
  })
  .passthrough();

export type ArrayParams = z.infer<typeof arraySchema> & {
  colours?: Record<number, string>;
  edit?: ArrayEdit;
};

export interface ArrayStepData {
  values: number[];
  colours: Record<number, string>;
  build: boolean;
  edit?: ArrayEdit;
}

/** Scenes that keep an array on the board, so edits and searches can use it. */
const ARRAY_SCENES = new Set(['array', 'binary_search', 'linear_search']);

export function boardValues(board: BoardState): number[] | null {
  const v = board.params.values;
  return board.scene && ARRAY_SCENES.has(board.scene) && Array.isArray(v) ? (v as number[]) : null;
}

export function boardColours(board: BoardState): Record<number, string> {
  return (board.params.colours as Record<number, string> | undefined) ?? {};
}

/** Index an edit points at: explicit index, a position word, or a value's first index. */
export function targetIndex(p: ArrayParams, values: number[]): number {
  if (p.index !== undefined) return p.index;
  if (p.position === 'first') return 0;
  if (p.position === 'last') return values.length - 1;
  if (p.position === 'middle') return Math.floor((values.length - 1) / 2);
  if (p.value !== undefined) return values.indexOf(p.value);
  return -1;
}

export function validateArray(p: ArrayParams, board: BoardState): Validation {
  if (!p.op) {
    if (!p.values?.length) {
      return p.count
        ? { ok: false, missing: ['values'], errorKey: 'askValuesCount', vars: { count: p.count } }
        : { ok: false, missing: ['values'], errorKey: 'askValues' };
    }
    if (p.values.length > MAX_BOXES) return { ok: false, errorKey: 'tooMany' };
    return { ok: true };
  }

  const values = boardValues(board);
  if (!values) return { ok: false, errorKey: 'noArray' };
  const last = values.length - 1;

  switch (p.op) {
    case 'change': {
      if (p.index !== undefined) {
        if (p.index < 0 || p.index > last) return { ok: false, errorKey: 'indexOut', vars: { index: p.index, last } };
      } else if (p.from === undefined || !values.includes(p.from)) {
        return { ok: false, errorKey: 'valueNotFound', vars: { value: p.from ?? '?' } };
      }
      return { ok: true };
    }
    case 'add':
      return values.length >= MAX_BOXES ? { ok: false, errorKey: 'tooMany' } : { ok: true };
    case 'colour': {
      if (p.index !== undefined && (p.index < 0 || p.index > last)) {
        return { ok: false, errorKey: 'indexOut', vars: { index: p.index, last } };
      }
      if (p.value !== undefined && !values.includes(p.value)) {
        return { ok: false, errorKey: 'valueNotFound', vars: { value: p.value } };
      }
      return targetIndex(p, values) < 0 ? { ok: false, errorKey: 'colourTarget' } : { ok: true };
    }
    case 'sort':
      return { ok: true };
  }
}

/** Apply an edit to the array on the board; a create just keeps its values. */
export function resolveArray(p: ArrayParams, board: BoardState): ArrayParams {
  if (!p.op) return { values: p.values ?? [] };

  const values = [...(boardValues(board) ?? [])];
  const colours = { ...boardColours(board) };

  switch (p.op) {
    case 'change': {
      const index = p.index ?? values.indexOf(p.from as number);
      const from = values[index] as number;
      values[index] = p.to as number;
      return { values, colours, op: 'change', from, to: p.to, index, edit: { kind: 'change', index } };
    }
    case 'add': {
      values.push(p.value as number);
      return { values, colours, op: 'add', value: p.value, edit: { kind: 'add', index: values.length - 1 } };
    }
    case 'colour': {
      const index = targetIndex(p, values);
      colours[index] = p.colour as string;
      return { values, colours, op: 'colour', colour: p.colour, index, edit: { kind: 'colour', index } };
    }
    case 'sort': {
      // Stable sort that remembers where each value came from, so numbers can glide.
      const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v || a.i - b.i);
      const moveFrom = order.map((o) => o.i);
      const sortedColours: Record<number, string> = {};
      moveFrom.forEach((from, to) => {
        if (colours[from]) sortedColours[to] = colours[from] as string;
      });
      return {
        values: order.map((o) => o.v),
        colours: sortedColours,
        op: 'sort',
        edit: { kind: 'sort', moveFrom },
      };
    }
  }
}

const isConsecutive = (v: number[]) => v.length > 2 && v.every((x, i) => i === 0 || x === (v[i - 1] as number) + 1);

export function arrayReply(p: ArrayParams): Reply {
  const values = p.values ?? [];
  const list = values.join(', ');
  switch (p.op) {
    case 'change':
      return { key: 'arr.changed', vars: { from: p.from ?? '', to: p.to ?? '' }, tone: 'success' };
    case 'add':
      return { key: 'arr.added', vars: { value: p.value ?? '' }, tone: 'success' };
    case 'colour':
      return { key: 'arr.coloured', vars: { index: p.index ?? '', colour: p.colour ?? '' }, tone: 'success' };
    case 'sort':
      return { key: 'arr.sorted', vars: { list }, tone: 'success' };
    default:
      return isConsecutive(values)
        ? {
            key: 'arr.range',
            vars: { n: values.length, first: values[0] as number, last: values.at(-1) as number },
            tone: 'success',
          }
        : { key: 'arr.list', vars: { n: values.length, list }, tone: 'success' };
  }
}

export function buildArraySteps(p: ArrayParams): Step<ArrayStepData>[] {
  const values = p.values ?? [];
  const build = !p.edit;
  const reply = arrayReply(p);
  return [
    {
      id: build ? 'array.build' : `array.${p.op}`,
      data: { values, colours: p.colours ?? {}, build, edit: p.edit },
      captionKey: reply.key,
      captionVars: reply.vars,
      holdMs: build ? Math.round(arrayBuildTimes(values.length).total * 1000) : 800,
      reply,
    },
  ];
}
