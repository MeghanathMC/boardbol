/**
 * The four domains through the real pipeline, rules and scenes, with a fake
 * understander standing in for Claude. Checks what Claude would be told
 * (board context) and that its answers drive the real scenes.
 */
import { ALL_RULES, getScene } from './registry';
import { initialBoardState } from '../store/board';
import { createPipeline } from '../core/pipeline';
import type { BoardState, Intent } from '../core/types';
import type { BoardUnderstanding, Understander, UnderstandRequest } from '../core/understand';

function harness(answers: (Partial<BoardUnderstanding> | null)[] = []) {
  let board: BoardState = initialBoardState();
  const calls: UnderstandRequest[] = [];
  const understander: Understander = {
    isEnabled: () => answers.length > 0,
    mode: () => 'first',
    understand: async (req) => {
      calls.push(req);
      const a = answers.shift();
      return a ? { forBoard: true, actions: [], reply: null, language: 'en', ...a } : null;
    },
  };
  const pipeline = createPipeline({
    rules: ALL_RULES,
    getBoard: () => board,
    getScene,
    apply: (i) => {
      const def = i.scene ? getScene(i.scene) : undefined;
      if (!def) return;
      const params = def.resolve ? def.resolve(i.params, board) : i.params;
      const steps = def.buildSteps(params, board);
      board = { ...board, scene: def.id, params: params as Record<string, unknown>, steps, stepIndex: steps.length - 1 };
    },
    reply: () => {},
    setPending: (p) => {
      board = { ...board, pending: p };
    },
    understander,
    waitForIdle: async () => {},
  });
  const say = (t: string) => pipeline.handleUtterance([{ transcript: t, confidence: 0.9 }]);
  return { say, calls, board: () => board };
}

const ai = (over: Partial<Intent>): Intent => ({
  action: 'create',
  scene: null,
  params: {},
  language: 'en',
  confidence: 0.8,
  source: 'llm',
  corrected: [],
  raw: '',
  addressed: true,
  ...over,
});

describe('computer science: graphs', () => {
  it('"make a graph and find the shortest path from A to F" runs both, in order', async () => {
    const h = harness([
      {
        actions: [
          ai({ action: 'create', scene: 'graph' }),
          ai({ action: 'run', scene: 'graph', params: { algorithm: 'dijkstra', start: 'A', end: 'F' } }),
        ],
      },
    ]);
    await h.say('make a graph and find the shortest path from A to F');
    const last = h.board().steps.at(-1);
    expect(h.board().scene).toBe('graph');
    expect(last?.captionVars).toMatchObject({ path: 'A → C → B → D → E → F', dist: 13 });
  });

  it('"now from B" — Claude is told the graph and the last run', async () => {
    const h = harness([
      { actions: [ai({ action: 'run', scene: 'graph', params: { algorithm: 'dijkstra', start: 'A', end: 'F' } })] },
      { actions: [ai({ action: 'run', scene: 'graph', params: { algorithm: 'dijkstra', start: 'B', end: 'F' } })] },
    ]);
    await h.say('shortest path from A to F please');
    await h.say('now from B');
    expect(h.calls[1]?.board.graph).toMatchObject({ lastRun: { algorithm: 'dijkstra', from: 'A', to: 'F' } });
    expect(h.calls[1]?.board.graph?.edges).toContain('A-B 4');
    expect(h.board().steps.at(-1)?.captionVars).toMatchObject({ start: 'B', dist: 10 });
  });

  it('sorting then searching: the sorted array stays on the board', async () => {
    const h = harness();
    await h.say('merge sort 9 4 7 1');
    expect(h.board().params.values).toEqual([1, 4, 7, 9]);
    await h.say('binary search for 7');
    expect(h.board().scene).toBe('binary_search');
  });
});

describe('physics and chemistry follow-ups', () => {
  it('"try 30 degrees" — Claude sees the current launch', async () => {
    const h = harness([
      { actions: [ai({ scene: 'projectile', params: { speed: 25, angle: 45 } })] },
      { actions: [ai({ scene: 'projectile', params: { speed: 25, angle: 30 } })] },
    ]);
    await h.say('throw a ball at 25 metres per second');
    await h.say('try 30 degrees');
    expect(h.calls[1]?.board.projectile).toEqual({ speed: 25, angle: 45 });
    expect(h.board().params).toMatchObject({ speed: 25, angle: 30 });
  });

  it('"what about chlorine" works even without the AI', async () => {
    const h = harness();
    await h.say('show the structure of sodium');
    await h.say('what about chlorine');
    expect(h.board().params).toMatchObject({ element: 'Chlorine', z: 17 });
  });

  it('elements beyond 20 get a short reply from Claude and draw nothing', async () => {
    const h = harness([{ reply: 'I can show elements 1 to 20.' }]);
    const out = await h.say('show me an iron atom');
    expect(out.kind).toBe('unknown');
    expect(h.board().scene).toBeNull();
  });
});
