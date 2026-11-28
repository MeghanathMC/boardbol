import { t } from '../../core/messages';
import { timing } from '../shared/anim';
import { arrayLayout } from '../shared/arrayLayout';
import { ArrayView, type CellState } from '../shared/ArrayView';
import { Pointer } from '../shared/Pointer';
import { TargetChip } from '../shared/TargetChip';
import type { RendererProps } from '../types';
import type { LsStepData } from './steps';

const SLIDE = 0.3;

export function LinearSearchRenderer({ step, animate, speed }: RendererProps<LsStepData>) {
  const d = step.data;
  const tm = timing(animate, speed);
  const L = arrayLayout(d.values.length);

  const states: CellState[] = d.values.map((_, i) => {
    if (d.found === i) return 'found';
    if (i === d.at) return 'current';
    if (i < d.at) return 'checked';
    return 'normal';
  });

  return (
    <g>
      <TargetChip label={t('find', { target: d.target })} x={L.x0} y={L.y0 - 150} tm={tm} />
      <ArrayView values={d.values} colours={d.colours} build={false} states={states} stateDelay={SLIDE} tm={tm} />
      <Pointer
        x={L.cx(d.at)}
        tipY={L.y0 - 12}
        direction="down"
        label={t('label.i')}
        enterFrom={d.at === 0 && tm.animate ? { y: -40, opacity: 0 } : false}
        transition={tm.t(0, SLIDE)}
      />
    </g>
  );
}
