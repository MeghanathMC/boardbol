import { timing } from '../shared/anim';
import { ArrayView } from '../shared/ArrayView';
import type { RendererProps } from '../types';
import type { ArrayStepData } from './steps';

export function ArrayRenderer({ step, animate, speed }: RendererProps<ArrayStepData>) {
  const { values, colours, build, edit } = step.data;
  return <ArrayView values={values} colours={colours} build={build} edit={edit} tm={timing(animate, speed)} />;
}
