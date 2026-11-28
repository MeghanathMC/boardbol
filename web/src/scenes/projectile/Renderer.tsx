import { motion } from 'framer-motion';
import { t } from '../../core/messages';
import { timing } from '../shared/anim';
import type { RendererProps } from '../types';
import { positionAt, type Motion, type ProjectileStepData } from './steps';

const OX = 150;
const OY = 540;
const PLOT_W = 940;
const PLOT_H = 400;
const ARROW = 210;

/** A "nice" tick spacing for an axis up to `max` metres. */
function tickStep(max: number): number {
  const raw = max / 5;
  for (const s of [0.5, 1, 2, 5, 10, 20, 25, 50, 100]) if (s >= raw) return s;
  return 100;
}

function geometry(m: Motion) {
  // One scale for both axes, so the parabola has its true shape.
  const k = Math.min(PLOT_W / Math.max(m.R, 0.1), PLOT_H / Math.max(m.H, 0.1));
  const X = (x: number) => OX + x * k;
  const Y = (y: number) => OY - y * k;
  const N = 48;
  const pts = Array.from({ length: N + 1 }, (_, i) => positionAt(m, (m.T * i) / N));
  const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${X(p.x).toFixed(1)} ${Y(Math.max(0, p.y)).toFixed(1)}`).join(' ');
  return { k, X, Y, pts, d };
}

function Arrow({ x1, y1, x2, y2, colour, dashed }: { x1: number; y1: number; x2: number; y2: number; colour: string; dashed?: boolean }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 14;
  const p1 = `${x2 - h * Math.cos(a - 0.45)},${y2 - h * Math.sin(a - 0.45)}`;
  const p2 = `${x2 - h * Math.cos(a + 0.45)},${y2 - h * Math.sin(a + 0.45)}`;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={4} strokeDasharray={dashed ? '8 6' : undefined} style={{ stroke: colour }} />
      <polygon points={`${x2},${y2} ${p1} ${p2}`} style={{ fill: colour }} />
    </g>
  );
}

const label = { fontSize: 24, fontWeight: 600 } as const;

export function ProjectileRenderer({ step, animate, speed }: RendererProps<ProjectileStepData>) {
  const { motion: m, phase } = step.data;
  const tm = timing(animate, speed);
  const g = geometry(m);
  const th = (m.angle * Math.PI) / 180;
  const appear = (p: number, delay = 0) =>
    tm.animate && phase === p
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: tm.t(delay, 0.4) }
      : { initial: false as const, animate: { opacity: 1 }, transition: { duration: 0 } };

  const xMax = m.R;
  const yMax = m.H;
  const xs = tickStep(xMax);
  const ys = tickStep(yMax);
  const xTicks = Array.from({ length: Math.floor(xMax / xs) + 1 }, (_, i) => i * xs);
  const yTicks = Array.from({ length: Math.floor(yMax / ys) + 1 }, (_, i) => i * ys);

  const tip = { x: OX + ARROW * Math.cos(th), y: OY - ARROW * Math.sin(th) };
  const apex = positionAt(m, m.T / 2);
  const flying = tm.animate && phase === 3;

  return (
    <g>
      {/* Axes */}
      <line x1={OX} y1={OY} x2={g.X(xMax) + 50} y2={OY} strokeWidth={3} style={{ stroke: 'var(--text)' }} />
      <line x1={OX} y1={OY} x2={OX} y2={Math.min(g.Y(yMax), OY - ARROW) - 40} strokeWidth={3} style={{ stroke: 'var(--text)' }} />
      {xTicks.map((v) => (
        <g key={`xt-${v}`}>
          <line x1={g.X(v)} y1={OY} x2={g.X(v)} y2={OY + 8} strokeWidth={2} style={{ stroke: 'var(--muted)' }} />
          <text x={g.X(v)} y={OY + 30} textAnchor="middle" fontSize={22} style={{ fill: 'var(--muted)' }}>
            {v}
          </text>
        </g>
      ))}
      {yTicks.slice(1).map((v) => (
        <g key={`yt-${v}`}>
          <line x1={OX - 8} y1={g.Y(v)} x2={OX} y2={g.Y(v)} strokeWidth={2} style={{ stroke: 'var(--muted)' }} />
          <text x={OX - 14} y={g.Y(v)} textAnchor="end" dominantBaseline="central" fontSize={22} style={{ fill: 'var(--muted)' }}>
            {v}
          </text>
        </g>
      ))}
      <text x={g.X(xMax) + 56} y={OY + 6} fontSize={22} style={{ fill: 'var(--muted)' }}>
        {t('proj.xAxis')}
      </text>

      {/* 2. Velocity split into horizontal and vertical parts */}
      {(phase === 2 || phase === 3) && (
        <motion.g {...appear(2)}>
          <Arrow x1={OX} y1={OY} x2={OX + ARROW * Math.cos(th)} y2={OY} colour="var(--error)" dashed />
          <Arrow x1={OX} y1={OY} x2={OX} y2={OY - ARROW * Math.sin(th)} colour="var(--accent)" dashed />
          <text x={OX + 30} y={OY + 30} {...label} style={{ fill: 'var(--error)' }}>
            {t('proj.uxLabel', { ux: Math.round(m.ux * 10) / 10 })}
          </text>
          <text x={OX + 14} y={OY - ARROW * Math.sin(th) - 16} {...label} style={{ fill: 'var(--accent)' }}>
            {t('proj.uyLabel', { uy: Math.round(m.uy * 10) / 10 })}
          </text>
        </motion.g>
      )}

      {/* 1. Launch arrow and angle */}
      <motion.g {...appear(1)}>
        <path
          d={`M ${OX + 60} ${OY} A 60 60 0 0 0 ${OX + 60 * Math.cos(th)} ${OY - 60 * Math.sin(th)}`}
          fill="none"
          strokeWidth={2.5}
          style={{ stroke: 'var(--muted)' }}
        />
        <text x={OX + 84 * Math.cos(th / 2) + 6} y={OY - 84 * Math.sin(th / 2) - 6} dominantBaseline="central" {...label} style={{ fill: 'var(--muted)' }}>
          {t('proj.angleLabel', { angle: m.angle })}
        </text>
        {phase < 3 && <Arrow x1={OX} y1={OY} x2={tip.x} y2={tip.y} colour="var(--text)" />}
        {phase < 3 && (
          // Keep clear of the u_y label, which sits to the right of the vertical arrow.
          <text x={Math.max(tip.x + 12, OX + 210)} y={tip.y - 10} {...label} style={{ fill: 'var(--text)' }}>
            {t('proj.uLabel', { u: m.u })}
          </text>
        )}
      </motion.g>

      {/* 3. The flight path, drawn as the ball moves */}
      {phase >= 3 && (
        <motion.path
          d={g.d}
          fill="none"
          strokeWidth={4}
          strokeDasharray={phase > 3 ? '10 8' : undefined}
          style={{ stroke: 'var(--accent)' }}
          initial={flying ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={flying ? tm.t(0.2, 2.4, { ease: 'linear' }) : { duration: 0 }}
        />
      )}

      {/* 4. Maximum height */}
      {phase >= 4 && (
        <motion.g {...appear(4)}>
          <line x1={g.X(apex.x)} y1={g.Y(apex.y)} x2={g.X(apex.x)} y2={OY} strokeWidth={2.5} strokeDasharray="6 6" style={{ stroke: 'var(--text)' }} />
          <circle cx={g.X(apex.x)} cy={g.Y(apex.y)} r={6} style={{ fill: 'var(--text)' }} />
          <text x={g.X(apex.x) + 14} y={g.Y(apex.y) - 18} fontSize={28} fontWeight={700} style={{ fill: 'var(--text)' }}>
            {t('proj.hLabel', { H: Math.round(m.H * 10) / 10 })}
          </text>
        </motion.g>
      )}

      {/* 5. Range and time of flight */}
      {phase >= 5 && (
        <motion.g {...appear(5)}>
          <line x1={OX} y1={OY + 56} x2={g.X(m.R)} y2={OY + 56} strokeWidth={3} style={{ stroke: 'var(--found)' }} />
          <line x1={OX} y1={OY + 46} x2={OX} y2={OY + 66} strokeWidth={3} style={{ stroke: 'var(--found)' }} />
          <line x1={g.X(m.R)} y1={OY + 46} x2={g.X(m.R)} y2={OY + 66} strokeWidth={3} style={{ stroke: 'var(--found)' }} />
          <text x={(OX + g.X(m.R)) / 2} y={OY + 92} textAnchor="middle" fontSize={28} fontWeight={700} style={{ fill: 'var(--text)' }}>
            {t('proj.rLabel', { R: Math.round(m.R * 10) / 10, T: Math.round(m.T * 100) / 100 })}
          </text>
        </motion.g>
      )}

      {/* The ball */}
      <motion.circle
        r={13}
        strokeWidth={3}
        style={{ fill: 'var(--active)', stroke: 'var(--text)' }}
        initial={flying ? { cx: OX, cy: OY - 13 } : false}
        animate={
          flying
            ? { cx: g.pts.map((p) => g.X(p.x)), cy: g.pts.map((p) => g.Y(Math.max(0, p.y)) - 13) }
            : phase >= 3
              ? { cx: g.X(m.R), cy: OY - 13 }
              : { cx: OX, cy: OY - 13 }
        }
        transition={flying ? tm.t(0.2, 2.4, { ease: 'linear' }) : { duration: 0 }}
      />
    </g>
  );
}
