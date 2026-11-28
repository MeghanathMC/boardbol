import { motion } from 'framer-motion';
import type { Timing } from './anim';
import { arrayBuildTimes, arrayLayout, CELL, type ArrayEdit } from './arrayLayout';

export type CellState = 'normal' | 'active' | 'discard' | 'found' | 'checked' | 'current';

export type { ArrayEdit };

export interface ArrayViewProps {
  /** null = an empty box, still waiting for its number. */
  values: (number | null)[];
  colours?: Record<number, string>;
  /** Play the 4-phase build: outline, dividers, values, indexes. */
  build: boolean;
  edit?: ArrayEdit;
  states?: CellState[];
  /** Seconds (at 1x) before cell colour changes start: one for all cells, or one per cell. */
  stateDelay?: number | number[];
  tm: Timing;
}

const FILL: Record<CellState, string> = {
  normal: 'transparent',
  active: 'var(--active)',
  discard: 'var(--discard)',
  found: 'var(--found)',
  checked: 'transparent',
  current: 'transparent',
};

/** The outline as a path (top-left, clockwise) so it can be traced like a pen stroke. */
const boxPath = (x: number, y: number, w: number) => `M ${x} ${y} H ${x + w} V ${y + CELL} H ${x} Z`;

const textFill = (state: CellState, coloured: boolean) => {
  if (state === 'active' || state === 'found') return 'var(--on-status)';
  if (state === 'discard') return 'var(--muted)';
  return coloured ? 'var(--on-fill)' : 'var(--text)';
};

/**
 * An array drawn the way a teacher draws it: one long box, split into cells,
 * numbers written in one at a time, indexes underneath.
 */
export function ArrayView({ values, colours = {}, build, edit, states, stateDelay = 0, tm }: ArrayViewProps) {
  const n = values.length;
  const L = arrayLayout(n);
  const B = arrayBuildTimes(n);
  const playBuild = tm.animate && build;
  const animEdit = tm.animate ? edit : undefined;

  // "Add at the end" grows the box by one cell; the array re-centres smoothly.
  const added = animEdit?.kind === 'add';
  const prevLayout = added ? arrayLayout(n - 1) : L;
  const shift = prevLayout.x0 - L.x0;

  const stateOf = (i: number): CellState => states?.[i] ?? 'normal';
  const delayOf = (i: number): number =>
    Array.isArray(stateDelay) ? (stateDelay[i] ?? 0) : stateDelay;

  return (
    <motion.g
      initial={added ? { x: shift } : false}
      animate={{ x: 0 }}
      transition={tm.t(0, 0.3)}
    >
      {/* Cell backgrounds: search states and named colours */}
      {values.map((_, i) => {
        const st = stateOf(i);
        const named = colours[i];
        const fill = st === 'normal' && named ? `var(--c-${named})` : FILL[st];
        const flash = animEdit && 'index' in animEdit && animEdit.index === i;
        return (
          <rect
            key={`bg-${i}`}
            className={flash ? 'cell-flash' : undefined}
            x={L.x0 + i * CELL}
            y={L.y0}
            width={CELL}
            height={CELL}
            style={{ fill, transition: tm.css(delayOf(i)) }}
          />
        );
      })}

      {/* 1. Outline: one long box, traced like a pen stroke */}
      <motion.path
        fill="none"
        stroke="var(--text)"
        strokeWidth={2.5}
        strokeLinejoin="round"
        initial={
          playBuild
            ? { pathLength: 0, d: boxPath(L.x0, L.y0, L.width) }
            : added
              ? { d: boxPath(L.x0 + shift, L.y0, prevLayout.width) }
              : false
        }
        animate={{ pathLength: 1, d: boxPath(L.x0, L.y0, L.width) }}
        transition={playBuild ? tm.t(B.outline.start, B.outline.dur, { ease: 'easeOut' }) : tm.t(0, 0.3)}
      />

      {/* 2. Dividers, left to right */}
      {values.slice(1).map((_, k) => {
        const i = k + 1;
        const x = L.x0 + i * CELL;
        const isNew = added && i === n - 1;
        const draw = playBuild || isNew;
        return (
          <motion.path
            key={`div-${i}`}
            d={`M ${x} ${L.y0} V ${L.y0 + CELL}`}
            fill="none"
            stroke="var(--text)"
            strokeWidth={2}
            initial={draw ? { pathLength: 0 } : false}
            animate={{ pathLength: 1 }}
            transition={
              playBuild ? tm.t(B.dividers.start + B.dividers.gap * k, B.dividers.dur) : tm.t(0.3, 0.15)
            }
          />
        );
      })}

      {/* Search outlines: checked cells keep a faint ring, the current one a strong ring */}
      {values.map((_, i) => {
        const st = stateOf(i);
        if (st !== 'checked' && st !== 'current') return null;
        return (
          <rect
            key={`ring-${i}`}
            x={L.x0 + i * CELL + 4}
            y={L.y0 + 4}
            width={CELL - 8}
            height={CELL - 8}
            rx={4}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={st === 'current' ? 3 : 1.5}
            style={{ opacity: st === 'current' ? 1 : 0.45, transition: tm.css(delayOf(i)) }}
          />
        );
      })}

      {/* 3. Values, one cell at a time (empty boxes have none yet) */}
      {values.map((v, i) => {
        if (v === null) return null;
        const st = stateOf(i);
        const changed = animEdit && 'index' in animEdit && animEdit.kind !== 'colour' && animEdit.index === i;
        const fillOrder = animEdit?.kind === 'fill' ? animEdit.indexes.indexOf(i) : -1;
        const from = animEdit?.kind === 'sort' ? animEdit.moveFrom[i] : undefined;
        const dx = from !== undefined ? (from - i) * CELL : 0;
        const initial = playBuild
          ? { opacity: 0, y: -10, x: 0 }
          : changed || fillOrder >= 0
            ? { opacity: 0, y: -16, x: 0 }
            : dx
              ? { opacity: 1, y: 0, x: dx }
              : false;
        const transition = playBuild
          ? tm.t(B.values.start + B.values.gap * i, B.values.dur)
          : fillOrder >= 0
            ? tm.t(0.1 + fillOrder * 0.25, 0.3)
            : changed
              ? tm.t(0.15, 0.3)
              : tm.t(0, 0.6);
        return (
          <motion.text
            key={`v-${i}-${v}`}
            x={L.cx(i)}
            y={L.y0 + CELL / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={v >= 1000 ? 22 : 30}
            fontWeight={650}
            initial={initial}
            animate={{ opacity: 1, y: 0, x: 0 }}
            transition={transition}
            style={{ fill: textFill(st, !!colours[i]), transition: tm.css(delayOf(i), 0.3, 'fill') }}
          >
            {v}
          </motion.text>
        );
      })}

      {/* 4. Indexes, 0 to n−1, under the cells */}
      {values.map((_, i) => {
        const isNew = added && i === n - 1;
        return (
          <motion.text
            key={`i-${i}`}
            x={L.cx(i)}
            y={L.y0 + CELL + 28}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={22}
            style={{ fill: 'var(--muted)' }}
            initial={playBuild || isNew ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={playBuild ? tm.t(B.indexes.start + B.indexes.gap * i, B.indexes.dur) : tm.t(0.4, 0.25)}
          >
            {i}
          </motion.text>
        );
      })}
    </motion.g>
  );
}
