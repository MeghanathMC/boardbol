import { useEffect } from 'react';
import { tSay } from '../core/messages';
import { STEP_MS, type Language, type Step } from '../core/types';
import { useBoard } from '../store/board';
import { deliver } from '../store/replies';

/** Past this many steps the player shortens each step's hold. */
const LONG_RUN = 40;

export interface PlayerHooks {
  /** Called when a step is reached moving forward; T29 uses it to speak the step. */
  onStep?(step: Step, index: number): void;
}

/**
 * The player (T21). It only moves an index through the steps:
 *   - while playing, waits the step's holdMs / speed, then goes to the next step
 *     (1.5 s at 1x by default; 3 s at 0.5x; 0.75 s at 2x)
 *   - when a step is reached moving forward, shows its reply in the caption bar
 * Works with any scene's steps; scenes never touch timing.
 */
export function usePlayer(hooks: PlayerHooks = {}): void {
  const playing = useBoard((s) => s.playing);
  const stepIndex = useBoard((s) => s.stepIndex);
  const steps = useBoard((s) => s.steps);
  const speed = useBoard((s) => s.speed);
  const buildNonce = useBoard((s) => s.buildNonce);
  const motion = useBoard((s) => s.motion);
  const narrate = useBoard((s) => s.narrate);
  const lang = useBoard((s) => s.lastLanguage);
  const { onStep } = hooks;

  // Advance.
  useEffect(() => {
    if (!playing) return;
    const step = steps[stepIndex];
    if (!step) return;
    let ms = (step.holdMs ?? STEP_MS) / speed;
    // Long algorithms (bubble sort on 10 numbers) speed up so the class isn't kept waiting.
    if (steps.length > LONG_RUN) ms *= Math.max(0.35, LONG_RUN / steps.length);
    // While narrating, stay long enough to finish the sentence (speech ignores speed).
    if (narrate) ms = Math.max(ms, speechMs(step, lang));
    const timer = window.setTimeout(() => useBoard.getState().next(), ms);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, steps, speed, buildNonce, narrate, lang]);

  // Announce a step when it is reached going forward (not after back/undo).
  useEffect(() => {
    if (motion !== 'forward') return;
    const step = steps[stepIndex];
    if (!step) return;
    if (step.reply) deliver(step.reply);
    onStep?.(step, stepIndex);
    // buildNonce: replaying the same step index must announce again.
  }, [stepIndex, steps, buildNonce, motion, onStep]);
}

/** Rough time to speak a step's narration: ~2.6 words a second, plus a breath. */
export function speechMs(step: Step, lang: Language): number {
  if (!step.captionKey) return 0;
  const words = tSay(step.captionKey, step.captionVars, lang).split(/\s+/).length;
  return Math.round((words / 2.6) * 1000) + 500;
}
