/**
 * The one entry point for every input (T18). Live speech, demo mode and tests
 * all call handleUtterance(), so whatever the demo shows is what voice does.
 *
 *   alternatives -> exact playback words ("pause", "undo"): handled locally, instantly
 *                -> AI understanding (Claude, when the server has a key): the
 *                   sentence + board state + recent turns -> 0..4 actions
 *                -> otherwise the rule parser (wake, normalise, vocab, rules)
 *                -> clarifying-question answers -> scene validation -> apply
 *
 * Pure: the store, scenes and the AI provider are passed in as dependencies.
 */
import { parse } from './parser';
import type {
  Alternative,
  BoardState,
  CommandRule,
  Intent,
  Reply,
  SceneId,
  SceneLogic,
} from './types';
import {
  buildBoardContext,
  describeIntent,
  HISTORY_TURNS,
  looksLikeRequest,
  type Turn,
  type Understander,
} from './understand';
import { stripWake } from './wake';

export interface PipelineDeps {
  rules: CommandRule[];
  getBoard(): BoardState;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each scene has its own param type
  getScene(id: SceneId): SceneLogic<any, any> | undefined;
  /** Perform a valid intent (draw, edit, control...). */
  apply(intent: Intent): void;
  /** Show (and maybe speak) a reply that the pipeline itself decided on. */
  reply(reply: Reply, intent?: Intent): void;
  setPending(pending: BoardState['pending']): void;
  /** Claude-first understanding; when absent or disabled, rules run alone. */
  understander?: Understander;
  /** Resolve when the current scene has finished playing (between multi-step actions). */
  waitForIdle?(): Promise<void>;
  /** The AI layer is working on a sentence (show "Thinking…"). */
  onThinking?(on: boolean): void;
}

export type Outcome =
  | { kind: 'ignored' }
  | { kind: 'lowConfidence' }
  | { kind: 'unknown' }
  | { kind: 'applied'; intent: Intent }
  | { kind: 'asked'; intent: Intent; missing: string[] }
  | { kind: 'rejected'; intent: Intent; errorKey: string };

export interface HandleOptions {
  source?: Intent['source'];
}

/** Scenes whose intents go through validation. */
const SCENE_ACTIONS = new Set<Intent['action']>(['create', 'run', 'edit', 'sort']);

const isSortedAsc = (v: unknown): boolean =>
  Array.isArray(v) && v.every((x, i) => i === 0 || (v[i - 1] as number) <= (x as number));

/**
 * A plain "search for 3" keeps the kind of search already on screen; otherwise
 * binary search if the array is sorted, linear search if not.
 */
export function resolveSearchScene(board: BoardState): SceneId {
  if (board.scene === 'linear_search' || board.scene === 'binary_search') return board.scene;
  return isSortedAsc(board.params.values) ? 'binary_search' : 'linear_search';
}

/**
 * Fill the params a pending intent was missing from a bare answer.
 *   pending "make an array" (missing values) + answer "1 to 10" -> values [1..10]
 *   pending "binary search" (missing target) + answer "12"      -> target 12
 */
export function mergeAnswer(pending: Intent, missing: string[], answer: Intent): Intent {
  const a = answer.params as { values?: number[]; count?: number };
  const params: Record<string, unknown> = { ...pending.params };
  for (const key of missing) {
    if (key === 'target' && a.values?.length) params.target = a.values[0];
    else if (key === 'sides' && a.values && a.values.length >= 2) params.sides = a.values.slice(0, 2);
    else if (key === 'values' && a.values?.length) params.values = a.values;
    else if (key === 'count' && a.count !== undefined) params.count = a.count;
  }
  if (a.count !== undefined && params.count === undefined) params.count = a.count;
  return {
    ...pending,
    params,
    language: answer.language,
    confidence: answer.confidence,
    corrected: answer.corrected,
    raw: answer.raw,
  };
}

/** Exact playback and history words: unambiguous, so they never wait on the network. */
const LOCAL_ACTIONS = new Set<Intent['action']>(['control', 'undo', 'redo', 'clear']);

export function createPipeline(deps: PipelineDeps) {
  const history: Turn[] = [];

  function remember(said: string, did: string): void {
    history.push({ said: said.slice(0, 200), did });
    if (history.length > HISTORY_TURNS) history.shift();
  }

  function outcomeSummary(o: Outcome): string {
    if (o.kind === 'applied') return describeIntent(o.intent);
    if (o.kind === 'asked') return `asked for ${o.missing.join(', ')}`;
    if (o.kind === 'rejected') return `refused: ${o.errorKey}`;
    return 'nothing';
  }

  /** Ask the AI layer. Returns null when it is off or fails, so rules take over. */
  async function tryUnderstand(alternatives: Alternative[]): Promise<Outcome | null> {
    const u = deps.understander;
    if (!u?.isEnabled()) return null;
    const said = alternatives.map((a) => (stripWake(a.transcript) ?? a.transcript).trim()).filter(Boolean);
    if (!said.length) return null;

    deps.onThinking?.(true);
    let result;
    try {
      result = await u.understand({
        alternatives: said.slice(0, 3),
        board: buildBoardContext(deps.getBoard()),
        history: [...history],
      });
    } catch {
      result = null;
    } finally {
      deps.onThinking?.(false);
    }
    if (!result) return null;

    if (!result.forBoard || result.actions.length === 0) {
      // Talk to the class, or something the board can't draw (then a short reply).
      if (result.reply) {
        deps.reply({ key: 'raw', vars: { text: result.reply }, tone: 'info' });
        remember(said[0] as string, `replied: ${result.reply}`);
        return { kind: 'unknown' };
      }
      return { kind: 'ignored' };
    }

    let last: Outcome = { kind: 'ignored' };
    const did: string[] = [];
    for (let i = 0; i < result.actions.length; i++) {
      // "make an array 1 to 10 and search for 7": let each scene finish first.
      if (i > 0) await deps.waitForIdle?.();
      last = dispatch(result.actions[i] as Intent);
      did.push(outcomeSummary(last));
      // Stop at a question or refusal: the rest depended on it.
      if (last.kind === 'asked' || last.kind === 'rejected') break;
    }
    remember(said[0] as string, did.join('; '));
    return last;
  }

  async function handleUtterance(
    alternatives: Alternative[],
    opts: HandleOptions = {},
  ): Promise<Outcome> {
    const source = opts.source ?? 'rules';
    const result = parse(alternatives, deps.rules, { source });

    const aiOn = source !== 'demo' && !!deps.understander?.isEnabled();
    const fallbackMode = aiOn && deps.understander?.mode() === 'fallback';

    if (aiOn && !fallbackMode) {
      // Model first (Claude): exact playback words act instantly; everything else asks the AI.
      const local = result.kind === 'intent' && LOCAL_ACTIONS.has(result.intent.action);
      if (!local) {
        const viaAI = await tryUnderstand(alternatives);
        if (viaAI) return viaAI;
      }
    } else if (fallbackMode && (result.kind === 'unknown' || result.kind === 'ignored')) {
      // Rules first (local models): ask the model only about request-like sentences the rules missed.
      const said = stripWake(alternatives[0]?.transcript ?? '') ?? alternatives[0]?.transcript ?? '';
      if (result.kind === 'unknown' || looksLikeRequest(said)) {
        const viaAI = await tryUnderstand(alternatives);
        if (viaAI) return viaAI;
      }
    }

    const said = alternatives[0]?.transcript ?? '';

    if (result.kind === 'ignored') return { kind: 'ignored' };

    if (result.kind === 'lowConfidence') {
      deps.reply({ key: 'didntCatch', tone: 'warn' });
      return { kind: 'lowConfidence' };
    }

    if (result.kind === 'unknown') {
      deps.reply({ key: 'unsupported', tone: 'info' });
      return { kind: 'unknown' };
    }

    const outcome = dispatch(result.intent);
    if (outcome.kind !== 'ignored') remember(stripWake(said) ?? said, outcomeSummary(outcome));
    return outcome;
  }

  function dispatch(incoming: Intent): Outcome {
    const board = deps.getBoard();
    let intent = incoming;

    // Said without "Board": a complete command acts (or gets its warning); an incomplete one
    // or a stray number is ignored silently instead of asking a question.
    let addressed = intent.addressed !== false;

    // Clarifying questions: a bare answer fills the pending intent; any other
    // command means the user moved on, so the question is dropped.
    if (intent.action === 'answer') {
      if (!board.pending) {
        // A bare number in normal talk ("…about 5 of them") is not a command.
        if (!addressed) return { kind: 'ignored' };
        deps.reply({ key: 'unsupported', tone: 'info' }, intent);
        return { kind: 'unknown' };
      }
      intent = mergeAnswer(board.pending.intent, board.pending.missing, intent);
      // The board asked; this is the reply, so treat it as addressed.
      addressed = true;
    }
    // Ignored talk must not cancel the question, so an unaddressed command drops it only when it acts.
    if (board.pending && addressed) deps.setPending(null);

    if (intent.action === 'run' && intent.scene === null) {
      intent = { ...intent, scene: resolveSearchScene(board) };
    }

    if (intent.scene && SCENE_ACTIONS.has(intent.action)) {
      const scene = deps.getScene(intent.scene);
      // A model's answer must match the scene's params shape before it can draw anything.
      if (scene && intent.source === 'llm' && !scene.schema.safeParse(intent.params).success) {
        deps.reply({ key: 'unsupported', tone: 'info' }, intent);
        return { kind: 'unknown' };
      }
      if (scene) {
        const v = scene.validate(intent.params, board);
        // Incomplete without "Board" ("an array is a list…") is talk, not a question to ask.
        if (!v.ok && !addressed && v.missing?.length) return { kind: 'ignored' };
        if (!v.ok) {
          if (v.missing?.length) {
            deps.setPending({ intent, missing: v.missing });
            deps.reply({ key: v.errorKey, vars: v.vars, speak: true, tone: 'info' }, intent);
            return { kind: 'asked', intent, missing: v.missing };
          }
          deps.reply({ key: v.errorKey, vars: v.vars, tone: 'warn' }, intent);
          return { kind: 'rejected', intent, errorKey: v.errorKey };
        }
      }
    }

    if (board.pending && !addressed) deps.setPending(null);
    deps.apply(intent);
    return { kind: 'applied', intent };
  }

  return { handleUtterance, dispatch };
}

export type Pipeline = ReturnType<typeof createPipeline>;
