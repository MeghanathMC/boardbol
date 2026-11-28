import { t } from '../../core/messages';
import { motion } from 'framer-motion';
import { timing, type Timing } from '../shared/anim';
import { STAGE_W } from '../shared/stage';
import type { RendererProps } from '../types';
import { NODE_BUILD_S, type LlStepData } from './steps';

const R = 30;
const ROW_Y = 330;
const ABOVE_Y = 170;

interface Pt {
  x: number;
  y: number;
}
interface NodeView extends Pt {
  id: string;
  value: number;
}

/** Row positions for n nodes plus the trailing "null". */
function rowLayout(n: number) {
  const s = Math.min(170, 1000 / Math.max(1, n));
  const span = n * s - s * 0.25;
  const x0 = (STAGE_W - span) / 2;
  return { x: (i: number) => x0 + i * s, nullX: x0 + n * s - s * 0.25 + 10 };
}

/** Arrow path from a node centre towards a point, stopping at both edges. */
function arrowGeom(a: Pt, b: Pt, toNull: boolean) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const start = { x: a.x + ux * (R + 4), y: a.y + uy * (R + 4) };
  const endGap = toNull ? 30 : R + 6;
  const end = { x: b.x - ux * endGap, y: b.y - uy * endGap };
  return { d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`, end, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

interface ArrowView {
  id: string;
  from: Pt;
  to: Pt;
  toNull: boolean;
  /** Where the arrow end swings through first (re-point step). */
  via?: Pt;
}

/** Nodes and arrows for one step. */
function layoutFor(d: LlStepData) {
  const n = d.values.length;
  const row = rowLayout(n);
  const ids = d.values.map((_, i) => `n${i}`);
  let nodes: NodeView[] = d.values.map((v, i) => ({ id: ids[i] as string, value: v, x: row.x(i), y: ROW_Y }));
  let nullPt: Pt = { x: row.nullX, y: ROW_Y };
  const arrows: ArrowView[] = [];

  if (d.phase === 'draw' || d.insert === undefined || d.afterIndex === undefined) {
    nodes.forEach((node, i) => {
      const nextNode = nodes[i + 1];
      arrows.push({ id: node.id, from: node, to: nextNode ?? nullPt, toNull: !nextNode });
    });
    return { nodes, arrows, nullPt };
  }

  const a = d.afterIndex;
  const nextX = a + 1 < n ? row.x(a + 1) : row.nullX;
  const above: NodeView = { id: 'new', value: d.insert, x: (row.x(a) + nextX) / 2, y: ABOVE_Y };

  if (d.phase === 'repoint') {
    // Final layout: the new node joins the row and everything re-spaces.
    const finalRow = rowLayout(n + 1);
    const order = [...nodes.slice(0, a + 1), above, ...nodes.slice(a + 1)];
    nodes = order.map((node, i) => ({ ...node, x: finalRow.x(i), y: ROW_Y }));
    nullPt = { x: finalRow.nullX, y: ROW_Y };
    nodes.forEach((node, i) => {
      const nextNode = nodes[i + 1];
      arrows.push({
        id: node.id,
        from: node,
        to: nextNode ?? nullPt,
        toNull: !nextNode,
        via: i === a ? above : undefined,
      });
    });
    return { nodes, arrows, nullPt };
  }

  nodes.forEach((node, i) => {
    const nextNode = nodes[i + 1];
    arrows.push({ id: node.id, from: node, to: nextNode ?? nullPt, toNull: !nextNode });
  });
  if (d.phase === 'connect') {
    const target = nodes[a + 1];
    arrows.push({ id: 'new', from: above, to: target ?? nullPt, toNull: !target });
  }
  return { nodes: [...nodes, above], arrows, nullPt };
}

function Arrow({ arrow, tm, drawDelay, settleDelay, growIn }: { arrow: ArrowView; tm: Timing; drawDelay: number; settleDelay: number; growIn: boolean }) {
  const g = arrowGeom(arrow.from, arrow.to, arrow.toNull);
  const head = `M 0 0 L -14 -8 L -14 8 Z`;

  if (arrow.via && tm.animate) {
    // Swing to the new node where it hangs above the row, then follow it into line.
    const mid = arrowGeom(arrow.from, arrow.via, false);
    return (
      <g>
        <motion.path
          fill="none"
          strokeWidth={3}
          style={{ stroke: 'var(--accent)' }}
          animate={{ d: [null, mid.d, g.d] } as never}
          transition={tm.t(0, 1.1, { times: [0, 0.45, 1] })}
        />
        <motion.path
          d={head}
          style={{ fill: 'var(--accent)' }}
          animate={{ x: [null, mid.end.x, g.end.x], y: [null, mid.end.y, g.end.y], rotate: [null, mid.angle, g.angle] } as never}
          transition={tm.t(0, 1.1, { times: [0, 0.45, 1] })}
        />
      </g>
    );
  }

  return (
    <g>
      <motion.path
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        style={{ stroke: 'var(--text)' }}
        initial={growIn ? { pathLength: 0, d: g.d } : false}
        animate={{ pathLength: 1, d: g.d }}
        transition={growIn ? tm.t(drawDelay, 0.25) : tm.t(settleDelay, 0.5)}
      />
      <motion.path
        d={head}
        style={{ fill: 'var(--text)' }}
        initial={growIn ? { opacity: 0, x: g.end.x, y: g.end.y, rotate: g.angle } : false}
        animate={{ opacity: 1, x: g.end.x, y: g.end.y, rotate: g.angle }}
        transition={growIn ? tm.t(drawDelay + 0.2, 0.1) : tm.t(settleDelay, 0.5)}
      />
    </g>
  );
}

export function LinkedListRenderer({ step, animate, speed }: RendererProps<LlStepData>) {
  const d = step.data;
  const tm = timing(animate, speed);
  const { nodes, arrows, nullPt } = layoutFor(d);
  const build = tm.animate && d.build;
  const settle = d.phase === 'repoint' ? 0.55 : 0;
  const indexOf = (id: string) => (id.startsWith('n') ? Number(id.slice(1)) : 0);

  return (
    <g>
      {arrows.map((arrow) => (
        <Arrow
          key={`arrow-${arrow.id}`}
          arrow={arrow}
          tm={tm}
          growIn={build || (tm.animate && arrow.id === 'new' && d.phase === 'connect')}
          drawDelay={build ? indexOf(arrow.id) * NODE_BUILD_S + 0.35 : 0}
          settleDelay={settle}
        />
      ))}

      {nodes.map((node) => {
        const i = indexOf(node.id);
        const isNew = node.id === 'new';
        const delay = build ? i * NODE_BUILD_S : 0;
        const enter = isNew && d.phase === 'newNode' && tm.animate;
        return (
          <motion.g
            key={node.id}
            initial={enter ? { x: node.x, y: node.y - 60, opacity: 0 } : false}
            animate={{ x: node.x, y: node.y, opacity: 1 }}
            transition={enter ? tm.t(0, 0.4) : tm.t(settle, 0.5)}
          >
            <motion.circle
              r={R}
              strokeWidth={3}
              style={{ fill: isNew ? 'var(--c-purple)' : 'var(--panel)', stroke: isNew ? 'var(--accent)' : 'var(--text)' }}
              initial={build ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }}
              transition={tm.t(delay, 0.3)}
            />
            <motion.text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={28}
              fontWeight={650}
              style={{ fill: isNew ? 'var(--on-fill)' : 'var(--text)' }}
              initial={build ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={tm.t(delay + 0.25, 0.2)}
            >
              {node.value}
            </motion.text>
          </motion.g>
        );
      })}

      <motion.text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={24}
        fontFamily="var(--mono)"
        style={{ fill: 'var(--muted)' }}
        initial={build ? { opacity: 0, x: nullPt.x, y: nullPt.y } : false}
        animate={{ opacity: 1, x: nullPt.x, y: nullPt.y }}
        transition={build ? tm.t(d.values.length * NODE_BUILD_S, 0.25) : tm.t(settle, 0.5)}
      >
        {t('label.null')}
      </motion.text>
    </g>
  );
}
