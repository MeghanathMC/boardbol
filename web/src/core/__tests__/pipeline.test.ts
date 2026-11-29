import { z } from 'zod';
import { ALL_RULES } from '../../scenes/registry';
import { createPipeline, mergeAnswer, resolveSearchScene, type PipelineDeps } from '../pipeline';
import type { BoardState, Intent, Reply, SceneLogic } from '../types';
import type { BoardUnderstanding, Understander, UnderstandRequest } from '../understand';

function board(over: Partial<BoardState> = {}): BoardState {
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
    mic: 'listening',
    lang: 'en-IN',
    theme: 'system',
    codeLang: 'java',
    ...over,
  };
}

/** A stand-in array scene: needs values or a size, at most 16. */
const fakeArray: SceneLogic<{ values?: number[]; count?: number }> = {
  id: 'array',
  domain: 'cs',
  label: 'Array',
  schema: z.object({ values: z.array(z.number()).optional(), count: z.number().optional() }),
  validate: (p) =>
    !p.values?.length && !p.count
      ? { ok: false, missing: ['values'], errorKey: 'askValues' }
      : (p.values?.length ?? p.count ?? 0) > 16
        ? { ok: false, errorKey: 'tooMany' }
        : { ok: true },
  buildSteps: () => [],
  rules: [],
  examples: [],
};

const fakeBinary: SceneLogic<{ target?: number }> = {
  id: 'binary_search',
  domain: 'cs',
  label: 'Binary search',
  schema: z.object({ target: z.number().optional() }),
  validate: (p, b) =>
    b.scene === null
      ? { ok: false, errorKey: 'noArray' }
      : p.target === undefined
        ? { ok: false, missing: ['target'], errorKey: 'askTarget' }
        : { ok: true },
  buildSteps: () => [],
  rules: [],
  examples: [],
};

function setup(initial: BoardState = board(), understander?: Understander) {
  let state = initial;
  const applied: Intent[] = [];
  const replies: Reply[] = [];
  const deps: PipelineDeps = {
    rules: ALL_RULES,
    getBoard: () => state,
    getScene: (id) => (id === 'array' ? fakeArray : id === 'binary_search' ? fakeBinary : undefined),
    apply: (i) => {
      applied.push(i);
      if (i.scene && i.action === 'create') state = { ...state, scene: i.scene, params: i.params };
    },
    reply: (r) => replies.push(r),
    setPending: (p) => {
      state = { ...state, pending: p };
    },
    understander,
    waitForIdle: async () => {
      idleWaits++;
    },
  };
  let idleWaits = 0;
  const pipeline = createPipeline(deps);
  const say = (t: string, confidence = 0.9) =>
    pipeline.handleUtterance([{ transcript: t, confidence }]);
  return { say, applied, replies, state: () => state, pipeline, idleWaits: () => idleWaits };
}

/** A stand-in for Claude: returns canned understandings and records what it was asked. */
function fakeAI(...answers: (Partial<BoardUnderstanding> | null)[]) {
  const calls: UnderstandRequest[] = [];
  const understander: Understander = {
    isEnabled: () => true,
    mode: () => 'first',
    understand: async (req) => {
      calls.push(req);
      const a = answers.shift();
      if (a === null || a === undefined) return null;
      return { forBoard: true, actions: [], reply: null, language: 'en', ...a };
    },
  };
  return { understander, calls };
}

const aiIntent = (over: Partial<Intent>): Intent => ({
  action: 'create',
  scene: 'array',
  params: {},
  language: 'en',
  confidence: 0.8,
  source: 'llm',
  corrected: [],
  raw: '',
  addressed: true,
  ...over,
});

describe('pipeline', () => {
  it('ignores talk that is not a command: nothing applied, nothing said', async () => {
    const t = setup();
    expect((await t.say('so the middle element is 9')).kind).toBe('ignored');
    expect(t.applied).toEqual([]);
    expect(t.replies).toEqual([]);
  });

  it('a complete command works without the wake word', async () => {
    const t = setup();
    expect((await t.say('make an array of 5 elements, 1 to 5')).kind).toBe('applied');
    expect(t.applied[0]).toMatchObject({ scene: 'array', addressed: false });
  });

  it('an incomplete command without the wake word is ignored, not asked about', async () => {
    const t = setup();
    expect((await t.say('an array is a row of boxes')).kind).toBe('ignored');
    expect(t.replies).toEqual([]);
    expect(t.state().pending).toBeNull();
  });

  it('a stray number without the wake word is ignored', async () => {
    const t = setup();
    expect((await t.say('12')).kind).toBe('ignored');
    expect(t.replies).toEqual([]);
  });

  it('a complete command without the wake word still gets its teaching warning', async () => {
    const t = setup();
    expect((await t.say('binary search for 12')).kind).toBe('rejected');
    expect(t.replies.at(-1)?.key).toBe('noArray');
  });

  it('ignored talk does not cancel a pending question; a plain answer fills it', async () => {
    const t = setup();
    await t.say('Board, make an array');
    await t.say('an array is a row of boxes');
    expect(t.state().pending).not.toBeNull();
    await t.say('1 to 4');
    expect(t.applied.at(-1)?.params.values).toEqual([1, 2, 3, 4]);
  });

  it('low confidence says "didn\'t catch that" and changes nothing', async () => {
    const t = setup();
    await t.say('Board, make an array 1 to 5', 0.3);
    expect(t.applied).toEqual([]);
    expect(t.replies.at(-1)?.key).toBe('didntCatch');
  });

  it('unknown commands get the "unsupported" reply', async () => {
    const t = setup();
    expect((await t.say('Board, draw a binary tree')).kind).toBe('unknown');
    expect(t.replies.at(-1)?.key).toBe('unsupported');
  });

  it('applies a valid command', async () => {
    const t = setup();
    const out = await t.say('Board, make an array of 5 elements, 1 to 5');
    expect(out.kind).toBe('applied');
    expect(t.applied[0]?.params).toMatchObject({ values: [1, 2, 3, 4, 5] });
  });

  it('rejects with the scene\'s reason, without applying', async () => {
    const t = setup();
    const out = await t.say('Board, binary search for 12');
    expect(out).toMatchObject({ kind: 'rejected', errorKey: 'noArray' });
    expect(t.applied).toEqual([]);
  });

  it('clarifying round trip: question, then the answer fills it', async () => {
    const t = setup();
    const asked = await t.say('Board, make an array');
    expect(asked).toMatchObject({ kind: 'asked', missing: ['values'] });
    expect(t.replies.at(-1)).toMatchObject({ key: 'askValues', speak: true });
    expect(t.state().pending).not.toBeNull();

    const answered = await t.say('Board, 10 elements 1 to 10');
    expect(answered.kind).toBe('applied');
    expect(t.applied[0]).toMatchObject({ action: 'create', scene: 'array' });
    expect(t.applied[0]?.params.values).toHaveLength(10);
    expect(t.state().pending).toBeNull();
  });

  it('a different command drops the pending question', async () => {
    const t = setup();
    await t.say('Board, make an array');
    await t.say('Board, slower');
    expect(t.state().pending).toBeNull();
    expect(t.applied.at(-1)).toMatchObject({ action: 'control', control: 'slower' });
  });

  it('a bare number with no question pending is unsupported', async () => {
    const t = setup();
    expect((await t.say('Board, 12')).kind).toBe('unknown');
  });

  it('a plain search picks binary for a sorted array on the board', async () => {
    const t = setup(board({ scene: 'array', params: { values: [1, 2, 3] } }));
    await t.say('Board, search for 3');
    expect(t.applied.at(-1)).toMatchObject({ scene: 'binary_search', params: { target: 3 } });
  });

  it('asks for a missing search target, then takes "12"', async () => {
    const t = setup(board({ scene: 'array', params: { values: [1, 12] } }));
    expect((await t.say('Board, binary search')).kind).toBe('asked');
    await t.say('Board, 12');
    expect(t.applied.at(-1)).toMatchObject({ scene: 'binary_search', params: { target: 12 } });
  });

  it('AI first: free phrasing is understood with the board state', async () => {
    const ai = fakeAI({ actions: [aiIntent({ params: { count: 10 } })] });
    const t = setup(board(), ai.understander);
    expect((await t.say('only make an array of ten elements')).kind).toBe('applied');
    expect(t.applied[0]).toMatchObject({ scene: 'array', params: { count: 10 }, source: 'llm' });
    expect(ai.calls[0]?.alternatives).toEqual(['only make an array of ten elements']);
    expect(ai.calls[0]?.board.scene).toBeNull();
  });

  it('follow-ups see the board and the last turns', async () => {
    const ai = fakeAI(
      { actions: [aiIntent({ params: { values: [1, 2, 3] } })] },
      { actions: [aiIntent({ action: 'run', scene: 'binary_search', params: { target: 3 } })] },
    );
    const t = setup(board(), ai.understander);
    await t.say('make an array with one two three');
    await t.say('now find the biggest one');
    expect(ai.calls[1]?.board.array?.values).toEqual([1, 2, 3]);
    expect(ai.calls[1]?.history[0]).toMatchObject({ said: 'make an array with one two three' });
    expect(t.applied.at(-1)).toMatchObject({ scene: 'binary_search', params: { target: 3 } });
  });

  it('several actions run in order, waiting for each scene to finish', async () => {
    const ai = fakeAI({
      actions: [
        aiIntent({ params: { values: [1, 2, 3, 4] } }),
        aiIntent({ action: 'run', scene: 'binary_search', params: { target: 4 } }),
      ],
    });
    const t = setup(board(), ai.understander);
    await t.say('make an array one to four and search for four');
    expect(t.applied.map((i) => i.action)).toEqual(['create', 'run']);
    expect(t.idleWaits()).toBe(1);
  });

  it('talk to the class stays silent; an out-of-scope request gets the model’s short reply', async () => {
    const ai = fakeAI({ forBoard: false }, { reply: 'I can draw arrays, searches, linked lists and triangles.' });
    const t = setup(board(), ai.understander);
    expect((await t.say('any doubts so far')).kind).toBe('ignored');
    expect(t.replies).toEqual([]);
    expect((await t.say('draw a binary tree')).kind).toBe('unknown');
    expect(t.replies.at(-1)).toMatchObject({ key: 'raw', vars: { text: 'I can draw arrays, searches, linked lists and triangles.' } });
  });

  it('exact playback words stay local and never wait on the AI', async () => {
    const ai = fakeAI();
    const t = setup(board(), ai.understander);
    await t.say('slower');
    await t.say('pause');
    expect(ai.calls).toEqual([]);
    expect(t.applied.map((i) => i.control)).toEqual(['slower', 'pause']);
  });

  it('when the AI fails, the rule parser takes over', async () => {
    const ai = fakeAI(null);
    const t = setup(board(), ai.understander);
    expect((await t.say('make an array of 3 elements, 1 to 3')).kind).toBe('applied');
    expect(t.applied[0]).toMatchObject({ source: 'rules', params: { values: [1, 2, 3] } });
  });

  it('rules-first mode (local model): a phrase the rules know never waits on the model', async () => {
    const ai = fakeAI();
    ai.understander.mode = () => 'fallback';
    const t = setup(board(), ai.understander);
    expect((await t.say('make an array of 3 elements, 1 to 3')).kind).toBe('applied');
    expect(ai.calls).toEqual([]);
    expect(t.applied[0]).toMatchObject({ source: 'rules' });
  });

  it('rules-first mode: a request the rules miss goes to the model', async () => {
    const ai = fakeAI({ actions: [aiIntent({ params: { count: 10 } })] });
    ai.understander.mode = () => 'fallback';
    const t = setup(board(), ai.understander);
    expect((await t.say('could you put up ten empty boxes for me')).kind).toBe('applied');
    expect(ai.calls).toHaveLength(1);
    expect(t.applied[0]).toMatchObject({ source: 'llm', params: { count: 10 } });
  });

  it('rules-first mode: plain teaching talk is not sent to the slow model', async () => {
    const ai = fakeAI();
    ai.understander.mode = () => 'fallback';
    const t = setup(board(), ai.understander);
    await t.say('okay everyone settle down and open your notebooks');
    expect(ai.calls).toEqual([]);
  });

  it('a disabled AI (no key) is never called', async () => {
    const ai = fakeAI();
    ai.understander.isEnabled = () => false;
    const t = setup(board(), ai.understander);
    await t.say('make an array of 3 elements, 1 to 3');
    expect(ai.calls).toEqual([]);
  });

  it('rejects an AI answer whose params do not fit the scene schema', async () => {
    const ai = fakeAI({ actions: [aiIntent({ params: { values: 'five to fourteen' } })] });
    const t = setup(board(), ai.understander);
    expect((await t.say('conjure some boxes please')).kind).toBe('unknown');
    expect(t.applied).toEqual([]);
    expect(t.replies.at(-1)?.key).toBe('unsupported');
  });

  it('demo lines skip the AI so the demo is deterministic and free', async () => {
    const ai = fakeAI();
    const t = setup(board(), ai.understander);
    await t.pipeline.handleUtterance([{ transcript: 'make an array of 3 elements, 1 to 3', confidence: 1 }], { source: 'demo' });
    expect(ai.calls).toEqual([]);
    expect(t.applied).toHaveLength(1);
  });

  it('demo input goes through the same path', async () => {
    const t = setup();
    const out = await t.pipeline.handleUtterance(
      [{ transcript: 'Board, make an array of 3 elements, 1 to 3', confidence: 0 }],
      { source: 'demo' },
    );
    expect(out.kind).toBe('applied');
    expect(t.applied[0]?.source).toBe('demo');
  });
});

describe('resolveSearchScene', () => {
  it('keeps the current search kind', () => {
    expect(resolveSearchScene(board({ scene: 'linear_search' }))).toBe('linear_search');
  });
  it('uses linear search on an unsorted array', () => {
    expect(resolveSearchScene(board({ scene: 'array', params: { values: [3, 1, 2] } }))).toBe(
      'linear_search',
    );
  });
});

describe('mergeAnswer', () => {
  const base: Intent = {
    action: 'create',
    scene: 'right_triangle',
    params: {},
    language: 'en',
    confidence: 1,
    source: 'rules',
    corrected: [],
    raw: '',
  };
  it('fills triangle sides from two numbers', () => {
    const merged = mergeAnswer(base, ['sides'], { ...base, action: 'answer', params: { values: [3, 4] } });
    expect(merged.params.sides).toEqual([3, 4]);
    expect(merged.action).toBe('create');
  });
});
