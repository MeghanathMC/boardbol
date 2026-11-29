import type { BoardState } from '../../core/types';
import { initialBoardState } from '../../store/board';
import {
  bfsSteps,
  buildGraphSteps,
  dijkstra,
  dijkstraSteps,
  graphFromEdges,
  resolveGraph,
  SAMPLE_GRAPH,
  validateGraph,
  type GraphData,
} from './steps';

const board = (over: Partial<BoardState> = {}): BoardState => ({ ...initialBoardState(), ...over });

/** Reference BFS order, neighbours in label order. */
function referenceBfs(g: GraphData, start: string): string[] {
  const adj = (u: string) =>
    g.edges.flatMap((e) => (e.from === u ? [e.to] : e.to === u ? [e.from] : [])).sort();
  const seen = new Set([start]);
  const q = [start];
  const order: string[] = [];
  while (q.length) {
    const u = q.shift() as string;
    order.push(u);
    for (const v of adj(u)) {
      if (seen.has(v)) continue;
      seen.add(v);
      q.push(v);
    }
  }
  return order;
}

describe('graph: BFS', () => {
  it('visits the sample graph in the reference order', () => {
    const last = bfsSteps(SAMPLE_GRAPH, 'A').at(-1);
    expect(last?.captionVars?.order).toBe(referenceBfs(SAMPLE_GRAPH, 'A').join(' → '));
    expect(last?.reply).toMatchObject({ key: 'bfs.done', tone: 'success' });
  });
  it('shows the queue as it changes', () => {
    const steps = bfsSteps(SAMPLE_GRAPH, 'A');
    const queues = steps.map((s) => (s.data.frame.panel.kind === 'queue' ? s.data.frame.panel.queue.join('') : ''));
    expect(queues[0]).toBe('A');
    expect(queues).toContain('BC');
  });
  it('from another start node', () => {
    expect(bfsSteps(SAMPLE_GRAPH, 'F').at(-1)?.captionVars?.order).toBe(referenceBfs(SAMPLE_GRAPH, 'F').join(' → '));
  });
});

describe('graph: Dijkstra', () => {
  it('finds A→C→B→D→E→F (13), not the fewest-hops route', () => {
    const last = dijkstraSteps(SAMPLE_GRAPH, 'A', 'F').at(-1);
    expect(last?.captionVars).toMatchObject({ path: 'A → C → B → D → E → F', dist: 13 });
    expect(last?.reply).toMatchObject({ key: 'dij.path', tone: 'success' });
  });

  it('agrees with the reference implementation for every pair', () => {
    for (const s of SAMPLE_GRAPH.nodes) {
      for (const t of SAMPLE_GRAPH.nodes) {
        const ref = dijkstra(SAMPLE_GRAPH, s.id, t.id);
        const last = dijkstraSteps(SAMPLE_GRAPH, s.id, t.id).at(-1);
        expect(last?.captionVars?.dist).toBe(ref.dist[t.id]);
      }
    }
  });

  it('relax steps show old and new distances', () => {
    const relax = dijkstraSteps(SAMPLE_GRAPH, 'A', 'F').find((s) => s.captionKey === 'dij.relax' && s.captionVars?.node === 'B' && s.captionVars?.from === 'C');
    expect(relax?.captionVars).toMatchObject({ old: 4, next: 3 });
  });

  it('reports an unreachable target', () => {
    const g = graphFromEdges([
      { from: 'A', to: 'B', w: 1 },
      { from: 'C', to: 'D', w: 1 },
    ]);
    expect(dijkstraSteps(g, 'A', 'D').at(-1)?.reply).toMatchObject({ key: 'dij.unreachable', tone: 'warn' });
  });

  it('without a target, lists every distance', () => {
    expect(dijkstraSteps(SAMPLE_GRAPH, 'A').at(-1)?.captionVars?.list).toBe('A=0, B=3, C=2, D=8, E=10, F=13');
  });
});

describe('graph: scene logic', () => {
  it('"shortest path from A to F" with no graph draws the sample first, then runs', () => {
    const p = resolveGraph({ algorithm: 'dijkstra', start: 'a', end: 'f' }, board());
    const steps = buildGraphSteps(p);
    expect(steps[0]?.data.frame.build).toBe(true);
    expect(steps.at(-1)?.captionKey).toBe('dij.path');
  });

  it('reuses the graph already on the board without redrawing', () => {
    const b = board({ scene: 'graph', params: { graph: SAMPLE_GRAPH } });
    const steps = buildGraphSteps(resolveGraph({ algorithm: 'bfs', start: 'A' }, b));
    expect(steps[0]?.data.frame.build).toBe(false);
  });

  it('validates node names and asks for a start', () => {
    expect(validateGraph({ algorithm: 'bfs' }, board())).toMatchObject({ missing: ['start'], errorKey: 'graphAskStart' });
    expect(validateGraph({ algorithm: 'bfs', start: 'Z' }, board())).toMatchObject({ errorKey: 'graphNoNode', vars: { node: 'Z' } });
    expect(validateGraph({ algorithm: 'dijkstra', start: 'A', end: 'F' }, board()).ok).toBe(true);
  });

  it('custom graphs: lays out nodes and rejects bad weights or too many nodes', () => {
    const g = graphFromEdges([{ from: 'P', to: 'Q', w: 2 }]);
    expect(g.nodes.map((n) => n.id)).toEqual(['P', 'Q']);
    expect(validateGraph({ edges: [{ from: 'a', to: 'b', w: 0 }] }, board())).toMatchObject({ errorKey: 'graphWeights' });
    const many = 'ABCDEFGHI'.split('').slice(1).map((c) => ({ from: 'A', to: c, w: 1 }));
    expect(validateGraph({ edges: many }, board())).toMatchObject({ errorKey: 'graphTooBig' });
  });
});

describe('graph: follow-ups keep the destination', () => {
  const after = (params: Record<string, unknown>): BoardState => ({ ...initialBoardState(), scene: 'graph', params });
  const ranAtoF = () => after(resolveGraph({ algorithm: 'dijkstra', start: 'A', end: 'F' }, initialBoardState()) as Record<string, unknown>);

  it('"now from B" after A→F runs B→F', () => {
    expect(resolveGraph({ algorithm: 'dijkstra', start: 'B' }, ranAtoF())).toMatchObject({ start: 'B', end: 'F', drawFirst: false });
  });
  it('a new destination wins', () => {
    expect(resolveGraph({ algorithm: 'dijkstra', start: 'B', end: 'D' }, ranAtoF()).end).toBe('D');
  });
  it('starting from the old destination doesn\'t make a path to itself', () => {
    expect(resolveGraph({ algorithm: 'dijkstra', start: 'F' }, ranAtoF()).end).toBeUndefined();
  });
  it('BFS, or a fresh graph, carries nothing over', () => {
    expect(resolveGraph({ algorithm: 'bfs', start: 'B' }, ranAtoF()).end).toBeUndefined();
    expect(resolveGraph({ algorithm: 'dijkstra', start: 'B' }, initialBoardState()).end).toBeUndefined();
  });
});
