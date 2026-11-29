import { create } from 'zustand';
import { NO_AI, type AiInfo } from '../providers/llm/understandClient';
import { load, save } from './persist';
import {
  HISTORY_LIMIT,
  SPEEDS,
  type Domain,
  type BoardState,
  type Intent,
  type LangCode,
  type Language,
  type MicState,
  type Reply,
  type SceneId,
  type Snapshot,
  type Speed,
  type Step,
  type ThemeChoice,
} from '../core/types';

/** What the caption bar shows. */
export interface CaptionState {
  /** Live transcript, shown grey while the user is speaking. */
  interim: string;
  /** The understood command or reply, shown bold. */
  reply: (Reply & { id: number; corrected?: string[] }) | null;
}

/**
 * One animation that was drawn: kept so it can be shown again exactly, from
 * its saved steps, without asking the language model again. Separate from
 * undo history: undo walks back the board; this is a list to pick from.
 */
export interface ReplayEntry {
  id: string;
  scene: SceneId;
  domain: Domain | null;
  /** What was drawn, as understood ("binary search for 12"). */
  label: string;
  /** What the teacher actually said. */
  said: string;
  at: number;
  params: Record<string, unknown>;
  steps: Step[];
}

/** Replays kept (and saved in the browser), newest first. */
export const REPLAY_LIMIT = 25;

export type BannerKind = 'micBlocked' | 'unsupportedBrowser' | 'network';

/** UI-only state that sits beside the BoardState contract. */
export interface UiState {
  /** Bumped on every new draw or replay, so renderers remount and rebuild. */
  buildNonce: number;
  /** 'forward': animate the build; 'instant': show the finished drawing (back, undo, redo). */
  motion: 'forward' | 'instant';
  caption: CaptionState;
  banner: BannerKind | null;
  zoom: number;
  title: string;
  /** Language of the last understood command, for the EN / HI / MIX badge. */
  lastLanguage: Language;
  cheatSheetOpen: boolean;
  /** Demo mode is playing the scripted flow. */
  demoRunning: boolean;
  /** The AI layer is working out what a sentence meant. */
  thinking: boolean;
  /** Long sorts: play only the end of each pass. */
  passesOnly: boolean;
  /** Which model (if any) understands free speech, as the server reports it. */
  ai: AiInfo;
  /** Animations drawn so far, newest first. */
  replays: ReplayEntry[];
  /** The replay list panel is open. */
  replaysOpen: boolean;
  /** The replay on the board right now, if it came from the list. */
  activeReplay: string | null;
}

export interface BoardActions {
  /** Draw a new scene. Snapshots the current board first so undo works. */
  setScene(scene: SceneId, params: Record<string, unknown>, steps: Step[]): void;
  setStep(index: number): void;
  next(): void;
  back(): void;
  replay(): void;
  play(): void;
  pause(): void;
  setSpeed(speed: Speed): void;
  slower(): void;
  faster(): void;
  setNarrate(on: boolean): void;
  setPending(pending: BoardState['pending']): void;
  pushHistory(): void;
  undo(): boolean;
  redo(): boolean;
  clear(): void;
  setMic(mic: MicState): void;
  setLang(lang: LangCode): void;
  setTheme(theme: ThemeChoice): void;
  setCodeLang(lang: BoardState['codeLang']): void;
  codeEditorOpen: boolean;
  toggleCodeEditor(open?: boolean): void;
  setInterim(text: string): void;
  showReply(reply: Reply, corrected?: string[]): void;
  clearReply(): void;
  setBanner(banner: BannerKind | null): void;
  setZoom(zoom: number): void;
  zoomBy(delta: number): void;
  setTitle(title: string): void;
  setLastLanguage(lang: Language): void;
  noteIntent(intent: Intent): void;
  toggleCheatSheet(open?: boolean): void;
  setAi(ai: AiInfo): void;
  setDemoRunning(on: boolean): void;
  setThinking(on: boolean): void;
  setPassesOnly(on: boolean): void;
  /** Jump to the last step (the result). */
  toEnd(): void;
  /** Remember an animation that was just drawn. */
  addReplay(entry: Omit<ReplayEntry, 'id' | 'at'> & { at?: number }): void;
  /** Show a remembered animation again: from the start, or straight to its result. */
  playReplay(id: string, from: 'start' | 'end'): void;
  removeReplay(id: string): void;
  clearReplays(): void;
  toggleReplays(open?: boolean): void;
  /** Show a project: its title, its replays and the board as it was left (finished drawing). */
  resetForProject(p: { title: string; replays: ReplayEntry[]; board: Snapshot | null }): void;
  /** Going home: stop playing and close the side panels. */
  leaveBoard(): void;
}

export type BoardStore = BoardState & UiState & BoardActions;

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

let replyId = 0;

function snapshotOf(s: BoardState): Snapshot {
  return { scene: s.scene, params: s.params, steps: s.steps, stepIndex: s.stepIndex };
}

function withHistory(history: Snapshot[], snap: Snapshot): Snapshot[] {
  const next = [...history, snap];
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
}

export function initialBoardState(): BoardState & UiState {
  return {
    scene: null,
    params: {},
    steps: [],
    stepIndex: 0,
    playing: false,
    speed: 1,
    narrate: false,
    pending: null,
    history: [],
    future: [],
    mic: 'off',
    lang: 'en-IN',
    theme: 'system',
    codeLang: 'java',
    caption: { interim: '', reply: null },
    buildNonce: 0,
    motion: 'forward',
    banner: null,
    zoom: 1,
    title: '',
    lastLanguage: 'en',
    cheatSheetOpen: false,
    ai: NO_AI,
    demoRunning: false,
    thinking: false,
    passesOnly: false,
    replays: [],
    replaysOpen: false,
    activeReplay: null,
  };
}

const SPEED_KEY = 'boardbol.speed';
const CODE_LANG_KEY = 'boardbol.codeLang';
const isCodeLang = (v: unknown): v is BoardState['codeLang'] => v === 'c' || v === 'java' || v === 'python';
const isSpeed = (v: unknown): v is Speed => SPEEDS.includes(v as Speed);


let replaySeq = 0;

export const useBoard = create<BoardStore>()((set, get) => ({
  ...initialBoardState(),
  // A teacher's chosen speed and past animations survive a reload.
  speed: load(SPEED_KEY, 1 as Speed, isSpeed),
  codeLang: load(CODE_LANG_KEY, 'java' as BoardState['codeLang'], isCodeLang),

  setScene(scene, params, steps) {
    get().pushHistory();
    set((st) => ({
      scene,
      params,
      steps,
      stepIndex: 0,
      playing: steps.length > 1,
      motion: 'forward',
      buildNonce: st.buildNonce + 1,
      activeReplay: null,
    }));
  },

  addReplay(entry) {
    replaySeq += 1;
    const full: ReplayEntry = { ...entry, at: entry.at ?? Date.now(), id: `${Date.now().toString(36)}-${replaySeq}` };
    set({ replays: [full, ...get().replays].slice(0, REPLAY_LIMIT) });
  },

  playReplay(id, from) {
    const entry = get().replays.find((r) => r.id === id);
    if (!entry) return;
    get().pushHistory();
    const last = Math.max(0, entry.steps.length - 1);
    set((st) => ({
      scene: entry.scene,
      params: entry.params,
      steps: entry.steps,
      stepIndex: from === 'end' ? last : 0,
      playing: from === 'start' && entry.steps.length > 1,
      motion: from === 'end' ? 'instant' : 'forward',
      buildNonce: st.buildNonce + 1,
      pending: null,
      activeReplay: id,
    }));
  },

  removeReplay(id) {
    set({ replays: get().replays.filter((r) => r.id !== id) });
  },

  clearReplays() {
    set({ replays: [], activeReplay: null });
  },

  resetForProject({ title, replays, board }) {
    set((st) => ({
      title,
      replays,
      scene: board?.scene ?? null,
      params: board?.params ?? {},
      steps: board?.steps ?? [],
      stepIndex: board ? Math.min(board.stepIndex, Math.max(0, board.steps.length - 1)) : 0,
      playing: false,
      motion: 'instant',
      buildNonce: st.buildNonce + 1,
      history: [],
      future: [],
      pending: null,
      activeReplay: null,
      caption: { interim: '', reply: null },
      replaysOpen: false,
      codeEditorOpen: false,
      cheatSheetOpen: false,
      zoom: 1,
    }));
  },

  leaveBoard() {
    set({ playing: false, replaysOpen: false, codeEditorOpen: false, cheatSheetOpen: false, caption: { interim: '', reply: null }, pending: null });
  },

  toggleReplays(open) {
    set((st) => ({ replaysOpen: open ?? !st.replaysOpen }));
  },

  setStep(index) {
    const { steps } = get();
    if (steps.length === 0) return;
    const target = clamp(index, 0, steps.length - 1);
    set({ stepIndex: target, motion: target > get().stepIndex ? 'forward' : 'instant' });
  },

  next() {
    const { stepIndex, steps, passesOnly } = get();
    if (stepIndex >= steps.length - 1) {
      set({ playing: false });
      return;
    }
    let target = stepIndex + 1;
    // "Show only passes": skip detail steps (steps without a level are always shown).
    if (passesOnly) {
      while (target < steps.length - 1 && steps[target]?.level === 'detail') target++;
    }
    set({ stepIndex: target, motion: 'forward' });
  },

  toEnd() {
    const { steps } = get();
    if (steps.length === 0) return;
    set({ stepIndex: steps.length - 1, playing: false, motion: 'forward' });
  },

  setPassesOnly(passesOnly) {
    set({ passesOnly });
  },

  back() {
    const { stepIndex } = get();
    set({ stepIndex: Math.max(0, stepIndex - 1), playing: false, motion: 'instant' });
  },

  replay() {
    const { steps } = get();
    if (steps.length === 0) return;
    set((st) => ({
      stepIndex: 0,
      playing: steps.length > 1,
      motion: 'forward',
      buildNonce: st.buildNonce + 1,
    }));
  },

  play() {
    const { steps, stepIndex } = get();
    if (steps.length < 2) return;
    // Playing from the last step starts again from the top.
    if (stepIndex >= steps.length - 1) {
      get().replay();
      return;
    }
    set({ playing: true });
  },

  pause() {
    set({ playing: false });
  },

  setSpeed(speed) {
    set({ speed });
    save(SPEED_KEY, speed);
  },

  slower() {
    const i = SPEEDS.indexOf(get().speed);
    get().setSpeed(SPEEDS[Math.max(0, i - 1)] ?? 0.25);
  },

  faster() {
    const i = SPEEDS.indexOf(get().speed);
    get().setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)] ?? 2);
  },

  setNarrate(on) {
    set({ narrate: on });
  },

  setPending(pending) {
    set({ pending });
  },

  pushHistory() {
    const s = get();
    // An empty board with no history has nothing worth restoring.
    if (s.scene === null && s.history.length === 0) {
      set({ future: [] });
      return;
    }
    set({ history: withHistory(s.history, snapshotOf(s)), future: [] });
  },

  undo() {
    const s = get();
    const prev = s.history[s.history.length - 1];
    if (!prev) return false;
    set({
      ...prev,
      playing: false,
      motion: 'instant',
      buildNonce: s.buildNonce + 1,
      history: s.history.slice(0, -1),
      future: [snapshotOf(s), ...s.future].slice(0, HISTORY_LIMIT),
    });
    return true;
  },

  redo() {
    const s = get();
    const [nextSnap, ...rest] = s.future;
    if (!nextSnap) return false;
    set({
      ...nextSnap,
      playing: false,
      motion: 'instant',
      buildNonce: s.buildNonce + 1,
      history: withHistory(s.history, snapshotOf(s)),
      future: rest,
    });
    return true;
  },

  clear() {
    const s = get();
    if (s.scene === null) return;
    s.pushHistory();
    set({ scene: null, params: {}, steps: [], stepIndex: 0, playing: false, pending: null });
  },

  setMic(mic) {
    set({ mic });
  },

  setLang(lang) {
    set({ lang });
  },

  setTheme(theme) {
    set({ theme });
  },

  setCodeLang(codeLang) {
    set({ codeLang });
    save(CODE_LANG_KEY, codeLang);
  },

  codeEditorOpen: false,

  toggleCodeEditor(open) {
    set((st) => ({ codeEditorOpen: open ?? !st.codeEditorOpen }));
  },

  setInterim(text) {
    set((s) => ({ caption: { ...s.caption, interim: text } }));
  },

  showReply(reply, corrected) {
    replyId += 1;
    set({ caption: { interim: '', reply: { ...reply, id: replyId, corrected } } });
  },

  clearReply() {
    set((s) => ({ caption: { ...s.caption, reply: null } }));
  },

  setBanner(banner) {
    set({ banner });
  },

  setZoom(zoom) {
    set({ zoom: clamp(Math.round(zoom * 100) / 100, ZOOM_MIN, ZOOM_MAX) });
  },

  zoomBy(delta) {
    get().setZoom(get().zoom + delta);
  },

  setTitle(title) {
    set({ title: title.slice(0, 60) });
  },

  setLastLanguage(lang) {
    set({ lastLanguage: lang });
  },

  noteIntent(intent) {
    set({ lastLanguage: intent.language });
  },

  toggleCheatSheet(open) {
    set((s) => ({ cheatSheetOpen: open ?? !s.cheatSheetOpen }));
  },

  setAi(ai) {
    set({ ai });
  },

  setDemoRunning(demoRunning) {
    set({ demoRunning });
  },

  setThinking(thinking) {
    set({ thinking });
  },
}));

/** Reset to a clean board. For tests and "Board, clear everything". */
export function resetBoard(): void {
  useBoard.setState(initialBoardState());
}
