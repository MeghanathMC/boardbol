/**
 * BoardBol module contracts (T04).
 *
 * Every task codes against these types, so changing one is a deliberate
 * decision, not drift. This file is PURE: no React, no browser APIs.
 * The only React-dependent contract (a scene's Renderer) lives in
 * scenes/types.ts, which extends SceneLogic from here.
 */
import type { ZodType } from 'zod';

// ---------------------------------------------------------------------------
// Speech in
// ---------------------------------------------------------------------------

export type LangCode = 'en-IN' | 'hi-IN' | 'kn-IN' | 'ta-IN';

export interface Alternative {
  transcript: string;
  /** 0..1. Some engines report 0 when they have no estimate; see pipeline. */
  confidence: number;
}

export interface SpeechResult {
  alternatives: Alternative[];
  isFinal: boolean;
  lang: LangCode;
}

export type SpeechError = 'not-allowed' | 'unsupported' | 'network' | 'no-speech' | 'unknown';

export interface SpeechProvider {
  /** 'webspeech' | 'sarvam' */
  readonly id: string;
  isSupported(): boolean;
  start(lang: LangCode): void;
  stop(): void;
  /** Returns an unsubscribe function. */
  onResult(cb: (r: SpeechResult) => void): () => void;
  /** Returns an unsubscribe function. */
  onError(cb: (e: SpeechError) => void): () => void;
}

// ---------------------------------------------------------------------------
// Scenes: identity and steps
// ---------------------------------------------------------------------------

export type SceneId =
  | 'array'
  | 'linear_search'
  | 'binary_search'
  | 'sort'
  | 'linked_list'
  | 'graph'
  | 'right_triangle'
  | 'projectile'
  | 'atom'
  | 'code';

/** Subject areas, for grouping in the cheat sheet, the title and the AI prompt. */
export type Domain = 'cs' | 'maths' | 'physics' | 'chemistry';

/** Key into the message catalogue: 'found', 'notSorted', 'didntCatch', ... */
export type MessageKey = string;

export type MessageVars = Record<string, string | number>;

/** One frame of a scene. The player only moves an index through Step[]. */
export interface Step<D = unknown> {
  id: string;
  data: D;
  /** Step panel text for this step, e.g. "9 < 12 → go right". */
  captionKey?: MessageKey;
  captionVars?: MessageVars;
  /** How long the player stays on this step at 1x, in ms. Default STEP_MS. */
  holdMs?: number;
  /** Caption-bar reply shown when this step is reached, e.g. "Found 12 at index 7 in 2 steps". */
  reply?: Reply;
  /** 'pass' steps are kept by "show only passes"; others are detail. */
  level?: 'detail' | 'pass';
}

/** Default time on a step at 1x speed (PRD: 1.5 s). */
export const STEP_MS = 1500;

export type Validation =
  | { ok: true }
  | { ok: false; missing?: string[]; errorKey: MessageKey; vars?: MessageVars };

// ---------------------------------------------------------------------------
// Intent
// ---------------------------------------------------------------------------

export type Action =
  | 'create'
  | 'run'
  | 'control'
  | 'edit'
  | 'undo'
  | 'redo'
  | 'clear'
  | 'explain'
  | 'sort'
  | 'answer';

export type ControlKind =
  | 'play'
  | 'pause'
  | 'next'
  | 'back'
  | 'replay'
  | 'slower'
  | 'faster'
  /** Jump to the last step. */
  | 'end'
  /** Play only the 'pass' steps (long sorts). */
  | 'passes'
  /** Play every step again. */
  | 'detail'
  /** Show the animation before this one again, from the replay list. */
  | 'earlier';

export type Language = 'en' | 'hi' | 'mixed';

export interface Intent {
  action: Action;
  scene: SceneId | null;
  /** Validated by the scene's schema. */
  params: Record<string, unknown>;
  control?: ControlKind;
  language: Language;
  /** 0..1 */
  confidence: number;
  source: 'rules' | 'llm' | 'demo';
  /** Words changed by the vocabulary fix, e.g. ['binary']. */
  corrected: string[];
  raw: string;
  /**
   * Said with the wake word ("Board, …"). Undefined counts as true (demo, LLM).
   * A command without it acts only if complete and valid; see core/config.ts.
   */
  addressed?: boolean;
}

/** The part of an Intent a command rule decides; the parser fills in the rest. */
export type RuleIntent = Omit<Intent, 'language' | 'confidence' | 'source' | 'corrected' | 'raw' | 'addressed'>;

export type ParseResult =
  | { kind: 'intent'; intent: Intent }
  /** No wake word: normal teaching talk. */
  | { kind: 'ignored' }
  | { kind: 'lowConfidence'; raw: string }
  | { kind: 'unknown'; raw: string };

// ---------------------------------------------------------------------------
// Command rules
// ---------------------------------------------------------------------------

export interface CommandRule {
  /** e.g. 'binary_search.run' */
  id: string;
  /** Run on normalised text. First matching rule wins. */
  patterns: RegExp[];
  toIntent(m: RegExpMatchArray, text: string): RuleIntent;
}

// ---------------------------------------------------------------------------
// Board state (shape of the Zustand store's data)
// ---------------------------------------------------------------------------

export type Speed = 0.25 | 0.5 | 0.75 | 1 | 1.5 | 2;

/** Speeds the dock offers, slowest first; "slower"/"faster" step through them. */
export const SPEEDS: readonly Speed[] = [0.25, 0.5, 0.75, 1, 1.5, 2];
export type MicState = 'off' | 'listening' | 'heard' | 'error';
export type ThemeChoice = 'light' | 'dark' | 'system';

/** What undo/redo restores: the drawn scene, not UI state like mic or theme. */
export interface Snapshot {
  scene: SceneId | null;
  params: Record<string, unknown>;
  steps: Step[];
  stepIndex: number;
}

export interface BoardState {
  scene: SceneId | null;
  params: Record<string, unknown>;
  steps: Step[];
  stepIndex: number;
  playing: boolean;
  speed: Speed;
  /** 'explain while you run' */
  narrate: boolean;
  /** Awaiting a clarifying answer. */
  pending: { intent: Intent; missing: string[] } | null;
  /** max 20 */
  history: Snapshot[];
  future: Snapshot[];
  mic: MicState;
  lang: LangCode;
  theme: ThemeChoice;
  /** Language programs are shown in (C, Java or Python). */
  codeLang: 'c' | 'java' | 'python';
}

export const HISTORY_LIMIT = 20;

// ---------------------------------------------------------------------------
// Scene logic (the pure half of a SceneDefinition)
// ---------------------------------------------------------------------------

export interface SceneLogic<P = unknown, D = unknown> {
  id: SceneId;
  label: string;
  domain: Domain;
  /** Params shape; doubles as LLM output validation later. */
  schema: ZodType<P>;
  /** e.g. binary_search requires an array on the canvas. */
  requires?: SceneId[];
  validate(params: P, board: BoardState): Validation;
  /**
   * Turn validated intent params into the scene's full state, using what is
   * already on the board: a search copies the array's values, an edit applies
   * itself to them. The result is stored as the board's params.
   */
  resolve?(params: P, board: BoardState): P;
  buildSteps(params: P, board: BoardState): Step<D>[];
  rules: CommandRule[];
  /** Shown in the cheat sheet. */
  examples: string[];
}

// ---------------------------------------------------------------------------
// Replies out
// ---------------------------------------------------------------------------

export type Tone = 'info' | 'success' | 'warn';

export interface Reply {
  key: MessageKey;
  vars?: MessageVars;
  speak?: boolean;
  tone?: Tone;
}

export interface TTSProvider {
  speak(text: string, lang: LangCode): void;
  cancel(): void;
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

/** Resolved colour values, for renderers that need them outside CSS. */
export interface ThemeTokens {
  bg: string;
  dot: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  active: string;
  found: string;
  discard: string;
  error: string;
}
