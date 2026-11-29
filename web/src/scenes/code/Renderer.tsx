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
  const panelH = STAGE_H - TOP - 12 - (frame.check ? 84 : 0);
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

function VarBox({ v, x, y, tm }: { v: VarView; x: number; y: number; tm: Timing }) {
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
      <rect width={BOX_W} height={BOX_H - 26} rx={10} strokeWidth={hot ? 4 : 2} style={{ fill: 'var(--panel)', stroke: hot ? 'var(--accent)' : 'var(--border)', transition: tm.css(0, 0.3, 'stroke') }} />
      {v.changed && v.prev !== null && (
        <text x={14} y={24} style={{ fill: 'var(--muted)', fontSize: 16, fontFamily: MONO, textDecoration: 'line-through' }}>
          {v.prev}
        </text>
      )}
      <motion.text
        key={v.shown}
        x={BOX_W / 2}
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

function Memory({ frame, hasHeap, tm, frameName }: { frame: ExecFrame; hasHeap: boolean; tm: Timing; frameName: string }) {
  const cols = Math.max(1, Math.floor((MEM_W - 40 + GAP) / (BOX_W + GAP)));
  const stackH = hasHeap ? 300 : 400;
  const heapY = TOP + stackH + 18;
  const heapH = hasHeap ? 132 : 0;
  const outY = TOP + stackH + 18 + (hasHeap ? heapH + 18 : 0);
  const outH = STAGE_H - 12 - outY;
  const pos = (i: number) => ({ x: MEM_X + 20 + (i % cols) * (BOX_W + GAP), y: TOP + 74 + Math.floor(i / cols) * (BOX_H + 10) });
  const varIndex = new Map(frame.vars.map((v, i) => [v.name, i]));
  const blockY = (k: number) => heapY + 64 + k * 74;

  return (
    <g>
      {/* Stack */}
      <rect x={MEM_X} y={TOP} width={MEM_W} height={stackH} rx={14} strokeWidth={2} style={{ fill: 'var(--panel)', stroke: 'var(--border)' }} />
      <text x={MEM_X + 18} y={TOP + 30} style={{ fill: 'var(--muted)', fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
        {t('code.stack').toUpperCase()}
      </text>
      <text x={MEM_X + MEM_W - 18} y={TOP + 30} textAnchor="end" style={{ fill: 'var(--muted)', fontSize: 16, fontFamily: MONO }}>
        {frameName}
      </text>
      {frame.vars.length === 0 && frame.removed.length === 0 && (
        <text x={MEM_X + MEM_W / 2} y={TOP + stackH / 2} textAnchor="middle" style={{ fill: 'var(--muted)', fontSize: 20 }}>
          {t('code.emptyStack')}
        </text>
      )}
      <AnimatePresence>
        {frame.vars.map((v, i) => (
          <VarBox key={v.name} v={v} {...pos(i)} tm={tm} />
        ))}
      </AnimatePresence>
      {/* Just left memory: a ghost that fades, so the class sees it go. */}
      {frame.removed.map((name, k) => {
        const p = pos(frame.vars.length + k);
        return (
          <motion.g key={`gone-${name}`} initial={tm.animate ? { opacity: 1 } : false} animate={{ opacity: 0.7 }} transition={tm.t(0.2, 1)}>
            <rect x={p.x} y={p.y} width={BOX_W} height={BOX_H - 26} rx={10} strokeWidth={3} strokeDasharray="8 6" style={{ fill: 'none', stroke: 'var(--error)' }} />
            <text x={p.x + BOX_W / 2} y={p.y + 30} textAnchor="middle" style={{ fill: 'var(--error)', fontSize: 22, fontWeight: 700, fontFamily: MONO, textDecoration: 'line-through' }}>
              {name}
            </text>
            <text x={p.x + BOX_W / 2} y={p.y + 54} textAnchor="middle" style={{ fill: 'var(--error)', fontSize: 15, fontWeight: 600 }}>
              {t('code.removed')}
            </text>
          </motion.g>
        );
      })}

      {/* Heap */}
      {hasHeap && (
        <g>
          <rect x={MEM_X} y={heapY} width={MEM_W} height={heapH} rx={14} strokeWidth={2} style={{ fill: 'var(--panel)', stroke: 'var(--border)' }} />
          <text x={MEM_X + 18} y={heapY + 28} style={{ fill: 'var(--muted)', fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>
            {t('code.heap').toUpperCase()}
          </text>
          {frame.heap.map((h, k) => (
            <HeapBlock key={h.addr} h={h} x={MEM_X + 20} y={blockY(k)} tm={tm} />
          ))}
          {/* Arrows: the variable on the stack points to its block on the heap. */}
          {frame.heap.map((h, k) => {
            const vi = frame.vars.findIndex((v) => v.ref === h.addr);
            if (vi < 0 || !varIndex.size) return null;
            const p = pos(vi);
            // Out of the box's left side, down the margin, into the block: never across other boxes.
            const x1 = p.x;
            const y1 = p.y + (BOX_H - 26) / 2;
            const xm = MEM_X + 9;
            const x2 = MEM_X + 18;
            const y2 = blockY(k) + 22;
            return (
              <g key={`ref-${h.addr}`}>
                <circle cx={x1 + 10} cy={y1} r={5} style={{ fill: 'var(--accent)' }} />
                <path d={`M ${x1 + 10} ${y1} H ${xm + 6} Q ${xm} ${y1} ${xm} ${y1 + 6} V ${y2 - 6} Q ${xm} ${y2} ${xm + 6} ${y2} H ${x2}`} fill="none" strokeWidth={3} style={{ stroke: 'var(--accent)' }} />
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
      <Memory frame={frame} hasHeap={hasHeap} tm={tm} frameName={lang === 'python' ? 'global' : 'main()'} />
    </g>
  );
}
