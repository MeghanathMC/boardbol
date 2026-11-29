import { AnimatePresence, motion } from 'framer-motion';
import { useMemo } from 'react';
import { t } from '../../core/messages';
import { eachStmt } from '../../core/program/ast';
import type { ExecFrame, HeapView, VarView } from '../../core/program/interpret';
import { lineOf, renderProgram, type CodeLine, type SegKind } from '../../core/program/render';
import { timing, type Timing } from '../shared/anim';
import { STAGE_H, STAGE_W } from '../shared/stage';
import type { RendererProps } from '../types';
import type { CodeStepData } from './steps';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const TERM_BG = '#111418';
const TERM_FG = '#e8f0e8';

// Layout (stage units).
const CODE_X = 16;
const CODE_W = 580;
const MEM_X = CODE_X + CODE_W + 24;
const MEM_W = STAGE_W - MEM_X - 16;
const TOP = 12;

const SEG_FILL: Record<SegKind, string> = {
  kw: 'var(--accent)',
  type: 'var(--found)',
  num: 'var(--active)',
  str: 'var(--found)',
  name: 'var(--text)',
  op: 'var(--text)',
  punct: 'var(--muted)',
  fn: 'var(--accent)',
};

function CodePanel({ lines, frame, tm }: { lines: CodeLine[]; frame: ExecFrame; tm: Timing }) {
  const at = frame.at;
  const current = at ? lineOf(lines, at.stmt, at.part) : -1;
  // The badge space is always kept, so the code never changes size between steps.
  const panelH = STAGE_H - TOP - 12 - 84;
  const gutter = 56;
  // As big as fits: limited by the number of lines and by the longest line.
  const longest = Math.max(...lines.map((l) => l.indent * 4 + l.segs.reduce((n, sg) => n + sg.text.length, 0)), 10);
  const font = Math.min(26, ((panelH - 28) / Math.max(lines.length, 1)) / 1.5, (CODE_W - gutter - 20) / (longest * 0.6));
  const lineH = font * 1.5;
  const charW = font * 0.6;
  const x0 = CODE_X + gutter;
  const y0 = TOP + 18;
  return (
    <g>
      <rect x={CODE_X} y={TOP} width={CODE_W} height={panelH} rx={14} style={{ fill: 'var(--panel)', stroke: 'var(--border)' }} strokeWidth={2} />
      {current >= 0 && (
        <motion.g initial={false} animate={{ y: current * lineH }} transition={tm.t(0, 0.35)}>
          <rect x={CODE_X + 6} y={y0} width={CODE_W - 12} height={lineH} rx={6} style={{ fill: frame.error ? 'var(--error)' : 'var(--accent)' }} opacity={0.16} />
          <text x={CODE_X + 14} y={y0 + lineH * 0.7} style={{ fill: frame.error ? 'var(--error)' : 'var(--accent)', fontSize: font }}>
            ▶
          </text>
        </motion.g>
      )}
      {lines.map((l, i) => {
        let col = l.indent * 4;
        const y = y0 + i * lineH + lineH * 0.7;
        const isCur = i === current;
        return (
          <g key={i}>
            <text x={CODE_X + gutter - 12} y={y} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: font * 0.8, fontFamily: MONO }} opacity={0.7}>
              {i + 1}
            </text>
            {l.segs.map((sg, j) => {
              const x = x0 + col * charW;
              col += sg.text.length;
              // Underline the running part of the line: the condition of `for (...)` while it is checked.
              const mark = isCur && at && sg.part && sg.part === at.part && at.part !== 'head';
              return (
                <g key={j}>
                  {mark && <rect x={x - 2} y={y - font * 0.85} width={sg.text.length * charW + 4} height={font * 1.15} rx={4} style={{ fill: 'var(--accent)' }} opacity={0.35} />}
                  <text x={x} y={y} style={{ fill: SEG_FILL[sg.kind], fontSize: font, fontFamily: MONO, fontWeight: sg.kind === 'kw' || sg.kind === 'type' ? 700 : 500, whiteSpace: 'pre' }}>
                    {sg.text}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

/** "i < 5 → 2 < 5 → true": the check a loop or if is making right now. */
function CheckBadge({ frame, tm }: { frame: ExecFrame; tm: Timing }) {
  const c = frame.check;
  const r = frame.returning;
  if (!c && r) {
    const y = STAGE_H - 12 - 72;
    return (
      <motion.g key={`ret-${r.text}-${r.value}`} initial={tm.animate ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={tm.t(0, 0.3)}>
        <rect x={CODE_X} y={y} width={CODE_W} height={72} rx={14} strokeWidth={3} style={{ fill: 'var(--panel)', stroke: 'var(--accent)' }} />
        <text x={CODE_X + 18} y={y + 28} style={{ fill: 'var(--muted)', fontSize: 15, fontWeight: 700, letterSpacing: 1 }}>
          {t('code.returnBadge')}
        </text>
        <text x={CODE_X + 18} y={y + 56} style={{ fill: 'var(--text)', fontSize: 24, fontFamily: MONO, fontWeight: 600 }}>
          {r.text !== r.value && (
            <>
              {r.text} <tspan style={{ fill: 'var(--muted)' }}>→</tspan>{' '}
            </>
          )}
          {r.calc !== r.text && r.calc !== r.value && (
            <>
              {r.calc} <tspan style={{ fill: 'var(--muted)' }}>→</tspan>{' '}
            </>
          )}
          <tspan style={{ fill: 'var(--accent)', fontWeight: 800 }}>{r.value}</tspan>
        </text>
      </motion.g>
    );
  }
  if (!c) return null;
  const y = STAGE_H - 12 - 72;
  const colour = c.result ? 'var(--found)' : 'var(--error)';
  return (
    <motion.g key={`${c.text}-${c.sub}`} initial={tm.animate ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={tm.t(0, 0.3)}>
      <rect x={CODE_X} y={y} width={CODE_W} height={72} rx={14} strokeWidth={3} style={{ fill: 'var(--panel)', stroke: colour }} />
      <text x={CODE_X + 18} y={y + 28} style={{ fill: 'var(--muted)', fontSize: 15, fontWeight: 700, letterSpacing: 1 }}>
        CHECK
      </text>
      <text x={CODE_X + 18} y={y + 56} style={{ fill: 'var(--text)', fontSize: 24, fontFamily: MONO, fontWeight: 600 }}>
        {c.text} <tspan style={{ fill: 'var(--muted)' }}>→</tspan> {c.sub} <tspan style={{ fill: 'var(--muted)' }}>→</tspan>{' '}
        <tspan style={{ fill: colour, fontWeight: 800 }}>{c.result ? '✓ true' : '✗ false'}</tspan>
      </text>
    </motion.g>
  );
}

const BOX_W = 168;
const BOX_H = 92;
const GAP = 14;

function VarBox({ v, x, y, tm, w = BOX_W }: { v: VarView; x: number; y: number; tm: Timing; w?: number }) {
  const hot = v.changed || v.isNew;
  return (
    <motion.g
      initial={tm.animate && v.isNew ? { opacity: 0, x: x - 24, y } : false}
      animate={{ opacity: 1, x, y }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={tm.t(0.05, 0.4)}
    >
      <text x={0} y={-8} style={{ fill: 'var(--text)', fontSize: 20, fontWeight: 700, fontFamily: MONO }}>
        {v.name}
        {v.type && <tspan style={{ fill: 'var(--muted)', fontSize: 15, fontWeight: 500 }}>{`  ${v.type}`}</tspan>}
      </text>
      <rect width={w} height={BOX_H - 26} rx={10} strokeWidth={hot ? 4 : 2} style={{ fill: 'var(--panel)', stroke: hot ? 'var(--accent)' : 'var(--border)', transition: tm.css(0, 0.3, 'stroke') }} />
      {v.changed && v.prev !== null && (
        <text x={14} y={24} style={{ fill: 'var(--muted)', fontSize: 16, fontFamily: MONO, textDecoration: 'line-through' }}>
          {v.prev}
        </text>
      )}
      <motion.text
        key={v.shown}
        x={w / 2}
        y={(BOX_H - 26) / 2 + 11}
        textAnchor="middle"
        initial={tm.animate && v.changed ? { opacity: 0, scale: 1.5 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={tm.t(0.15, 0.35)}
        style={{ fill: v.shown === '?' ? 'var(--muted)' : 'var(--text)', fontSize: v.ref !== null ? 22 : 32, fontWeight: 700, fontFamily: MONO, transformBox: 'fill-box', transformOrigin: 'center' }}
      >
        {v.shown}
      </motion.text>
    </motion.g>
  );
}

function HeapBlock({ h, x, y, tm }: { h: HeapView; x: number; y: number; tm: Timing }) {
  const cell = Math.min(52, (MEM_W - 40) / Math.max(h.cells.length, 1));
  return (
    <motion.g initial={tm.animate ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={tm.t(0, 0.4)}>
      <text x={x} y={y - 8} style={{ fill: 'var(--muted)', fontSize: 15, fontFamily: MONO }}>
        {`0x${h.addr.toString(16).toUpperCase()}  ·  ${h.owner}`}
      </text>
      {h.cells.map((c, i) => {
        const on = h.active === i;
        const fill = on ? (h.activeKind === 'write' ? 'var(--found)' : 'var(--active)') : 'var(--panel)';
        return (
          <g key={i}>
            <rect x={x + i * cell} y={y} width={cell} height={cell} strokeWidth={2} style={{ fill, stroke: 'var(--border)', transition: tm.css(0, 0.25, 'fill') }} />
            <text x={x + i * cell + cell / 2} y={y + cell / 2 + 8} textAnchor="middle" style={{ fill: on ? 'var(--on-status)' : 'var(--text)', fontSize: Math.min(22, cell * 0.42), fontWeight: 700, fontFamily: MONO }}>
              {c}
            </text>
            <text x={x + i * cell + cell / 2} y={y + cell + 18} textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 13, fontFamily: MONO }}>
              {i}
            </text>
          </g>
        );
      })}
    </motion.g>
  );
}

function Memory({ frame, hasHeap, tm }: { frame: ExecFrame; hasHeap: boolean; tm: Timing }) {
  const calls = frame.stack.length > 1;
  // While a call runs, narrower boxes (four to a row) leave room for the frames waiting below.
  const bw = calls ? 116 : BOX_W;
  const cols = Math.max(1, Math.floor((MEM_W - 48 + GAP) / (bw + GAP)));
  const stackH = hasHeap ? 300 : 400;
  const heapY = TOP + stackH + 18;
  const heapH = hasHeap ? 132 : 0;
  const outY = TOP + stackH + 18 + (hasHeap ? heapH + 18 : 0);
  const outH = STAGE_H - 12 - outY;
  // The running function's frame sits on top; the frames waiting for it stack below.
  const blockY = TOP + 44;
  const slots = frame.vars.length + frame.removed.length;
  const rows = Math.max(1, Math.ceil(slots / cols));
  const activeH = 64 + rows * (BOX_H + 10) - 6;
  const pos = (i: number) => ({ x: MEM_X + 26 + (i % cols) * (bw + GAP), y: blockY + 64 + Math.floor(i / cols) * (BOX_H + 10) });
  const varIndex = new Map(frame.vars.map((v, i) => [v.name, i]));
  const heapBlockY = (k: number) => heapY + 64 + k * 74;
  const active = frame.stack[frame.stack.length - 1];
  const waiting = frame.stack.slice(0, -1).reverse();
  const stripTop = blockY + activeH + 10;
  const fits = Math.max(0, Math.floor((TOP + stackH - 10 - stripTop) / 44));
  // Too many to fit: show the nearest callers and a count for the rest (always at least the count).
  const shownWaiting = waiting.length > fits ? waiting.slice(0, Math.max(0, fits - 1)) : waiting;
  const hidden = waiting.length - shownWaiting.length;

  return (
    <g>
      {/* Stack */}
      <rect x={MEM_X} y={TOP} width={MEM_W} height={stackH} rx={14} strokeWidth={2} style={{ fill: 'var(--panel)', stroke: 'var(--border)' }} />
      <text x={MEM_X + 18} y={TOP + 30} style={{ fill: 'var(--muted)', fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
        {(calls ? t('code.stackTitle') : t('code.stack')).toUpperCase()}
      </text>
      {calls && (
        <text x={MEM_X + MEM_W - 18} y={TOP + 30} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: 15 }}>
          {t('code.depth', { n: frame.stack.length })}
        </text>
      )}
      <motion.g
        key={`frame-${frame.stack.length}-${active?.label ?? ''}`}
        initial={tm.animate && (frame.event === 'call' || frame.event === 'start') ? { opacity: 0, y: -18 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={tm.t(0, 0.4)}
      >
        <rect x={MEM_X + 12} y={blockY} width={MEM_W - 24} height={activeH} rx={12} strokeWidth={calls ? 3 : 1.5} style={{ fill: 'none', stroke: calls ? 'var(--accent)' : 'var(--border)' }} />
        <text x={MEM_X + 26} y={blockY + 24} style={{ fill: calls ? 'var(--accent)' : 'var(--muted)', fontSize: 17, fontWeight: 700, fontFamily: MONO }}>
          {active?.label ?? ''}
        </text>
        {calls && (
          <text x={MEM_X + MEM_W - 26} y={blockY + 24} textAnchor="end" style={{ fill: 'var(--accent)', fontSize: 14, fontWeight: 700, letterSpacing: 1 }}>
            {t('code.running').toUpperCase()}
          </text>
        )}
        {frame.vars.length === 0 && frame.removed.length === 0 && (
          <text x={MEM_X + MEM_W / 2} y={blockY + 70} textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 18 }}>
            {t('code.emptyStack')}
          </text>
        )}
        <AnimatePresence>
          {frame.vars.map((v, i) => (
            <VarBox key={v.name} v={v} {...pos(i)} tm={tm} w={bw} />
          ))}
        </AnimatePresence>
        {/* Just left memory: a ghost that fades, so the class sees it go. */}
        {frame.removed.map((name, k) => {
          const p = pos(frame.vars.length + k);
          return (
            <motion.g key={`gone-${name}`} initial={tm.animate ? { opacity: 1 } : false} animate={{ opacity: 0.7 }} transition={tm.t(0.2, 1)}>
              <rect x={p.x} y={p.y} width={bw} height={BOX_H - 26} rx={10} strokeWidth={3} strokeDasharray="8 6" style={{ fill: 'none', stroke: 'var(--error)' }} />
              <text x={p.x + bw / 2} y={p.y + 30} textAnchor="middle" style={{ fill: 'var(--error)', fontSize: 22, fontWeight: 700, fontFamily: MONO, textDecoration: 'line-through' }}>
                {name}
              </text>
              <text x={p.x + bw / 2} y={p.y + 54} textAnchor="middle" style={{ fill: 'var(--error)', fontSize: 15, fontWeight: 600 }}>
                {t('code.removed')}
              </text>
            </motion.g>
          );
        })}
      </motion.g>
      {/* Frames waiting for the call above them to come back. */}
      {shownWaiting.map((f, k) => (
        <g key={`wait-${frame.stack.length - 2 - k}`} opacity={1 - Math.min(0.45, k * 0.12)}>
          <rect x={MEM_X + 12} y={stripTop + k * 44} width={MEM_W - 24} height={38} rx={10} strokeWidth={1.5} style={{ fill: 'none', stroke: 'var(--border)' }} />
          <text x={MEM_X + 26} y={stripTop + k * 44 + 25} style={{ fill: 'var(--text)', fontSize: 16, fontWeight: 700, fontFamily: MONO }}>
            {f.label}
            <tspan style={{ fill: 'var(--muted)', fontWeight: 500 }}>{f.vars.length ? `   ${f.vars.map((v) => `${v.name} = ${v.shown}`).join('  ·  ')}` : ''}</tspan>
          </text>
          <text x={MEM_X + MEM_W - 26} y={stripTop + k * 44 + 25} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>
            {t('code.waiting').toUpperCase()}
          </text>
        </g>
      ))}
      {hidden > 0 && (
        <text x={MEM_X + 26} y={stripTop + shownWaiting.length * 44 + 22} style={{ fill: 'var(--muted)', fontSize: 15 }}>
          {t('code.moreFrames', { n: hidden })}
        </text>
      )}

      {/* Heap */}
      {hasHeap && (
        <g>
          <rect x={MEM_X} y={heapY} width={MEM_W} height={heapH} rx={14} strokeWidth={2} style={{ fill: 'var(--panel)', stroke: 'var(--border)' }} />
          <text x={MEM_X + 18} y={heapY + 28} style={{ fill: 'var(--muted)', fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
            {t('code.heap').toUpperCase()}
          </text>
          {frame.heap.map((h, k) => (
            <HeapBlock key={h.addr} h={h} x={MEM_X + 20} y={heapBlockY(k)} tm={tm} />
          ))}
          {/* Arrows: the variable on the stack points to its block on the heap. */}
          {frame.heap.map((h, k) => {
            const vi = frame.vars.findIndex((v) => v.ref === h.addr);
            if (vi < 0 || !varIndex.size) return null;
            const blockY = heapBlockY;
            const p = pos(vi);
            // Out of the box's left side, down the margin, into the block: never across other boxes.
            const x1 = p.x;
            const y1 = p.y + (BOX_H - 26) / 2;
            const xm = MEM_X + 9;
            const x2 = MEM_X + 18;
            const y2 = blockY(k) + 22;
            return (
              <g key={`ref-${h.addr}`}>
                <circle cx={x1} cy={y1} r={5} style={{ fill: 'var(--accent)' }} />
                <path d={`M ${x1} ${y1} H ${xm + 6} Q ${xm} ${y1} ${xm} ${y1 + 6} V ${y2 - 6} Q ${xm} ${y2} ${xm + 6} ${y2} H ${x2}`} fill="none" strokeWidth={3} style={{ stroke: 'var(--accent)' }} />
                <polygon points={`${x2 + 2},${y2} ${x2 - 7},${y2 - 5} ${x2 - 7},${y2 + 5}`} style={{ fill: 'var(--accent)' }} />
              </g>
            );
          })}
        </g>
      )}

      {/* Output */}
      {/* A terminal looks like a terminal in both themes. */}
      <rect x={MEM_X} y={outY} width={MEM_W} height={outH} rx={14} strokeWidth={2} style={{ fill: TERM_BG, stroke: 'var(--border)' }} />
      <text x={MEM_X + 18} y={outY + 26} style={{ fill: TERM_FG, fontSize: 15, fontWeight: 700, letterSpacing: 1 }} opacity={0.6}>
        {t('code.output').toUpperCase()}
      </text>
      {(() => {
        const rows = Math.max(1, Math.floor((outH - 40) / 26));
        const shown = frame.output.slice(-rows);
        if (shown.length === 0)
          return (
            <text x={MEM_X + 18} y={outY + 58} style={{ fill: TERM_FG, fontSize: 18, fontFamily: MONO }} opacity={0.45}>
              {t('code.noOutput')}
            </text>
          );
        const fresh = frame.event === 'print';
        return shown.map((line, i) => (
          <motion.text
            key={`${frame.output.length - shown.length + i}-${line}`}
            x={MEM_X + 18}
            y={outY + 56 + i * 26}
            // x here is a slide on top of the x attribute, not a position.
            initial={tm.animate && fresh && i === shown.length - 1 ? { opacity: 0, x: 12 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={tm.t(0.1, 0.3)}
            style={{ fill: TERM_FG, fontSize: 22, fontFamily: MONO, fontWeight: 600, whiteSpace: 'pre' }}
          >
            {line || ' '}
          </motion.text>
        ));
      })()}
    </g>
  );
}

export function CodeRenderer({ step, animate, speed }: RendererProps<CodeStepData>) {
  const { program, lang, frame } = step.data;
  const tm = timing(animate, speed);
  const lines = useMemo(() => renderProgram(program, lang), [program, lang]);
  const hasHeap = useMemo(() => {
    let any = false;
    eachStmt(program.body, (s) => {
      if (s.k === 'decl' && s.type === 'int[]') any = true;
    });
    return any;
  }, [program]);
  return (
    <g>
      <CodePanel lines={lines} frame={frame} tm={tm} />
      <CheckBadge frame={frame} tm={tm} />
      <Memory frame={frame} hasHeap={hasHeap} tm={tm} />
    </g>
  );
}
