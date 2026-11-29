/**
 * Contracts and helpers for the AI understanding layer (Claude-first).
 * Pure: no React, no browser. The provider that calls the server lives in
 * providers/llm/; the pipeline decides when to use it.
 */
import type { BoardState, Intent, Language } from './types';

/** One recent exchange, so follow-ups like "add some numbers" have context. */
export interface Turn {
  said: string;
  did: string;
}

export interface UnderstandRequest {
  /** What the speech engine heard (best first, up to 3), wake word removed. */
  alternatives: string[];
  board: BoardContext;
  history: Turn[];
}

export interface BoardUnderstanding {
  /** false: the teacher was talking to the class, not the board. */
  forBoard: boolean;
  actions: Intent[];
  /** A short caption from the model, already in the teacher's language. */
  reply: string | null;
  language: Language;
}

export interface Understander {
  /** True when the server has a model ready, so the AI layer is worth calling. */
  isEnabled(): boolean;
  /**
   * 'first': every sentence goes to the model (Claude: fast).
   * 'fallback': rules answer first; the model is asked only when they can't
   * (local Ollama models: slower).
   */
  mode(): 'first' | 'fallback';
  /** null on any failure: the pipeline then falls back to the rule parser. */
  understand(req: UnderstandRequest): Promise<BoardUnderstanding | null>;
}

/** What the model needs to know about the board, kept small. */
export interface BoardContext {
  scene: BoardState['scene'];
  array?: { values: (number | null)[]; sorted: boolean; colours?: Record<number, string> };
  search?: { method: 'binary' | 'linear'; target: unknown };
  linkedList?: number[];
  triangle?: unknown;
  sort?: { algorithm: unknown };
  graph?: { nodes: string[]; edges: string[]; lastRun?: unknown };
  projectile?: { speed: unknown; angle: unknown };
  atom?: { element: unknown };
  /** The program on the board: which built-in one, its numbers, the language shown. */
  code?: { template: unknown; from: unknown; to: unknown; lang: unknown; typed: boolean };
  step?: string;
  playing: boolean;
  speed: BoardState['speed'];
  explaining: boolean;
  waitingFor?: string[];
}

const ARRAY_SCENES = new Set(['array', 'binary_search', 'linear_search', 'sort']);

export function buildBoardContext(board: BoardState): BoardContext {
  const ctx: BoardContext = {
    scene: board.scene,
    playing: board.playing,
    speed: board.speed,
    explaining: board.narrate,
  };
  const p = board.params;
  if (board.scene && ARRAY_SCENES.has(board.scene) && Array.isArray(p.values)) {
    const values = p.values as (number | null)[];
    const sorted = values.every((v, i) => v !== null && (i === 0 || (values[i - 1] as number) <= v));
    const colours = p.colours as Record<number, string> | undefined;
    ctx.array = { values, sorted, ...(colours && Object.keys(colours).length ? { colours } : {}) };
  }
  if (board.scene === 'binary_search' || board.scene === 'linear_search') {
    ctx.search = { method: board.scene === 'binary_search' ? 'binary' : 'linear', target: p.target };
  }
  if (board.scene === 'linked_list' && Array.isArray(p.values)) ctx.linkedList = p.values as number[];
  if (board.scene === 'right_triangle') ctx.triangle = p.sides;
  if (board.scene === 'sort') ctx.sort = { algorithm: p.algorithm };
  if (board.scene === 'graph' && p.graph) {
    const g = p.graph as { nodes: { id: string }[]; edges: { from: string; to: string; w: number }[] };
    ctx.graph = {
      nodes: g.nodes.map((n) => n.id),
      edges: g.edges.map((e) => `${e.from}-${e.to} ${e.w}`),
      ...(p.algorithm ? { lastRun: { algorithm: p.algorithm, from: p.start, to: p.end } } : {}),
    };
  }
  if (board.scene === 'projectile') ctx.projectile = { speed: p.speed, angle: p.angle };
  if (board.scene === 'atom') ctx.atom = { element: p.element };
  if (board.scene === 'code') ctx.code = { template: p.template ?? null, from: p.from ?? null, to: p.to ?? null, lang: p.display ?? null, typed: typeof p.source === 'string' };
  if (board.steps.length > 1) ctx.step = `${board.stepIndex + 1} of ${board.steps.length}`;
  if (board.pending) ctx.waitingFor = board.pending.missing;
  return ctx;
}

/** One line describing what an intent did, for the history the model sees. */
export function describeIntent(i: Intent): string {
  const what = i.control ?? i.scene ?? '';
  const params = Object.keys(i.params).length ? ` ${JSON.stringify(i.params)}` : '';
  return `${i.action} ${what}${params}`.trim().slice(0, 160);
}

export const HISTORY_TURNS = 6;

/**
 * Does a sentence look like a request to the board? Used in 'fallback' mode,
 * so a slow local model isn't asked about every sentence of teaching talk.
 */
const REQUEST_WORDS =
  /\b(?:make|create|draw|show|build|give|put|add|fill|insert|remove|delete|change|replace|colour|color|sort|search|find|look|run|try|start|throw|launch|kick|plot|explain|visuali[sz]e|demonstrate|again|redo|undo|array|list|node|graph|path|route|bfs|dfs|dijkstra|triangle|ball|projectile|atom|element|electron|structure|numbers?|banao|dikhao|dhoond\w*|karo|daalo)\b/;

export function looksLikeRequest(text: string): boolean {
  return REQUEST_WORDS.test(text.toLowerCase());
}
