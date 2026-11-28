import { t } from '../core/messages';
import { useBoard, ZOOM_MAX, ZOOM_MIN } from '../store/board';
import { FitIcon, MinusIcon, PlusIcon } from './icons';

const STEP = 0.1;

/** Bottom right: zoom out, level, zoom in, fit to screen. */
export function ZoomPanel() {
  const zoom = useBoard((s) => s.zoom);
  const zoomBy = useBoard((s) => s.zoomBy);
  const setZoom = useBoard((s) => s.setZoom);

  return (
    <div className="panel zoom-panel">
      <button
        type="button"
        className="icon-button"
        aria-label={t('zoom.out')}
        title={t('zoom.out')}
        disabled={zoom <= ZOOM_MIN}
        onClick={() => zoomBy(-STEP)}
      >
        <MinusIcon size={16} />
      </button>
      <span className="zoom-level" aria-label={t('zoom.level')}>
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        className="icon-button"
        aria-label={t('zoom.in')}
        title={t('zoom.in')}
        disabled={zoom >= ZOOM_MAX}
        onClick={() => zoomBy(STEP)}
      >
        <PlusIcon size={16} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={t('zoom.fit')}
        title={t('zoom.fit')}
        onClick={() => setZoom(1)}
      >
        <FitIcon size={16} />
      </button>
    </div>
  );
}
