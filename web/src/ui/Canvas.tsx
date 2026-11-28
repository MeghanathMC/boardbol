import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../core/messages';
import { useBoard } from '../store/board';

/** Logical size of the scene stage. Scenes draw in these units. */
export const STAGE_W = 1200;
export const STAGE_H = 640;

const DOT_SPACING = 20;
const WHEEL_ZOOM_STEP = 0.0015;

interface CanvasProps {
  /** SVG content for the current scene, drawn inside the stage. */
  children?: ReactNode;
}

/**
 * Full-viewport canvas (T07): dot grid, an SVG stage centred and scaled to fit,
 * and wheel / pinch zoom from 50% to 200%. Zoom 100% means "fit to screen".
 */
export function Canvas({ children }: CanvasProps) {
  const zoom = useBoard((s) => s.zoom);
  const scene = useBoard((s) => s.scene);
  const ref = useRef<HTMLDivElement>(null);

  // React's onWheel is passive, so preventDefault (to stop page zoom on pinch)
  // needs a native listener.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpad pinch arrives as wheel + ctrlKey with small deltas; scale it up.
      const factor = e.ctrlKey ? 8 : 1;
      useBoard.getState().zoomBy(-e.deltaY * WHEEL_ZOOM_STEP * factor);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const dot = DOT_SPACING * zoom;

  return (
    <div
      ref={ref}
      className="canvas"
      role="img"
      aria-label={t('canvasLabel')}
      style={{ backgroundSize: `${dot}px ${dot}px` }}
    >
      <div className="canvas-stage" style={{ transform: `scale(${zoom})` }}>
        <svg
          className="canvas-svg"
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {children}
        </svg>
      </div>

      {scene === null && (
        <div className="canvas-empty" aria-hidden="true">
          <p className="canvas-empty-title">{t('emptyHint')}</p>
          <p className="canvas-empty-sub">{t('emptySubHint')}</p>
        </div>
      )}
    </div>
  );
}
