import type { FC } from 'react';
import type { SceneLogic, Speed, Step, ThemeTokens } from '../core/types';

export interface RendererProps<D = unknown> {
  step: Step<D>;
  theme: ThemeTokens;
  /**
   * True when this step was reached by moving forward (draw, play, next,
   * replay): play the build. False after back, undo or redo: draw the
   * finished state at once.
   */
  animate: boolean;
  /** Playback speed; every animation duration is divided by it. */
  speed: Speed;
}

/**
 * A full scene plugin: the pure logic from core/ plus its React renderer.
 * Kept out of core/types.ts so core/ never imports React.
 */
export interface SceneDefinition<P = unknown, D = unknown> extends SceneLogic<P, D> {
  Renderer: FC<RendererProps<D>>;
}
