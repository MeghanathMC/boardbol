/** Array scene logic (T23). Pure: no React. */
import { z } from 'zod';
import type { BoardState, Reply, Step, Validation } from '../../core/types';
import { arrayBuildTimes, type ArrayEdit } from '../shared/arrayLayout';

export const MAX_BOXES = 16;

/** A box holds a number, or nothing yet ("make an array of 10 elements"). */
export type Cell = number | null;

export const arraySchema = z
  .object({
    values: z.array(z.number().int().nullable()).optional(),
    count: z.number().int().positive().optional(),
    op: z.enum(['change', 'add', 'colour', 'sort', 'fill', 'remove']).optional(),
    from: z.number().int().optional(),
    to: z.number().int().optional(),
    index: z.number().int().optional(),
    value: z.number().int().optional(),
    position: z.enum(['first', 'middle', 'last']).optional(),
    colour: z.string().optional(),
    /** Made-up numbers of one kind: "put three even numbers". */
    kind: z.enum(['even', 'odd', 'prime']).optional(),
  })
  .passthrough();

export interface ArrayParams {
  values?: Cell[];
  count?: number;
  op?: 'change' | 'add' | 'colour' | 'sort' | 'fill' | 'remove';
  from?: number;
  to?: number;
  index?: number;
  value?: number;
  position?: 'first' | 'middle' | 'last';
  colour?: string;
  kind?: 'even' | 'odd' | 'prime';
  colours?: Record<number, string>;
  edit?: ArrayEdit;
}

export interface ArrayStepData {
  values: Cell[];
  colours: Record<number, string>;
  build: boolean;
  edit?: ArrayEdit;
}

/** Scenes that keep an array on the board, so edits and searches can use it. */
const ARRAY_SCENES = new Set(['array', 'binary_search', 'linear_search', 'sort']);

export function boardValues(board: BoardState): Cell[] | null {
  const v = board.params.values;
  return board.scene && ARRAY_SCENES.has(board.scene) && Array.isArray(v) ? (v as Cell[]) : null;
}

export function boardColours(board: BoardState): Record<number, string> {
  return (board.params.colours as Record<number, string> | undefined) ?? {};
}

export const hasEmpty = (values: Cell[]) => values.some((v) => v === null);

/**
 * Some sorted, distinct, friendly numbers for "add some numbers": small steps
 * so a binary search over them is easy to follow.
 */
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

/** Made-up numbers, rising (so a search can follow), optionally all even, odd or prime. */
export function generateValues(n: number, rng: () => number = Math.random, kind?: 'even' | 'odd' | 'prime'): number[] {
  const out: number[] = [];
  if (kind === 'prime') {
    // Skip a few primes at random, never running out for up to 16 boxes.
    let i = Math.floor(rng() * 2);
    while (out.length < n) {
      out.push(PRIMES[i] as number);
      i += rng() < 0.3 && PRIMES.length - i > 2 * (n - out.length) ? 2 : 1;
    }
    return out;
  }
  if (kind) {
    let v = (kind === 'even' ? 2 : 1) + 2 * Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      out.push(v);
      v += 2 * (1 + Math.floor(rng() * 2));
    }
    return out;
  }
  let v = 1 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    out.push(v);
    v += 1 + Math.floor(rng() * 4);
  }
  return out;
}

/** Index an edit points at: explicit index, a position word, or a value's first index. */
export function targetIndex(p: ArrayParams, values: Cell[]): number {
  if (p.index !== undefined) return p.index;
  if (p.position === 'first') return 0;
  if (p.position === 'last') return values.length - 1;
  if (p.position === 'middle') return Math.floor((values.length - 1) / 2);
  if (p.value !== undefined) return values.indexOf(p.value);
  return -1;
}

export function validateArray(p: ArrayParams, board: BoardState): Validation {
  if (!p.op) {
    const n = p.values?.length || p.count;
    // No size and no numbers: nothing to draw yet.
    if (!n) return { ok: false, missing: ['values'], errorKey: 'askValues' };
    if (n > MAX_BOXES) return { ok: false, errorKey: 'tooMany' };
    return { ok: true };
  }

  const values = boardValues(board);
  if (!values) return { ok: false, errorKey: 'noArray' };
  const last = values.length - 1;
  const indexOut = (index: number): Validation | null =>
    index < 0 || index > last ? { ok: false, errorKey: 'indexOut', vars: { index, last } } : null;

  switch (p.op) {
    case 'change': {
      if (p.index !== undefined) return indexOut(p.index) ?? { ok: true };
      if (p.from === undefined || !values.includes(p.from)) {
        return { ok: false, errorKey: 'valueNotFound', vars: { value: p.from ?? '?' } };
      }
      return { ok: true };
    }
    case 'add':
      return values.length >= MAX_BOXES ? { ok: false, errorKey: 'tooMany' } : { ok: true };
    case 'colour':
    case 'remove': {
      if (p.index !== undefined) {
        const out = indexOut(p.index);
        if (out) return out;
      }
      if (p.value !== undefined && !values.includes(p.value)) {
        return { ok: false, errorKey: 'valueNotFound', vars: { value: p.value } };
      }
      if (targetIndex(p, values) < 0) return { ok: false, errorKey: 'colourTarget' };
      if (p.op === 'remove' && values.length <= 1) return { ok: false, errorKey: 'lastBox' };
      return { ok: true };
    }
    case 'fill':
      if (p.values && p.values.length > MAX_BOXES) return { ok: false, errorKey: 'tooMany' };
      return { ok: true };
    case 'sort':
      return hasEmpty(values) ? { ok: false, errorKey: 'arrayEmpty' } : { ok: true };
  }
}

/** Apply an edit to the array on the board; a create keeps its values or makes empty boxes. */
export function resolveArray(
  p: ArrayParams,
  board: BoardState,
  rng: () => number = Math.random,
): ArrayParams {
  if (!p.op) {
    const values: Cell[] = p.values?.length
      ? p.values
      : p.kind
        ? generateValues(p.count ?? 5, rng, p.kind)
        : Array.from({ length: p.count ?? 0 }, () => null);
    return { values };
  }

  const values = [...(boardValues(board) ?? [])];
  const colours = { ...boardColours(board) };

  switch (p.op) {
    case 'change': {
      const index = p.index ?? values.indexOf(p.from as number);
      const from = values[index] ?? null;
      values[index] = p.to as number;
      return { values, colours, op: 'change', from: from ?? undefined, to: p.to, index, edit: { kind: 'change', index } };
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
    case 'remove': {
      const index = targetIndex(p, values);
      const removed = values[index];
      values.splice(index, 1);
      // Colours after the removed box shift left with their boxes.
      const shifted: Record<number, string> = {};
      for (const [k, c] of Object.entries(colours)) {
        const i = Number(k);
        if (i < index) shifted[i] = c;
        else if (i > index) shifted[i - 1] = c;
      }
      return { values, colours: shifted, op: 'remove', value: removed ?? undefined, index, edit: { kind: 'remove', index } };
    }
    case 'fill': {
      // Given numbers fill the empty boxes in order (or replace everything if
      // they match the size); no numbers: make some up.
      const empty = values.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
      let filled: Cell[];
      let indexes: number[];
      if (p.values?.length && (p.values.length === values.length || empty.length === 0)) {
        filled = [...p.values];
        indexes = filled.map((_, i) => i);
      } else {
        const targets = empty.length ? empty : values.map((_, i) => i);
        const supply = p.values?.length ? p.values : generateValues(targets.length, rng, p.kind);
        filled = [...values];
        indexes = [];
        targets.forEach((i, k) => {
          if (k < supply.length) {
            filled[i] = supply[k] as number;
            indexes.push(i);
          }
        });
      }
      return { values: filled, colours, op: 'fill', edit: { kind: 'fill', indexes } };
    }
    case 'sort': {
      // Stable sort that remembers where each value came from, so numbers can glide.
      const order = values.map((v, i) => ({ v: v as number, i })).sort((a, b) => a.v - b.v || a.i - b.i);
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

const isConsecutive = (v: Cell[]) =>
  v.length > 2 && v.every((x, i) => x !== null && (i === 0 || x === (v[i - 1] as number) + 1));

export function arrayReply(p: ArrayParams): Reply {
  const values = p.values ?? [];
  const list = values.map((v) => (v === null ? '_' : v)).join(', ');
  switch (p.op) {
    case 'change':
      return { key: 'arr.changed', vars: { from: p.from ?? '_', to: p.to ?? '' }, tone: 'success' };
    case 'add':
      return { key: 'arr.added', vars: { value: p.value ?? '' }, tone: 'success' };
    case 'colour':
      return { key: 'arr.coloured', vars: { index: p.index ?? '', colour: p.colour ?? '' }, tone: 'success' };
    case 'remove':
      return { key: 'arr.removed', vars: { value: p.value ?? '_' }, tone: 'success' };
    case 'fill':
      return { key: 'arr.filled', vars: { list }, tone: 'success' };
    case 'sort':
      return { key: 'arr.sorted', vars: { list }, tone: 'success' };
    default:
      if (values.length > 0 && values.every((v) => v === null)) {
        return { key: 'arr.empty', vars: { n: values.length }, tone: 'success' };
      }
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
  const fillCount = p.edit?.kind === 'fill' ? p.edit.indexes.length : 0;
  return [
    {
      id: build ? 'array.build' : `array.${p.op}`,
      data: { values, colours: p.colours ?? {}, build, edit: p.edit },
      captionKey: reply.key,
      captionVars: reply.vars,
      holdMs: build
        ? Math.round(arrayBuildTimes(values.length).total * 1000)
        : 800 + fillCount * 250,
      reply,
    },
  ];
}
