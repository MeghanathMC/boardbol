/**
 * Connects the pure pipeline to the store. This is the only place that turns
 * an Intent into store changes and captions.
 */
import { normalize } from '../core/normalize';
import { parse } from '../core/parser';
import { createPipeline } from '../core/pipeline';
import { fixVocab } from '../core/vocab';
import { stripWake } from '../core/wake';
import type { Intent, Reply } from '../core/types';
import { ServerUnderstander } from '../providers/llm/understandClient';
import { ALL_RULES, getScene } from '../scenes/registry';
import { useBoard } from './board';
import { deliver, stopSpeaking } from './replies';

const HEARD_FLASH_MS = 1200;
const ERROR_FLASH_MS = 3000;

let micTimer: ReturnType<typeof setTimeout> | undefined;

/** Show a brief mic state ("Heard you", "Didn't catch that"), then go back to listening. */
function flashMic(state: 'heard' | 'error', ms: number): void {
  const { mic, setMic } = useBoard.getState();
  if (mic === 'off') return;
  setMic(state);
  globalThis.clearTimeout(micTimer);
  micTimer = globalThis.setTimeout(() => {
    if (useBoard.getState().mic !== 'off') useBoard.getState().setMic('listening');
  }, ms);
}

/** The command as understood: wake word gone, normalised, misheard words fixed. */
function understood(intent: Intent): string {
  return fixVocab(normalize(stripWake(intent.raw) ?? intent.raw).text).text;
}

function say(reply: Reply, intent?: Intent): void {
  deliver(reply, intent?.corrected);
}

function applyControl(intent: Intent): void {
  const s = useBoard.getState();
  const hasSteps = s.steps.length > 1;
  switch (intent.control) {
    case 'slower':
      s.slower();
      say({ key: 'speed', vars: { speed: useBoard.getState().speed } }, intent);
      return;
    case 'faster':
      s.faster();
      say({ key: 'speed', vars: { speed: useBoard.getState().speed } }, intent);
      return;
    case 'pause':
      s.pause();
      say({ key: 'paused' }, intent);
      return;
    case 'play':
      if (!hasSteps) return say({ key: 'noSteps' }, intent);
      s.play();
      say({ key: 'playing' }, intent);
      return;
    case 'next':
      if (!hasSteps) return say({ key: 'noSteps' }, intent);
      s.pause();
      s.next();
      say({ key: 'nextStep' }, intent);
      return;
    case 'back':
      if (!hasSteps) return say({ key: 'noSteps' }, intent);
      s.back();
      say({ key: 'prevStep' }, intent);
      return;
    case 'replay':
      if (!hasSteps) return say({ key: 'noSteps' }, intent);
      s.replay();
      say({ key: 'replaying' }, intent);
      return;
    case 'end':
      if (!hasSteps) return say({ key: 'noSteps' }, intent);
      s.toEnd();
      say({ key: 'skippedToEnd' }, intent);
      return;
    case 'passes':
      s.setPassesOnly(true);
      say({ key: 'passesOn' }, intent);
      return;
    case 'detail':
      s.setPassesOnly(false);
      say({ key: 'passesOff' }, intent);
      return;
    case 'earlier': {
      // The entry on the board now (picked from the list, or just drawn), then the one before it.
      const here = s.activeReplay
        ? s.replays.findIndex((r) => r.id === s.activeReplay)
        : s.replays.findIndex((r) => r.steps === s.steps);
      const target = s.replays[here + 1];
      if (!target) return say({ key: 'noEarlier' }, intent);
      s.playReplay(target.id, 'start');
      say({ key: 'showingEarlier', vars: { label: target.label } }, intent);
      return;
    }
  }
}

/** Perform a validated intent. Scene actions are wired in M3 (T20–T27). */
function apply(intent: Intent): void {
  const s = useBoard.getState();
  s.noteIntent(intent);
  flashMic('heard', HEARD_FLASH_MS);

  switch (intent.action) {
    case 'control':
      return applyControl(intent);
    case 'undo':
      return say({ key: s.undo() ? 'undone' : 'nothingToUndo' }, intent);
    case 'redo':
      return say({ key: s.redo() ? 'redone' : 'nothingToRedo' }, intent);
    case 'clear':
      stopSpeaking();
      s.clear();
      return say({ key: 'cleared' }, intent);
    case 'explain': {
      const on = intent.params.on !== false;
      s.setNarrate(on);
      if (!on) stopSpeaking();
      return say({ key: on ? 'explainOn' : 'explainOff' }, intent);
    }
    case 'create':
    case 'run':
    case 'edit':
    case 'sort':
      return applyScene(intent);
    default:
      say({ key: 'heard', vars: { text: understood(intent) } }, intent);
  }
}

/**
 * Draw a scene: resolve the intent against the board (searches copy the array,
 * edits apply to it), build the steps, and hand them to the player. The
 * player shows each step's reply when it is reached.
 */
function applyScene(intent: Intent): void {
  const def = intent.scene ? getScene(intent.scene) : undefined;
  if (!def) {
    say({ key: 'unsupported' }, intent);
    return;
  }
  const board = useBoard.getState();
  const params = def.resolve ? def.resolve(intent.params, board) : intent.params;
  const steps = def.buildSteps(params, board);
  // Until the first step's own reply arrives (e.g. a search result), echo the command.
  if (!steps[0]?.reply) say({ key: 'heard', vars: { text: understood(intent) } }, intent);
  board.setScene(def.id, params as Record<string, unknown>, steps);
  // "Show it in Python" also becomes the teacher's code language from now on.
  if (def.id === 'code' && intent.params.lang) board.setCodeLang(intent.params.lang as 'c' | 'java' | 'python');
  // Remember it, so it can be shown again from the replay list without the model.
  // Demo lines aren't the teacher's lesson, so they stay out of the list.
  if (intent.source !== 'demo') {
    board.addReplay({
      scene: def.id,
      domain: def.domain ?? null,
      label: understood(intent),
      said: intent.raw,
      params: params as Record<string, unknown>,
      steps,
    });
  }
}

/**
 * Run sentences a teacher would say through the rules only (no model): used by
 * the home page's examples, so they start instantly and work offline.
 */
export function runSaid(lines: string[]): void {
  for (const line of lines) {
    const r = parse([{ transcript: line, confidence: 1 }], ALL_RULES);
    if (r.kind === 'intent') pipeline.dispatch({ ...r.intent, addressed: true });
  }
}

export const pipeline = createPipeline({
  rules: ALL_RULES,
  getBoard: () => useBoard.getState(),
  getScene,
  apply,
  reply(reply, intent) {
    if (intent) useBoard.getState().noteIntent(intent);
    if (reply.key === 'didntCatch') flashMic('error', ERROR_FLASH_MS);
    say(reply, intent);
  },
  setPending: (p) => useBoard.getState().setPending(p),
  // Claude-first understanding whenever the server has a key; rules otherwise.
  understander: new ServerUnderstander(() => useBoard.getState().ai),
  waitForIdle,
  onThinking: (on) => useBoard.getState().setThinking(on),
});

/** Resolve once the current scene has played through, plus a short beat to take it in. */
async function waitForIdle(): Promise<void> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await sleep(50);
  while (useBoard.getState().playing) await sleep(100);
  const s = useBoard.getState();
  const last = s.steps[s.stepIndex];
  await sleep(Math.min(6000, (last?.holdMs ?? 1500) / s.speed) + 300);
}
