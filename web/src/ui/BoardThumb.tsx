import { memo } from 'react';
import type { SceneId, Step } from '../core/types';
import { getScene } from '../scenes/registry';
import { STAGE_H, STAGE_W } from '../scenes/shared/stage';
import { themeVars } from '../theme/useTheme';

interface BoardThumbProps {
  scene: SceneId | null;
  step: Step | undefined;
  /** Shown when there is nothing drawn yet. */
  empty?: string;
}

/**
 * A board drawn small: the real scene renderer at one step, finished (no
 * animation). Used for project cards and the home preview, so a card shows
 * exactly what the board looks like.
 */
export const BoardThumb = memo(function BoardThumb({ scene, step, empty }: BoardThumbProps) {
  const def = scene ? getScene(scene) : undefined;
  return (
    <div className="thumb">
      {def && step ? (
        <svg className="thumb-svg" viewBox={`-20 -10 ${STAGE_W + 40} ${STAGE_H + 20}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <def.Renderer step={step} theme={themeVars} animate={false} speed={1} />
        </svg>
      ) : (
        <p className="thumb-empty">{empty}</p>
      )}
    </div>
  );
});
