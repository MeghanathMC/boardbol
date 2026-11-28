import { STAGE_W } from './stage';

/** A one-off array change to animate instead of the full build. */
export type ArrayEdit =
  | { kind: 'change'; index: number }
  | { kind: 'add'; index: number }
  | { kind: 'colour'; index: number }
  | { kind: 'sort'; moveFrom: number[] }
  | { kind: 'fill'; indexes: number[] }
  | { kind: 'remove'; index: number };

export const CELL = 64;
export const ARRAY_Y = 260;

/** Where an n-cell array sits on the stage: centred horizontally. */
export function arrayLayout(n: number) {
  const width = n * CELL;
  const x0 = (STAGE_W - width) / 2;
  return {
    n,
    x0,
    y0: ARRAY_Y,
    width,
    height: CELL,
    /** Centre x of cell i (also valid for i = -1 or i = n, just outside). */
    cx: (i: number) => x0 + i * CELL + CELL / 2,
  };
}

/**
 * Build timings for an n-element array, in seconds at 1x (see
 * docs/scene-choreography.md): outline, dividers, values one by one, indexes.
 */
export function arrayBuildTimes(n: number) {
  const outline = { start: 0, dur: 0.6 };
  const dividerGap = 0.06;
  const dividers = { start: 0.6, dur: 0.15, gap: dividerGap };
  const dividersEnd = dividers.start + dividerGap * Math.max(0, n - 2) + dividers.dur;
  const valueGap = Math.min(0.3, 3 / Math.max(1, n));
  const values = { start: dividersEnd + 0.1, dur: 0.3, gap: valueGap };
  const valuesEnd = values.start + valueGap * (n - 1) + values.dur;
  const indexes = { start: valuesEnd + 0.1, dur: 0.25, gap: 0.12 };
  const total = indexes.start + indexes.gap * (n - 1) + indexes.dur;
  return { outline, dividers, values, indexes, total };
}

export const isSortedAsc = (v: (number | null)[]) =>
  v.every((x, i) => x !== null && (i === 0 || (v[i - 1] as number) <= x));
