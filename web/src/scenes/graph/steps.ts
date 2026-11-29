/** Graph scene: draw a weighted graph, then run BFS or Dijkstra on it. Pure. */
import { z } from 'zod';
import type { BoardState, Reply, Step, Validation } from '../../core/types';

export interface GraphNode {
  id: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  w: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type GraphAlgorithm = 'bfs' | 'dijkstra';

export const MAX_NODES = 8;
export const MAX_EDGES = 14;

/**
 * The built-in graph. Weights are chosen so the shortest path from A to F
 * (A→C→B→D→E→F, 13) is not the one with the fewest hops (A→B→D→F, 15):
 * the point Dijkstra is taught to make.
 */
export const SAMPLE_GRAPH: GraphData = {
  nodes: [
    { id: 'A', x: 120, y: 320 },
    { id: 'B', x: 310, y: 150 },
    { id: 'C', x: 310, y: 490 },
    { id: 'D', x: 530, y: 150 },
    { id: 'E', x: 530, y: 490 },
    { id: 'F', x: 720, y: 320 },
  ],
  edges: [
    { from: 'A', to: 'B', w: 4 },
    { from: 'A', to: 'C', w: 2 },
    { from: 'B', to: 'C', w: 1 },
    { from: 'B', to: 'D', w: 5 },
    { from: 'C', to: 'D', w: 8 },
    { from: 'C', to: 'E', w: 10 },
    { from: 'D', to: 'E', w: 2 },
    { from: 'D', to: 'F', w: 6 },
    { from: 'E', to: 'F', w: 3 },
  ],
};

export const edgeKey = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Lay out a custom graph's nodes on a circle, in label order. */
export function graphFromEdges(edges: GraphEdge[]): GraphData {
  const ids = [...new Set(edges.flatMap((e) => [e.from, e.to]))].sort();
  const cx = 420;
  const cy = 320;
  const r = 240;
  const nodes = ids.map((id, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / ids.length;
    return { id, x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)) };
  });
  return { nodes, edges: edges.map((e) => ({ ...e })) };
}

/** Neighbours in label order, so traversals are predictable for a class. */
export function neighbours(g: GraphData, id: string): { id: string; w: number }[] {
  return g.edges
    .filter((e) => e.from === id || e.to === id)
    .map((e) => ({ id: e.from === id ? e.to : e.from, w: e.w }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

// ---------------------------------------------------------------------------
// Frames
// ---------------------------------------------------------------------------

export type NodeState = 'queued' | 'current' | 'done' | 'path';
export type EdgeState = 'active' | 'tree' | 'path';

export interface DistRow {
  node: string;
  dist: number | null;
  prev: string | null;
  changed?: boolean;
}

export interface GraphFrame {
  graph: GraphData;
  /** First frame of a freshly drawn graph: nodes and edges build in. */
  build: boolean;
  nodes: Record<string, NodeState>;
  edges: Record<string, EdgeState>;
  start?: string;
  target?: string;
  panel:
    | { kind: 'none' }
    | { kind: 'queue'; queue: string[]; order: string[] }
    | { kind: 'dist'; rows: DistRow[] };
}

export interface GraphStepData {
  frame: GraphFrame;
}

const NODE_BUILD_S = 0.25;

/** Steps for drawing the graph itself (or none if it's already on the board). */
function drawFrame(graph: GraphData): GraphFrame {
  return { graph, build: true, nodes: {}, edges: {}, panel: { kind: 'none' } };
}

export function drawHold(graph: GraphData): number {
  return Math.round((graph.nodes.length * NODE_BUILD_S + graph.edges.length * 0.12 + 0.8) * 1000);
}

type Emit = (frame: Omit<GraphFrame, 'graph' | 'build'>, captionKey: string, vars?: Step['captionVars'], extra?: { reply?: Reply; holdMs?: number }) => void;

function recorder(graph: GraphData) {
  const steps: Step<GraphStepData>[] = [];
  const emit: Emit = (frame, captionKey, vars, extra = {}) => {
    steps.push({
      id: `graph.${steps.length}`,
      data: { frame: { ...frame, graph, build: false } },
      captionKey,
      captionVars: vars,
      holdMs: extra.holdMs ?? 1300,
      reply: extra.reply,
    });
  };
  return { steps, emit };
}

export function bfsSteps(graph: GraphData, start: string): Step<GraphStepData>[] {
  const { steps, emit } = recorder(graph);
  const nodes: Record<string, NodeState> = {};
  const edges: Record<string, EdgeState> = {};
  const visited = new Set([start]);
  const queue = [start];
  const order: string[] = [];
  nodes[start] = 'queued';
  const snap = (active?: string) => ({
    nodes: { ...nodes },
    edges: active ? { ...edges, [active]: 'active' as EdgeState } : { ...edges },
    start,
    panel: { kind: 'queue' as const, queue: [...queue], order: [...order] },
  });

  emit(snap(), 'bfs.start', { start });
  while (queue.length) {
    const u = queue.shift() as string;
    nodes[u] = 'current';
    emit(snap(), 'bfs.visit', { node: u });
    for (const { id: v } of neighbours(graph, u)) {
      const key = edgeKey(u, v);
      if (visited.has(v)) continue;
      visited.add(v);
      queue.push(v);
      nodes[v] = 'queued';
      edges[key] = 'tree';
      emit(snap(key), 'bfs.enqueue', { node: v, from: u }, { holdMs: 1000 });
    }
    nodes[u] = 'done';
    order.push(u);
  }
  const vars = { start, order: order.join(' → ') };
  emit(snap(), 'bfs.done', vars, { reply: { key: 'bfs.done', vars, tone: 'success' }, holdMs: 1800 });
  return steps;
}

export interface DijkstraResult {
  dist: Record<string, number>;
  prev: Record<string, string | null>;
  path: string[] | null;
}

/** Plain Dijkstra, also used by the tests as the reference answer. */
export function dijkstra(graph: GraphData, start: string, target?: string): DijkstraResult {
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  for (const n of graph.nodes) {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  }
  dist[start] = 0;
  const done = new Set<string>();
  while (done.size < graph.nodes.length) {
    const u = graph.nodes
      .map((n) => n.id)
      .filter((id) => !done.has(id))
      .reduce<string | null>((best, id) => (best === null || (dist[id] as number) < (dist[best] as number) ? id : best), null);
    if (u === null || dist[u] === Infinity) break;
    done.add(u);
    for (const { id: v, w } of neighbours(graph, u)) {
      if (!done.has(v) && (dist[u] as number) + w < (dist[v] as number)) {
        dist[v] = (dist[u] as number) + w;
        prev[v] = u;
      }
    }
  }
  let path: string[] | null = null;
  if (target && dist[target] !== Infinity) {
    path = [];
    for (let at: string | null = target; at; at = prev[at] ?? null) path.unshift(at);
  }
  return { dist, prev, path };
}

export function dijkstraSteps(graph: GraphData, start: string, target?: string): Step<GraphStepData>[] {
  const { steps, emit } = recorder(graph);
  const nodes: Record<string, NodeState> = {};
  const edges: Record<string, EdgeState> = {};
  const dist: Record<string, number | null> = {};
  const prev: Record<string, string | null> = {};
  for (const n of graph.nodes) {
    dist[n.id] = null; // ∞
    prev[n.id] = null;
  }
  dist[start] = 0;
  const done = new Set<string>();
  const rows = (changed?: string): DistRow[] =>
    graph.nodes.map((n) => ({ node: n.id, dist: dist[n.id] ?? null, prev: prev[n.id] ?? null, changed: n.id === changed }));
  const snap = (active?: string, changed?: string) => ({
    nodes: { ...nodes },
    edges: active ? { ...edges, [active]: 'active' as EdgeState } : { ...edges },
    start,
    target,
    panel: { kind: 'dist' as const, rows: rows(changed) },
  });

  emit(snap(), target ? 'dij.start' : 'dij.startAll', { start, target: target ?? '' }, { holdMs: 1500 });

  while (done.size < graph.nodes.length) {
    let u: string | null = null;
    for (const n of graph.nodes) {
      const d = dist[n.id];
      if (done.has(n.id) || d === null || d === undefined) continue;
      if (u === null || d < (dist[u] as number)) u = n.id;
    }
    if (u === null) break;
    const du = dist[u] as number;
    nodes[u] = 'current';
    emit(snap(), 'dij.pick', { node: u, dist: du });
    if (u === target) {
      nodes[u] = 'done';
      done.add(u);
      break;
    }
    for (const { id: v, w } of neighbours(graph, u)) {
      if (done.has(v)) continue;
      const key = edgeKey(u, v);
      const old = dist[v];
      const nd = du + w;
      if (old === null || old === undefined || nd < old) {
        dist[v] = nd;
        prev[v] = u;
        if (nodes[v] !== 'current') nodes[v] = 'queued';
        emit(snap(key, v), 'dij.relax', { from: u, node: v, old: old ?? '∞', next: nd, w }, { holdMs: 1200 });
      } else {
        emit(snap(key), 'dij.keep', { from: u, node: v, via: nd, old }, { holdMs: 1000 });
      }
    }
    nodes[u] = 'done';
    done.add(u);
  }

  if (!target) {
    const list = graph.nodes.map((n) => `${n.id}=${dist[n.id] ?? '∞'}`).join(', ');
    const vars = { start, list };
    emit(snap(), 'dij.doneAll', vars, { reply: { key: 'dij.doneAll', vars, tone: 'success' }, holdMs: 1800 });
    return steps;
  }

  if (dist[target] === null || dist[target] === undefined) {
    const vars = { start, target };
    emit(snap(), 'dij.unreachable', vars, { reply: { key: 'dij.unreachable', vars, tone: 'warn' } });
    return steps;
  }

  const path: string[] = [];
  for (let at: string | null = target; at; at = prev[at] ?? null) path.unshift(at);
  for (let i = 0; i < path.length; i++) {
    nodes[path[i] as string] = 'path';
    if (i > 0) edges[edgeKey(path[i - 1] as string, path[i] as string)] = 'path';
  }
  const vars = { start, target, path: path.join(' → '), dist: dist[target] as number, hops: path.length - 1 };
  emit(snap(), 'dij.path', vars, { reply: { key: 'dij.path', vars, tone: 'success' }, holdMs: 2200 });
  return steps;
}

// ---------------------------------------------------------------------------
// Scene logic
// ---------------------------------------------------------------------------

export const graphSchema = z
  .object({
    algorithm: z.enum(['bfs', 'dijkstra']).optional(),
    start: z.string().optional(),
    end: z.string().optional(),
    edges: z.array(z.object({ from: z.string(), to: z.string(), w: z.number() })).optional(),
  })
  .passthrough();

export interface GraphParams {
  algorithm?: GraphAlgorithm;
  start?: string;
  end?: string;
  /** A custom graph from the sentence ("A to B 4, B to C 2 ..."). */
  edges?: GraphEdge[];
  /** Resolved: the graph to show. */
  graph?: GraphData;
  /** Resolved: draw the graph first (it wasn't on the board). */
  drawFirst?: boolean;
}

const boardGraph = (board: BoardState): GraphData | null =>
  board.scene === 'graph' && board.params.graph ? (board.params.graph as GraphData) : null;

const label = (s?: string) => s?.trim().toUpperCase();

function chooseGraph(p: GraphParams, board: BoardState): { graph: GraphData; fresh: boolean } {
  if (p.edges?.length) return { graph: graphFromEdges(p.edges.map((e) => ({ from: label(e.from) as string, to: label(e.to) as string, w: e.w }))), fresh: true };
  const onBoard = boardGraph(board);
  // Running an algorithm reuses the graph on the board; "make a graph" draws a fresh one.
  if (onBoard && p.algorithm) return { graph: onBoard, fresh: false };
  return { graph: SAMPLE_GRAPH, fresh: true };
}

export function validateGraph(p: GraphParams, board: BoardState): Validation {
  if (p.edges?.length) {
    if (p.edges.length > MAX_EDGES) return { ok: false, errorKey: 'graphTooBig', vars: { nodes: MAX_NODES } };
    if (p.edges.some((e) => !(e.w > 0))) return { ok: false, errorKey: 'graphWeights' };
    const ids = new Set(p.edges.flatMap((e) => [label(e.from), label(e.to)]));
    if (ids.size > MAX_NODES) return { ok: false, errorKey: 'graphTooBig', vars: { nodes: MAX_NODES } };
  }
  if (!p.algorithm) return { ok: true };
  const { graph } = chooseGraph(p, board);
  const ids = new Set(graph.nodes.map((n) => n.id));
  const start = label(p.start);
  if (!start) return { ok: false, missing: ['start'], errorKey: 'graphAskStart' };
  if (!ids.has(start)) return { ok: false, errorKey: 'graphNoNode', vars: { node: start } };
  const end = label(p.end);
  if (end && !ids.has(end)) return { ok: false, errorKey: 'graphNoNode', vars: { node: end } };
  return { ok: true };
}

/**
 * "Shortest path from A to F", then "now from B": a follow-up on the same graph
 * that only names a new start keeps the last destination (B to F), whoever
 * understood the sentence (rules, Claude, Gemini, Qwen…).
 */
function carriedEnd(p: GraphParams, board: BoardState, start: string | undefined, fresh: boolean): string | undefined {
  if (p.end || fresh || p.algorithm !== 'dijkstra' || board.scene !== 'graph') return undefined;
  const last = board.params as Partial<GraphParams>;
  const end = last.algorithm === 'dijkstra' ? label(last.end) : undefined;
  return end && end !== start ? end : undefined;
}

export function resolveGraph(p: GraphParams, board: BoardState): GraphParams {
  const { graph, fresh } = chooseGraph(p, board);
  const start = label(p.start);
  return {
    algorithm: p.algorithm,
    start,
    end: label(p.end) ?? carriedEnd(p, board, start, fresh),
    graph,
    drawFirst: fresh || !p.algorithm,
  };
}

export function buildGraphSteps(p: GraphParams): Step<GraphStepData>[] {
  const graph = p.graph ?? SAMPLE_GRAPH;
  const steps: Step<GraphStepData>[] = [];
  if (p.drawFirst) {
    const vars = { nodes: graph.nodes.length, edges: graph.edges.length };
    steps.push({
      id: 'graph.draw',
      data: { frame: drawFrame(graph) },
      captionKey: 'graph.drawn',
      captionVars: vars,
      holdMs: drawHold(graph),
      reply: p.algorithm ? undefined : { key: 'graph.drawn', vars, tone: 'success' },
    });
  }
  if (p.algorithm === 'bfs' && p.start) steps.push(...bfsSteps(graph, p.start));
  if (p.algorithm === 'dijkstra' && p.start) steps.push(...dijkstraSteps(graph, p.start, p.end));
  return steps.map((s, i) => ({ ...s, id: `graph.${i}` }));
}
