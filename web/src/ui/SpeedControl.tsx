import { useEffect, useRef, useState } from 'react';
import { t } from '../core/messages';
import { SPEEDS, type Speed } from '../core/types';
import { useBoard } from '../store/board';

const label = (s: Speed) => `${s}×`;

/**
 * Dock button showing the speed ("1×"); opens a picker. Speed scales every
 * animation (boxes drawing, numbers arriving, swaps, the ball's flight) and
 * the pause on each step. Changes apply from the next movement on.
 */
export function SpeedControl() {
  const speed = useBoard((s) => s.speed);
  const setSpeed = useBoard((s) => s.setSpeed);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="speed-wrap" ref={wrap}>
      <button
        type="button"
        className={`speed-button ${speed !== 1 ? 'is-changed' : ''}`}
        aria-label={t('speed.button', { speed })}
        aria-expanded={open}
        data-tip={open ? undefined : t('speed.tip')}
        onClick={() => setOpen((o) => !o)}
      >
        {label(speed)}
      </button>
      {open && (
        <div className="panel speed-popover" role="dialog" aria-label={t('speed.title')}>
          <p className="speed-title">{t('speed.title')}</p>
          <div className="speed-options" role="radiogroup" aria-label={t('speed.title')}>
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={s === speed}
                className={`speed-option ${s === speed ? 'is-on' : ''}`}
                onClick={() => setSpeed(s)}
              >
                {label(s)}
              </button>
            ))}
          </div>
          <p className="speed-hint">{t('speed.hint')}</p>
        </div>
      )}
    </div>
  );
}
