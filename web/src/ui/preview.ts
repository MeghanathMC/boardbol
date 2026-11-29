/**
 * Real board steps for a sentence, built by the same rules and scenes as the
 * app (no model, no store), for the landing page's previews. What the page
 * shows is exactly what BoardBol draws for that sentence.
 */
import { parse } from '../core/parser';
import type { BoardState, SceneId, Step } from '../core/types';
import { ALL_RULES, getScene } from '../scenes/registry';
import { initialBoardState } from '../store/board';

export interface Preview {
  scene: SceneId;
  steps: Step[];
}

/** Run the sentences in order (a later one may build on the board an earlier one made). */
export function previewOf(said: string[]): Preview | null {
  let board: BoardState = initialBoardState();
  let out: Preview | null = null;
  for (const line of said) {
    const r = parse([{ transcript: line, confidence: 1 }], ALL_RULES);
    if (r.kind !== 'intent' || !r.intent.scene) continue;
    const def = getScene(r.intent.scene);
    if (!def) continue;
    try {
      const params = def.resolve ? def.resolve(r.intent.params, board) : r.intent.params;
      const steps = def.buildSteps(params, board) as Step[];
      board = { ...board, scene: def.id, params: params as Record<string, unknown>, steps, stepIndex: steps.length - 1 };
      out = { scene: def.id, steps };
    } catch {
      /* a preview that can't be built is simply left out */
    }
  }
  return out;
}
