/**
 * Projects: each board a teacher makes, kept in this browser. A project holds
 * its title, its Replays list and the last thing drawn, so opening it again
 * shows the board as it was left. The home dashboard lists them.
 *
 * Storage: an index of small cards ("boardbol.projects.v1") plus one entry per
 * project ("boardbol.project.<id>") with the heavier replay steps. If the
 * browser's storage is full, the oldest replays of that project are dropped.
 */
import { create } from 'zustand';
import type { Domain, SceneId, Snapshot } from '../core/types';
import { useBoard, type ReplayEntry } from './board';
import { load, save } from './persist';

export interface ProjectMeta {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  /** What was last on the board, for the card. */
  scene: SceneId | null;
  domain: Domain | null;
  label: string;
  /** Animations made in this project. */
  count: number;
  /** Pinned to the sidebar's Starred list. */
  starred?: boolean;
}

interface ProjectData {
  replays: ReplayEntry[];
  board: Snapshot | null;
}

/** landing: the public front page; home: the projects dashboard; board: one project. */
export type View = 'landing' | 'home' | 'board';

interface ProjectsState {
  projects: ProjectMeta[];
  currentId: string | null;
  view: View;
  create(title?: string): string;
  open(id: string): void;
  goHome(): void;
  /** Open the dashboard from the landing page. */
  showApp(): void;
  showLanding(): void;
  rename(id: string, title: string): void;
  remove(id: string): void;
  toggleStar(id: string): void;
  /** The saved board of a project (for the card's preview). */
  peek(id: string): Snapshot | null;
}

const INDEX_KEY = 'boardbol.projects.v1';
const dataKey = (id: string) => `boardbol.project.${id}`;
const LEGACY_REPLAYS = 'boardbol.replays.v1';

const isIndex = (v: unknown): v is ProjectMeta[] => Array.isArray(v) && v.every((p) => p && typeof p.id === 'string');
const isData = (v: unknown): v is ProjectData => !!v && Array.isArray((v as ProjectData).replays);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function saveData(id: string, data: ProjectData): void {
  // Full storage: drop the oldest replays until it fits.
  for (let n = data.replays.length; n >= 0; n -= 3) {
    if (save(dataKey(id), { ...data, replays: data.replays.slice(0, n) })) return;
  }
  save(dataKey(id), { replays: [], board: null });
}

/** Boards made before projects existed become a first project, so nothing is lost. */
function migrate(): ProjectMeta[] {
  const index = load(INDEX_KEY, [] as ProjectMeta[], isIndex);
  if (index.length) return index;
  const legacy = load(LEGACY_REPLAYS, [] as ReplayEntry[], (v): v is ReplayEntry[] => Array.isArray(v));
  if (!legacy.length) return [];
  const id = newId();
  const first = legacy[0] as ReplayEntry;
  const meta: ProjectMeta = { id, title: 'My first board', createdAt: legacy[legacy.length - 1]?.at ?? Date.now(), updatedAt: first.at, scene: first.scene, domain: first.domain, label: first.label, count: legacy.length };
  saveData(id, { replays: legacy, board: { scene: first.scene, params: first.params, steps: first.steps, stepIndex: Math.max(0, first.steps.length - 1) } });
  save(INDEX_KEY, [meta]);
  return [meta];
}

export const useProjects = create<ProjectsState>()((set, get) => ({
  projects: migrate().sort((a, b) => b.updatedAt - a.updatedAt),
  currentId: null,
  view: 'landing',

  create(title) {
    const id = newId();
    const now = Date.now();
    const n = get().projects.length + 1;
    const meta: ProjectMeta = { id, title: title ?? `Untitled board ${n}`, createdAt: now, updatedAt: now, scene: null, domain: null, label: '', count: 0 };
    const projects = [meta, ...get().projects];
    set({ projects });
    save(INDEX_KEY, projects);
    saveData(id, { replays: [], board: null });
    get().open(id);
    return id;
  },

  open(id) {
    const meta = get().projects.find((p) => p.id === id);
    if (!meta) return;
    const data = load(dataKey(id), { replays: [], board: null } as ProjectData, isData);
    const board = useBoard.getState();
    board.resetForProject({ title: meta.title, replays: data.replays, board: data.board });
    set({ currentId: id, view: 'board' });
    setHash(`#/p/${id}`);
  },

  goHome() {
    flush();
    useBoard.getState().leaveBoard();
    set({ currentId: null, view: 'home' });
    setHash('#/app');
  },

  showApp() {
    set({ view: 'home' });
    setHash('#/app');
  },

  showLanding() {
    if (get().currentId) flush();
    useBoard.getState().leaveBoard();
    set({ currentId: null, view: 'landing' });
    setHash('#/');
  },

  rename(id, title) {
    const projects = get().projects.map((p) => (p.id === id ? { ...p, title: title || p.title, updatedAt: Date.now() } : p));
    set({ projects });
    save(INDEX_KEY, projects);
    if (get().currentId === id && useBoard.getState().title !== title) useBoard.getState().setTitle(title);
  },

  remove(id) {
    const projects = get().projects.filter((p) => p.id !== id);
    set({ projects });
    save(INDEX_KEY, projects);
    try {
      globalThis.localStorage?.removeItem(dataKey(id));
    } catch {
      /* storage blocked: nothing to remove */
    }
  },

  toggleStar(id) {
    const projects = get().projects.map((p) => (p.id === id ? { ...p, starred: !p.starred } : p));
    set({ projects });
    save(INDEX_KEY, projects);
  },

  peek(id) {
    return load(dataKey(id), { replays: [], board: null } as ProjectData, isData).board;
  },
}));

function setHash(hash: string): void {
  if (typeof window === 'undefined' || window.location.hash === hash) return;
  window.history.pushState(null, '', hash);
}

/** Save the open project now: its replays, last board and card. */
export function flush(): void {
  const { currentId, projects } = useProjects.getState();
  if (!currentId) return;
  const b = useBoard.getState();
  const board: Snapshot | null = b.scene ? { scene: b.scene, params: b.params, steps: b.steps, stepIndex: b.stepIndex } : null;
  saveData(currentId, { replays: b.replays, board });
  const latest = b.replays[0];
  const next = projects.map((p) =>
    p.id === currentId
      ? {
          ...p,
          title: b.title || p.title,
          updatedAt: Math.max(p.updatedAt, latest?.at ?? 0),
          scene: b.scene,
          domain: latest?.domain ?? p.domain,
          label: latest?.label ?? p.label,
          count: b.replays.length,
        }
      : p,
  );
  next.sort((a, c) => c.updatedAt - a.updatedAt);
  useProjects.setState({ projects: next });
  save(INDEX_KEY, next);
}

/** Keep the open project saved as the board changes (a new drawing, a rename). */
let timer: ReturnType<typeof setTimeout> | undefined;
useBoard.subscribe((s, prev) => {
  if (!useProjects.getState().currentId) return;
  if (s.replays === prev.replays && s.title === prev.title && s.scene === prev.scene && s.steps === prev.steps) return;
  globalThis.clearTimeout(timer);
  timer = globalThis.setTimeout(flush, 400);
});

/** "#/p/<id>" opens a project, "#/app" the dashboard, anything else the landing page. Back/forward follow it. */
export function syncFromHash(): void {
  if (typeof window === 'undefined') return;
  const hash = window.location.hash;
  const m = /^#\/p\/([\w]+)$/.exec(hash);
  const { currentId, view } = useProjects.getState();
  if (m && m[1] && useProjects.getState().projects.some((p) => p.id === m[1])) {
    if (currentId !== m[1] || view !== 'board') useProjects.getState().open(m[1]);
    return;
  }
  const want: View = hash === '#/app' || (m && m[1]) ? 'home' : 'landing';
  if (view === want) return;
  if (currentId) flush();
  useBoard.getState().leaveBoard();
  useProjects.setState({ currentId: null, view: want });
}
