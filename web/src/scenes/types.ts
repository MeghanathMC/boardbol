import type { FC } from 'react';
import type { SceneLogic, Step, ThemeTokens } from '../core/types';

/**
 * A full scene plugin: the pure logic from core/ plus its React renderer.
 * Kept out of core/types.ts so core/ never imports React.
 */
export interface SceneDefinition<P = unknown, D = unknown> extends SceneLogic<P, D> {
  Renderer: FC<{ step: Step<D>; theme: ThemeTokens }>;
}
