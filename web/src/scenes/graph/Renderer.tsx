import { motion } from 'framer-motion';
import { t } from '../../core/messages';
import { timing, type Timing } from '../shared/anim';
import type { RendererProps } from '../types';
import { edgeKey, type EdgeState, type GraphFrame, type GraphStepData, type NodeState } from './steps';

const R = 34;
const PANEL_X = 850;

const NODE_FILL: Record<NodeState, string> = {
  queued: 'var(--c-yellow)',
  current: 'var(--active)',
  done: 'var(--c-green)',
  path: 'var(--found)',
};

const NODE_TEXT: Record<NodeState, string> = {
  queued: 'var(--on-fill)',
  current: 'var(--on-status)',
  done: 'var(--on-fill)',
  path: 'var(--on-status)',
};

const EDGE_STYLE: Record<EdgeState | 'none', { stroke: string; width: number }> = {
  none: { stroke: 'var(--muted)', width: 3 },
  active: { stroke: 'var(--accent)', width: 7 },
  tree: { stroke: 'var(--accent)', width: 4 },
  path: { stroke: 'var(--found)', width: 9 },
};

function Panel({ frame, tm }: { frame: GraphFrame; tm: Timing }) {
  const p = frame.panel;
  if (p.kind === 'none') return null;

  if (p.kind === 'queue') {
    return (
      <g>
        <text x={PANEL_X} y={130} fontSize={26} fontWeight={650} style={{ fill: 'var(--text)' }}>
          {t('graph.queue')}
        </text>
        {p.queue.length === 0 && (
          <text x={PANEL_X} y={185} fontSize={24} style={{ fill: 'var(--muted)' }}>
            {t('graph.empty')}
          </text>
        )}
        {p.queue.map((id, i) => (
          <motion.g key={`q-${id}`} initial={tm.animate ? { opacity: 0, x: 40 } : false} animate={{ opacity: 1, x: 0 }} transition={tm.t(0, 0.3)}>
            <rect x={PANEL_X + i * 62} y={150} width={54} height={54} rx={8} strokeWidth={2} style={{ fill: 'var(--c-yellow)', stroke: 'var(--text)' }} />
            <text x={PANEL_X + i * 62 + 27} y={177} textAnchor="middle" dominantBaseline="central" fontSize={26} fontWeight={650} style={{ fill: 'var(--on-fill)' }}>
              {id}
            </text>
          </motion.g>
        ))}
        <text x={PANEL_X} y={270} fontSize={26} fontWeight={650} style={{ fill: 'var(--text)' }}>
          {t('graph.visited')}
        </text>
        <text x={PANEL_X} y={315} fontSize={28} style={{ fill: 'var(--text)' }}>
          {p.order.length ? p.order.join(' → ') : '—'}
        </text>
      </g>
    );
  }

  // Dijkstra's distance table
  const rowH = 46;
  return (
    <g>
      <text x={PANEL_X} y={100} fontSize={24} fontWeight={650} style={{ fill: 'var(--muted)' }}>
        {t('graph.node')}
      </text>
      <text x={PANEL_X + 100} y={100} fontSize={24} fontWeight={650} style={{ fill: 'var(--muted)' }}>
        {t('graph.dist')}
      </text>
      <text x={PANEL_X + 210} y={100} fontSize={24} fontWeight={650} style={{ fill: 'var(--muted)' }}>
        {t('graph.prev')}
      </text>
      {p.rows.map((r, i) => {
        const y = 130 + i * rowH;
        return (
          <g key={`row-${r.node}`}>
            <rect
              x={PANEL_X - 12}
              y={y}
              width={300}
              height={rowH - 6}
              rx={8}
              style={{ fill: r.changed ? 'var(--c-yellow)' : 'transparent', transition: tm.css(0, 0.25) }}
            />
            <text x={PANEL_X} y={y + rowH / 2 - 3} dominantBaseline="central" fontSize={26} fontWeight={650} style={{ fill: r.changed ? 'var(--on-fill)' : 'var(--text)' }}>
              {r.node}
            </text>
            <text x={PANEL_X + 100} y={y + rowH / 2 - 3} dominantBaseline="central" fontSize={26} style={{ fill: r.changed ? 'var(--on-fill)' : 'var(--text)' }}>
              {r.dist === null ? '∞' : r.dist}
            </text>
            <text x={PANEL_X + 210} y={y + rowH / 2 - 3} dominantBaseline="central" fontSize={26} style={{ fill: r.changed ? 'var(--on-fill)' : 'var(--muted)' }}>
              {r.prev ?? '—'}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function GraphRenderer({ step, animate, speed }: RendererProps<GraphStepData>) {
  const frame = step.data.frame;
  const tm = timing(animate, speed);
  const build = tm.animate && frame.build;
  const pos = new Map(frame.graph.nodes.map((n) => [n.id, n]));
  const dist = frame.panel.kind === 'dist' ? new Map(frame.panel.rows.map((r) => [r.node, r.dist])) : null;
  const nodeCount = frame.graph.nodes.length;

  return (
    <g>
      {/* Edges with weight pills */}
      {frame.graph.edges.map((e, i) => {
        const a = pos.get(e.from);
        const b = pos.get(e.to);
        if (!a || !b) return null;
        const state = frame.edges[edgeKey(e.from, e.to)] ?? 'none';
        const st = EDGE_STYLE[state];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const delay = nodeCount * 0.25 + i * 0.12;
        return (
          <g key={`e-${edgeKey(e.from, e.to)}`}>
            {/* Colour lives on a plain group: framer doesn't reliably update style on an element it animates. */}
            <g style={{ stroke: st.stroke, strokeWidth: st.width, transition: tm.css(0, 0.25, 'stroke, stroke-width') }}>
              <motion.path
                d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`}
                fill="none"
                strokeLinecap="round"
                initial={build ? { pathLength: 0 } : false}
                animate={{ pathLength: 1 }}
                transition={build ? tm.t(delay, 0.3) : { duration: 0 }}
              />
            </g>
            <motion.g initial={build ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={build ? tm.t(delay + 0.2, 0.2) : { duration: 0 }}>
              <rect x={mx - 22} y={my - 18} width={44} height={36} rx={18} strokeWidth={2} style={{ fill: 'var(--panel)', stroke: st.stroke }} />
              <text x={mx} y={my} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={650} style={{ fill: 'var(--text)' }}>
                {e.w}
              </text>
            </motion.g>
          </g>
        );
      })}

      {/* Nodes */}
      {frame.graph.nodes.map((n, i) => {
        const state = frame.nodes[n.id];
        const isStart = n.id === frame.start;
        const isTarget = n.id === frame.target;
        const d = dist?.get(n.id);
        return (
          <motion.g
            key={`n-${n.id}`}
            initial={build ? { opacity: 0, scale: 0.4 } : false}
            animate={{ opacity: 1, scale: 1 }}
            transition={build ? tm.t(i * 0.25, 0.3) : { duration: 0 }}
            style={{ originX: `${n.x}px`, originY: `${n.y}px` }}
          >
            {(isStart || isTarget) && (
              <circle cx={n.x} cy={n.y} r={R + 9} fill="none" strokeWidth={3} strokeDasharray={isTarget ? '6 6' : undefined} style={{ stroke: 'var(--accent)' }} />
            )}
            <circle
              cx={n.x}
              cy={n.y}
              r={R}
              strokeWidth={3}
              style={{ fill: state ? NODE_FILL[state] : 'var(--panel)', stroke: 'var(--text)', transition: tm.css(0, 0.25) }}
            />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" fontSize={30} fontWeight={700} style={{ fill: state ? NODE_TEXT[state] : 'var(--text)' }}>
              {n.id}
            </text>
            {dist && (
              <text x={n.x} y={n.y - R - 20} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={650} style={{ fill: 'var(--accent)' }}>
                {d === null || d === undefined ? '∞' : d}
              </text>
            )}
          </motion.g>
        );
      })}

      <Panel frame={frame} tm={tm} />
    </g>
  );
}
