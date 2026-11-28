import { useEffect } from 'react';
import { STEP_MS, type Step } from '../core/types';
import { useBoard } from '../store/board';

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
  const { onStep } = hooks;

  // Advance.
  useEffect(() => {
    if (!playing) return;
    const step = steps[stepIndex];
    if (!step) return;
    const ms = (step.holdMs ?? STEP_MS) / speed;
    const timer = window.setTimeout(() => useBoard.getState().next(), ms);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, steps, speed, buildNonce]);

  // Announce a step when it is reached going forward (not after back/undo).
  useEffect(() => {
    if (motion !== 'forward') return;
    const step = steps[stepIndex];
    if (!step) return;
    if (step.reply) useBoard.getState().showReply(step.reply);
    onStep?.(step, stepIndex);
    // buildNonce: replaying the same step index must announce again.
  }, [stepIndex, steps, buildNonce, motion, onStep]);
}
