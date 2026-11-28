import { timing } from '../shared/anim';
import { ArrayTraceView } from '../shared/ArrayTraceView';
import type { RendererProps } from '../types';
import type { SortStepData } from './steps';

export function SortRenderer({ step, animate, speed }: RendererProps<SortStepData>) {
  return <ArrayTraceView frame={step.data.frame} tm={timing(animate, speed)} />;
}
