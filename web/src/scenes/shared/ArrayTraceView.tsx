import { motion } from 'framer-motion';
import { t } from '../../core/messages';
import type { ArrayFrame, MarkKind, RangeKind } from '../../core/trace/array';
import type { Timing } from './anim';
import { arrayLayout, CELL } from './arrayLayout';
import { Pointer } from './Pointer';

/** Cell fills per mark. Status colours keep dark text in both themes. */
const FILL: Record<MarkKind, string> = {
  active: 'var(--active)',
  compare: 'var(--c-blue)',
  found: 'var(--found)',
  discard: 'var(--discard)',
  sorted: 'var(--c-green)',
  pivot: 'var(--c-purple)',
  min: 'var(--c-orange)',
};

const TEXT: Record<MarkKind, string> = {
  active: 'var(--on-status)',
  compare: 'var(--on-fill)',
  found: 'var(--on-status)',
  discard: 'var(--muted)',
  sorted: 'var(--on-fill)',
  pivot: 'var(--on-fill)',
  min: 'var(--on-fill)',
};

const BAND: Record<RangeKind, string> = {
  active: 'var(--accent)',
  left: 'var(--c-blue)',
  right: 'var(--c-orange)',
};

const AUX_GAP = 150;
const AUX_H = 52;

interface ArrayTraceViewProps {
  frame: ArrayFrame;
  tm: Timing;
}

/**
 * Draws one frame of an array algorithm. Numbers are keyed by identity, so a
 * swap glides them past each other and a write drops a new number in.
 */
export function ArrayTraceView({ frame, tm }: ArrayTraceViewProps) {
  const n = frame.cells.length;
  const L = arrayLayout(n);
  const markAt = new Map(frame.marks.map((m) => [m.index, m.kind]));
  const swapped = new Set(frame.swap ?? []);

  // Pointers sharing a cell and a side share one arrow: "i · j".
  const groups = new Map<string, { index: number; side: 'top' | 'bottom'; names: string[] }>();
  for (const p of frame.pointers) {
    const key = `${p.side}:${p.index}`;
    const g = groups.get(key) ?? { index: p.index, side: p.side, names: [] };
    g.names.push(p.name);
    groups.set(key, g);
  }

  return (
    <g>
      {/* Counters, top right */}
      <text
        x={L.x0 + L.width}
        y={L.y0 - 150}
        textAnchor="end"
        dominantBaseline="central"
        fontSize={24}
        style={{ fill: 'var(--muted)' }}
      >
        {t(frame.countersKey, { ...frame.counters })}
      </text>

      {/* Cell fills */}
      {frame.cells.map((_, i) => {
        const kind = markAt.get(i);
        return (
          <rect
            key={`bg-${i}`}
            x={L.x0 + i * CELL}
            y={L.y0}
            width={CELL}
            height={CELL}
            style={{ fill: kind ? FILL[kind] : 'transparent', transition: tm.css(0, 0.25) }}
          />
        );
      })}

      {/* Outline and dividers */}
      <rect x={L.x0} y={L.y0} width={L.width} height={CELL} rx={4} fill="none" strokeWidth={2.5} style={{ stroke: 'var(--text)' }} />
      {frame.cells.slice(1).map((_, k) => (
        <line
          key={`div-${k}`}
          x1={L.x0 + (k + 1) * CELL}
          x2={L.x0 + (k + 1) * CELL}
          y1={L.y0}
          y2={L.y0 + CELL}
          strokeWidth={2}
          style={{ stroke: 'var(--text)' }}
        />
      ))}

      {/* Numbers, keyed by identity so they travel */}
      {frame.cells.map((c, i) => {
        const kind = markAt.get(i);
        const arc = swapped.has(i) ? (i === frame.swap?.[0] ? -54 : 54) : 0;
        return (
          <motion.g
            key={c.id}
            initial={tm.animate ? { x: L.cx(i), y: -22, opacity: 0 } : false}
            animate={{ x: L.cx(i), y: arc ? [0, arc, 0] : 0, opacity: 1 }}
            transition={tm.t(0, 0.5)}
          >
            <text
              x={0}
              y={L.y0 + CELL / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={c.value >= 1000 ? 22 : 30}
              fontWeight={650}
              style={{ fill: kind ? TEXT[kind] : 'var(--text)', transition: tm.css(0, 0.25, 'fill') }}
            >
              {c.value}
            </text>
          </motion.g>
        );
      })}

      {/* Range bands under the cells: the subarray and its two halves */}
      {frame.ranges.map((r) => {
        const y = L.y0 + CELL + (r.kind === 'active' ? 8 : 18);
        return (
          <motion.rect
            key={`band-${r.kind}`}
            y={y}
            height={6}
            rx={3}
            initial={false}
            animate={{ x: L.x0 + r.from * CELL + 4, width: (r.to - r.from + 1) * CELL - 8 }}
            transition={tm.t(0, 0.3)}
            style={{ fill: BAND[r.kind] }}
          />
        );
      })}

      {/* Indexes */}
      {frame.cells.map((_, i) => (
        <text
          key={`i-${i}`}
          x={L.cx(i)}
          y={L.y0 + CELL + 44}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={22}
          style={{ fill: 'var(--muted)' }}
        >
          {i}
        </text>
      ))}

      {/* Pointers */}
      {[...groups.values()].map((g) => (
        <Pointer
          key={`p-${g.names[0]}`}
          x={L.cx(g.index)}
          tipY={g.side === 'top' ? L.y0 - 12 : L.y0 + CELL + 66}
          direction={g.side === 'top' ? 'down' : 'up'}
          label={g.names.join(' · ')}
          transition={tm.t(0, 0.3)}
        />
      ))}

      {/* Helper rows (merge sort's temp array) */}
      {frame.aux.map((row, r) => {
        const y = L.y0 + CELL + AUX_GAP + r * (AUX_H + 40);
        const x = L.x0 + row.offset * CELL;
        return (
          <g key={`aux-${r}`}>
            <text
              x={x - 16}
              y={y + AUX_H / 2}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={24}
              style={{ fill: 'var(--muted)' }}
            >
              {t(row.labelKey)}
            </text>
            {row.cells.map((v, k) => (
              <g key={`aux-${r}-${k}`}>
                <rect
                  x={x + k * CELL}
                  y={y}
                  width={CELL}
                  height={AUX_H}
                  strokeWidth={2}
                  style={{
                    stroke: 'var(--muted)',
                    fill: row.active === k ? 'var(--c-yellow)' : 'transparent',
                    transition: tm.css(0, 0.25),
                  }}
                />
                {v !== null && (
                  <motion.text
                    key={`aux-v-${r}-${k}-${v}`}
                    x={x + k * CELL + CELL / 2}
                    y={y + AUX_H / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={26}
                    fontWeight={650}
                    initial={tm.animate && row.active === k ? { opacity: 0, y: -40 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={tm.t(0, 0.35)}
                    style={{ fill: row.active === k ? 'var(--on-fill)' : 'var(--text)' }}
                  >
                    {v}
                  </motion.text>
                )}
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
}
