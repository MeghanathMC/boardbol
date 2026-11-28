import { create } from 'zustand';
import {
  HISTORY_LIMIT,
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
  /** Whether the optional Claude fallback has a key on the server. */
  aiStatus: 'unknown' | 'ready' | 'key not set';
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
  setAiStatus(status: UiState['aiStatus']): void;
  setDemoRunning(on: boolean): void;
  setThinking(on: boolean): void;
  setPassesOnly(on: boolean): void;
  /** Jump to the last step (the result). */
  toEnd(): void;
}

export type BoardStore = BoardState & UiState & BoardActions;

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
const SPEEDS: Speed[] = [0.5, 1, 2];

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
    caption: { interim: '', reply: null },
    buildNonce: 0,
    motion: 'forward',
    banner: null,
    zoom: 1,
    title: '',
    lastLanguage: 'en',
    cheatSheetOpen: false,
    aiStatus: 'unknown',
    demoRunning: false,
    thinking: false,
    passesOnly: false,
  };
}

export const useBoard = create<BoardStore>()((set, get) => ({
  ...initialBoardState(),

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
    }));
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
  },

  slower() {
    const i = SPEEDS.indexOf(get().speed);
    set({ speed: SPEEDS[Math.max(0, i - 1)] ?? 0.5 });
  },

  faster() {
    const i = SPEEDS.indexOf(get().speed);
    set({ speed: SPEEDS[Math.min(SPEEDS.length - 1, i + 1)] ?? 2 });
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

  setAiStatus(aiStatus) {
    set({ aiStatus });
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
