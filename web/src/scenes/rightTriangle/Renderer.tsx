import { t } from '../../core/messages';
import { motion } from 'framer-motion';
import { timing, type Timing } from '../shared/anim';
import { STAGE_H, STAGE_W } from '../shared/stage';
import type { RendererProps } from '../types';
import { hypotenuse, type TriangleStepData } from './steps';

interface Pt {
  x: number;
  y: number;
}

const add = (p: Pt, q: Pt): Pt => ({ x: p.x + q.x, y: p.y + q.y });
const scale = (p: Pt, k: number): Pt => ({ x: p.x * k, y: p.y * k });
const poly = (pts: Pt[]) => `M ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
const line = (p: Pt, q: Pt) => `M ${p.x} ${p.y} L ${q.x} ${q.y}`;

/**
 * Geometry in pixels. Right angle at C, base CA (length a) to the right,
 * upright CB (length b) going up. Squares: below the base, left of the
 * upright, and outward on the hypotenuse.
 */
function geometry(a: number, b: number) {
  const W = a + 2 * b;
  const H = 2 * a + b;
  const u = Math.min(1000 / W, 560 / H);
  const C: Pt = { x: (STAGE_W - W * u) / 2 + b * u, y: (STAGE_H - H * u) / 2 + (a + b) * u };
  const A = add(C, { x: a * u, y: 0 });
  const B = add(C, { x: 0, y: -b * u });
  const n: Pt = { x: b * u, y: -a * u }; // outward normal on the hypotenuse, length c
  return {
    u,
    C,
    A,
    B,
    sqA: { P: C, E1: { x: a * u, y: 0 }, E2: { x: 0, y: a * u }, k: a },
    sqB: { P: C, E1: { x: 0, y: -b * u }, E2: { x: -b * u, y: 0 }, k: b },
    sqC: { P: A, E1: { x: B.x - A.x, y: B.y - A.y }, E2: n },
  };
}

interface Square {
  P: Pt;
  E1: Pt;
  E2: Pt;
  k?: number;
}

const corners = (s: Square) => [s.P, add(s.P, s.E1), add(add(s.P, s.E1), s.E2), add(s.P, s.E2)];
const centre = (s: Square) => add(s.P, scale(add(s.E1, s.E2), 0.5));

/** Unit grid lines inside a square, so the area can be counted. */
function gridPaths(s: Square, k: number): string[] {
  const out: string[] = [];
  for (let i = 1; i < k; i++) {
    const f = i / k;
    const p1 = add(s.P, scale(s.E1, f));
    out.push(line(p1, add(p1, s.E2)));
    const p2 = add(s.P, scale(s.E2, f));
    out.push(line(p2, add(p2, s.E1)));
  }
  return out;
}

function SquareShape({
  sq,
  k,
  fill,
  label,
  tm,
  grow,
  delay = 0,
}: {
  sq: Square;
  k: number | null;
  fill: string;
  label: string;
  tm: Timing;
  grow?: { originX: number; originY: number; axis: 'x' | 'y' };
  delay?: number;
}) {
  const c = centre(sq);
  const from = grow ? (grow.axis === 'y' ? { scaleY: 0 } : { scaleX: 0 }) : { opacity: 0 };
  return (
    <motion.g
      style={grow ? { originX: grow.originX, originY: grow.originY } : undefined}
      initial={tm.animate ? from : false}
      animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
      transition={tm.t(delay, 0.6)}
    >
      <path d={poly(corners(sq))} strokeWidth={2.5} style={{ fill, stroke: 'var(--text)' }} />
      {k !== null &&
        gridPaths(sq, k).map((d, i) => (
          <path key={i} d={d} strokeWidth={1} style={{ stroke: 'var(--text)', opacity: 0.25 }} />
        ))}
      <text
        x={c.x}
        y={c.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={30}
        fontWeight={700}
        style={{ fill: 'var(--on-fill)' }}
      >
        {label}
      </text>
    </motion.g>
  );
}

export function RightTriangleRenderer({ step, animate, speed }: RendererProps<TriangleStepData>) {
  const { a, b, phase } = step.data;
  const tm = timing(animate, speed);
  const G = geometry(a, b);
  const { c2, c, whole } = hypotenuse(a, b);
  const cText = whole ? String(c) : c.toFixed(2);
  const onStep = (p: number) => tm.animate && phase === p;

  // Right-angle mark and side labels (inside the triangle, clear of the squares).
  const m = Math.min(22, G.u * 0.4);
  const mark = `M ${G.C.x + m} ${G.C.y} L ${G.C.x + m} ${G.C.y - m} L ${G.C.x} ${G.C.y - m}`;
  const hypMid = { x: (G.A.x + G.B.x) / 2, y: (G.A.y + G.B.y) / 2 };
  const toC = { x: G.C.x - hypMid.x, y: G.C.y - hypMid.y };
  const toCLen = Math.hypot(toC.x, toC.y) || 1;
  const cLabel = add(hypMid, scale(toC, 34 / toCLen));

  // The target is always the finished drawing; only the starting point and timing depend on
  // the step. (Dropping `animate` on later steps could leave an unfinished stroke at length 0.)
  const draw = (delay: number) => ({
    initial: onStep(1) ? { pathLength: 0 } : false,
    animate: { pathLength: 1 },
    transition: onStep(1) ? tm.t(delay, 0.5) : { duration: 0 },
  });
  const fadeIn = (delay: number) => ({
    initial: onStep(1) ? { opacity: 0 } : false,
    animate: { opacity: 1 },
    transition: onStep(1) ? tm.t(delay, 0.3) : { duration: 0 },
  });

  const hypCentre = centre(G.sqC);

  return (
    <g>
      {phase >= 2 && (
        <SquareShape
          sq={G.sqA}
          k={a}
          fill="var(--c-blue)"
          label={String(a * a)}
          tm={onStep(2) ? tm : timing(false, speed)}
          grow={{ originX: 0.5, originY: 0, axis: 'y' }}
        />
      )}
      {phase >= 3 && (
        <SquareShape
          sq={G.sqB}
          k={b}
          fill="var(--c-green)"
          label={String(b * b)}
          tm={onStep(3) ? tm : timing(false, speed)}
          grow={{ originX: 1, originY: 0.5, axis: 'x' }}
        />
      )}

      {phase >= 4 && (
        <g>
          {/* Faint copies of the two squares slide into the hypotenuse square */}
          {onStep(4) &&
            [
              { sq: G.sqA, fill: 'var(--c-blue)' },
              { sq: G.sqB, fill: 'var(--c-green)' },
            ].map(({ sq, fill }, i) => {
              const from = centre(sq);
              return (
                <motion.path
                  key={`ghost-${i}`}
                  d={poly(corners(sq))}
                  style={{ fill, stroke: 'var(--text)' }}
                  strokeWidth={1}
                  initial={{ x: 0, y: 0, opacity: 0.7, scale: 1 }}
                  animate={{ x: hypCentre.x - from.x, y: hypCentre.y - from.y, opacity: 0, scale: 0.7 }}
                  transition={tm.t(0.3, 0.8)}
                />
              );
            })}
          <motion.path
            d={poly(corners(G.sqC))}
            fill="none"
            strokeWidth={2.5}
            style={{ stroke: 'var(--text)' }}
            initial={onStep(4) ? { pathLength: 0 } : false}
            animate={{ pathLength: 1 }}
            transition={tm.t(0, 0.5)}
          />
          <SquareShape
            sq={G.sqC}
            k={whole ? c : null}
            fill="var(--c-purple)"
            label={String(c2)}
            tm={onStep(4) ? tm : timing(false, speed)}
            delay={1.0}
          />
        </g>
      )}

      {/* The triangle: base, upright, then the hypotenuse closes it */}
      <motion.path d={line(G.C, G.A)} strokeWidth={4} strokeLinecap="round" style={{ stroke: 'var(--text)' }} {...draw(0)} />
      <motion.path d={line(G.C, G.B)} strokeWidth={4} strokeLinecap="round" style={{ stroke: 'var(--text)' }} {...draw(0.5)} />
      <motion.path d={line(G.A, G.B)} strokeWidth={4} strokeLinecap="round" style={{ stroke: 'var(--accent)' }} {...draw(1.0)} />
      <motion.path d={mark} fill="none" strokeWidth={2} style={{ stroke: 'var(--text)' }} {...fadeIn(1.5)} />

      <motion.g {...fadeIn(1.6)}>
        <text x={(G.C.x + G.A.x) / 2} y={G.C.y - 22} textAnchor="middle" dominantBaseline="central" fontSize={28} fontWeight={650} style={{ fill: 'var(--text)' }}>
          {a}
        </text>
        <text x={G.C.x + 24} y={(G.C.y + G.B.y) / 2} textAnchor="start" dominantBaseline="central" fontSize={28} fontWeight={650} style={{ fill: 'var(--text)' }}>
          {b}
        </text>
        <text x={cLabel.x} y={cLabel.y} textAnchor="middle" dominantBaseline="central" fontSize={26} fontWeight={650} style={{ fill: 'var(--accent)' }}>
          {phase >= 4 ? t('label.c', { c: cText }) : t('label.cUnknown')}
        </text>
      </motion.g>
    </g>
  );
}
