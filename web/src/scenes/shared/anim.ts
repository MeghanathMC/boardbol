import type { Transition } from 'framer-motion';
import type { Speed } from '../../core/types';

/**
 * Timing helper for renderers. All times are seconds at 1x; speed scales them.
 * When `animate` is false (back, undo, redo) every transition is instant, so
 * the finished drawing appears at once.
 */
export function timing(animate: boolean, speed: Speed) {
  const k = 1 / speed;
  return {
    animate,
    /** Seconds at 1x -> seconds at this speed. */
    s: (sec: number) => sec * k,
    /** A tween that starts after `delay` and lasts `duration`. */
    t(delay: number, duration = 0.3, extra: Transition = {}): Transition {
      if (!animate) return { duration: 0 };
      return { delay: delay * k, duration: duration * k, ease: 'easeInOut', ...extra };
    },
    /** CSS transition for colour changes (framer can't tween var() colours). */
    css(delay = 0, duration = 0.3, props = 'fill, stroke, opacity'): string {
      if (!animate) return 'none';
      return props
        .split(',')
        .map((p) => `${p.trim()} ${duration * k}s ease ${delay * k}s`)
        .join(', ');
    },
  };
}

export type Timing = ReturnType<typeof timing>;
