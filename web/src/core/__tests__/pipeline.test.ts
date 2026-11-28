import { z } from 'zod';
import { ALL_RULES } from '../../scenes/registry';
import { createPipeline, mergeAnswer, resolveSearchScene, type PipelineDeps } from '../pipeline';
import type { BoardState, Intent, Reply, SceneLogic } from '../types';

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
    ...over,
  };
}

/** A stand-in array scene: needs values, at most 16. */
const fakeArray: SceneLogic<{ values?: number[] }> = {
  id: 'array',
  label: 'Array',
  schema: z.object({ values: z.array(z.number()).optional() }),
  validate: (p) =>
    !p.values?.length
      ? { ok: false, missing: ['values'], errorKey: 'askValues' }
      : p.values.length > 16
        ? { ok: false, errorKey: 'tooMany' }
        : { ok: true },
  buildSteps: () => [],
  rules: [],
  examples: [],
};

const fakeBinary: SceneLogic<{ target?: number }> = {
  id: 'binary_search',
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

function setup(initial: BoardState = board(), llm?: PipelineDeps['llm']) {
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
    llm,
  };
  const pipeline = createPipeline(deps);
  const say = (t: string, confidence = 0.9) =>
    pipeline.handleUtterance([{ transcript: t, confidence }]);
  return { say, applied, replies, state: () => state, pipeline };
}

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

  it('uses the LLM only when rules fail, and marks its source', async () => {
    const parseFn = vi.fn(
      async (): Promise<Intent | null> => ({
        action: 'control',
        scene: null,
        params: {},
        control: 'pause',
        language: 'en',
        confidence: 0.9,
        source: 'llm',
        corrected: [],
        raw: 'hold it right there',
      }),
    );
    const llm = { parse: parseFn };
    const t = setup(board(), llm);
    await t.say('Board, slower');
    expect(parseFn).not.toHaveBeenCalled();
    await t.say('Board, hold it right there buddy');
    expect(parseFn).toHaveBeenCalledWith('hold it right there buddy');
    expect(t.applied.at(-1)).toMatchObject({ control: 'pause', source: 'llm' });
  });

  it('rejects an LLM guess whose params do not fit the scene schema', async () => {
    const llm = {
      parse: async (): Promise<Intent | null> => ({
        action: 'create',
        scene: 'array',
        params: { values: 'five to fourteen' },
        language: 'en',
        confidence: 0.75,
        source: 'llm',
        corrected: [],
        raw: '',
      }),
    };
    const t = setup(board(), llm);
    expect((await t.say('Board, conjure some boxes please')).kind).toBe('unknown');
    expect(t.applied).toEqual([]);
    expect(t.replies.at(-1)?.key).toBe('unsupported');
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
