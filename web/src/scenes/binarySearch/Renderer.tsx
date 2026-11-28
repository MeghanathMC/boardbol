import { motion } from 'framer-motion';
import { t } from '../../core/messages';
import { timing } from '../shared/anim';
import { arrayLayout, CELL } from '../shared/arrayLayout';
import { ArrayView, type CellState } from '../shared/ArrayView';
import { Pointer } from '../shared/Pointer';
import { TargetChip } from '../shared/TargetChip';
import type { RendererProps } from '../types';
import type { BsStepData } from './steps';

/** Within a check step (seconds at 1x): mid drops, cell lights up, then the range shrinks. */
const MID_DROP = 0;
const MID_LIGHT = 0.25;
const SHRINK = 0.75;

export function BinarySearchRenderer({ step, animate, speed }: RendererProps<BsStepData>) {
  const d = step.data;
  const tm = timing(animate, speed);
  const L = arrayLayout(d.values.length);

  // Colour each cell for the end of this step; CSS delays make it happen in order.
  const states: CellState[] = d.values.map((_, i) => {
    if (d.found === i) return 'found';
    if (d.phase === 'crossed') return 'discard';
    // The checked mid stays yellow for its own step, even when it is ruled out.
    if (d.mid === i) return 'active';
    if (i < d.nextLow || i > d.nextHigh) return 'discard';
    return 'normal';
  });
  // Mid lights up first; the half just ruled out fades a moment later.
  const stateDelay = d.values.map((_, i) =>
    i === d.mid ? MID_LIGHT : states[i] === 'discard' ? SHRINK : 0,
  );

  const below = L.y0 + CELL + 52;
  const above = L.y0 - 12;
  const same = d.nextLow === d.nextHigh;

  return (
    <g>
      <TargetChip label={t('find', { target: d.target })} x={L.x0} y={L.y0 - 150} tm={tm} />

      <ArrayView values={d.values} colours={d.colours} build={false} states={states} stateDelay={stateDelay} tm={tm} />

      {d.mid !== undefined && (
        <Pointer
          key={`mid-${step.id}`}
          x={L.cx(d.mid)}
          tipY={above}
          direction="down"
          label={t('label.mid')}
          colour="var(--text)"
          enterFrom={tm.animate ? { y: -40, opacity: 0 } : false}
          transition={tm.t(MID_DROP, 0.25)}
        />
      )}

      <Pointer
        x={L.cx(d.nextLow)}
        tipY={below}
        direction="up"
        label={t('label.low')}
        nudge={same ? -22 : 0}
        enterFrom={step.id === 'bs.setup' && tm.animate ? { y: 40, opacity: 0 } : false}
        transition={step.id === 'bs.setup' ? tm.t(0.2, 0.35) : tm.t(SHRINK, 0.3)}
      />
      <Pointer
        x={L.cx(d.nextHigh)}
        tipY={below}
        direction="up"
        label={t('label.high')}
        nudge={same ? 22 : 0}
        enterFrom={step.id === 'bs.setup' && tm.animate ? { y: 40, opacity: 0 } : false}
        transition={step.id === 'bs.setup' ? tm.t(0.35, 0.35) : tm.t(SHRINK, 0.3)}
      />

      {d.phase === 'crossed' && (
        <motion.text
          x={(L.cx(d.nextLow) + L.cx(d.nextHigh)) / 2}
          y={below + 100}
          textAnchor="middle"
          fontSize={26}
          fontWeight={600}
          style={{ fill: 'var(--error)' }}
          initial={tm.animate ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={tm.t(0.4, 0.3)}
        >
          {t('label.crossed')}
        </motion.text>
      )}
    </g>
  );
}
