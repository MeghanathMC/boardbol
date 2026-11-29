import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseProvider } from './llm/config.js';
import { OllamaProvider, parseOllamaReply } from './llm/ollama.js';
import { sensible, toCleanAction, understand, understandingFormat, type LlmProvider, type Understanding } from './understand.js';

type Action = Understanding['actions'][number];
const act = (a: Partial<Action>): Action => ({
  action: 'create',
  scene: 'none',
  algorithm: 'none',
  control: 'none',
  values: [],
  numbers: [],
  words: [],
  edges: [],
  ...a,
});
const reply = (u: Partial<Understanding>): Understanding => ({ for_board: true, actions: [], reply: '', language: 'en', ...u });

describe('chooseProvider', () => {
  it('nothing set: rules only', () => {
    expect(chooseProvider({}).kind).toBe('none');
  });
  it('a key straight from .env.example counts as not set', () => {
    expect(chooseProvider({ ANTHROPIC_API_KEY: 'your-anthropic-key-here' }).kind).toBe('none');
  });
  it('auto prefers Claude when both are set', () => {
    expect(chooseProvider({ ANTHROPIC_API_KEY: 'sk-x', OLLAMA_MODEL: 'qwen2.5:7b' })).toMatchObject({ kind: 'anthropic', mode: 'first' });
  });
  it('Ollama defaults: local URL, rules first, 15 s, kept loaded', () => {
    expect(chooseProvider({ OLLAMA_MODEL: 'qwen2.5:7b' })).toEqual({
      kind: 'ollama',
      model: 'qwen2.5:7b',
      url: 'http://localhost:11434',
      timeoutMs: 15000,
      mode: 'fallback',
      keepAlive: '4h',
      think: false,
    });
  });
  it('LLM_PROVIDER=ollama wins over a key; settings are read', () => {
    expect(
      chooseProvider({
        LLM_PROVIDER: 'ollama',
        ANTHROPIC_API_KEY: 'sk-x',
        OLLAMA_MODEL: 'llama3.1',
        OLLAMA_URL: 'http://gpu-box:11434/',
        OLLAMA_TIMEOUT_MS: '9000',
        LLM_MODE: 'first',
      }),
    ).toMatchObject({ kind: 'ollama', url: 'http://gpu-box:11434', timeoutMs: 9000, mode: 'first' });
  });
  it('LLM_PROVIDER=none turns the model off even with a key', () => {
    expect(chooseProvider({ LLM_PROVIDER: 'none', ANTHROPIC_API_KEY: 'sk-x' }).kind).toBe('none');
  });
  it('a bad timeout falls back to the default', () => {
    expect(chooseProvider({ OLLAMA_MODEL: 'm', OLLAMA_TIMEOUT_MS: 'soon' })).toMatchObject({ timeoutMs: 15000 });
  });
});

describe('schema', () => {
  it('has no unions or optional fields (Claude structured-output limits)', () => {
    const json = JSON.stringify(understandingFormat().schema);
    expect(json).not.toContain('anyOf');
    const walk = (s: unknown): void => {
      if (!s || typeof s !== 'object') return;
      const o = s as { properties?: Record<string, unknown>; required?: string[] };
      if (o.properties) expect(Object.keys(o.properties).sort()).toEqual([...(o.required ?? [])].sort());
      Object.values(o).forEach(walk);
    };
    walk(understandingFormat().schema);
  });
});

describe('parseOllamaReply', () => {
  it('accepts schema-valid JSON content', () => {
    const r = parseOllamaReply({ message: { content: JSON.stringify(reply({ actions: [act({ scene: 'atom' })] })) } });
    expect('understanding' in r && r.understanding.actions[0].scene).toBe('atom');
  });
  it.each([
    ['no message', {}],
    ['not JSON', { message: { content: 'Sure! Here is an array' } }],
    ['wrong shape', { message: { content: '{"for_board":true}' } }],
    ['unknown scene', { message: { content: JSON.stringify(reply({ actions: [act({ scene: 'tree' as never })] })) } }],
  ])('%s → unparsed', (_, body) => expect(parseOllamaReply(body)).toEqual({ error: 'unparsed' }));
});

describe('toCleanAction', () => {
  it('drops details that do not belong to the scene', () => {
    const a = toCleanAction(
      act({
        scene: 'projectile',
        numbers: [
          { name: 'speed', value: 25 },
          { name: 'angle', value: 30 },
          { name: 'count', value: 5 },
        ],
        words: [{ name: 'element', value: 'Sodium' }],
      }),
    );
    expect(a).toEqual({ action: 'create', scene: 'projectile', control: null, params: { speed: 25, angle: 30 } });
  });
  it('graph node names are upper-cased; "none" placeholders are ignored', () => {
    const a = toCleanAction(
      act({
        action: 'run',
        scene: 'graph',
        algorithm: 'dijkstra',
        words: [
          { name: 'start', value: 'b' },
          { name: 'end', value: ':none:' },
        ],
      }),
    );
    expect(a.params).toEqual({ algorithm: 'dijkstra', start: 'B' });
  });
  it('word values outside the allowed list are dropped', () => {
    const a = toCleanAction(act({ action: 'edit', scene: 'array', words: [{ name: 'colour', value: 'mauve' }] }));
    expect(a.params).toEqual({});
  });
  it('two values for a triangle become its sides', () => {
    expect(toCleanAction(act({ scene: 'right_triangle', values: [3, 4, 5] })).params).toEqual({ sides: [3, 4] });
  });
});

describe('sensible', () => {
  it.each([
    [act({ action: 'create', scene: 'array' }), true],
    [act({ action: 'run', scene: 'graph' }), true],
    [act({ action: 'create', scene: 'binary_search' }), false],
    [act({ action: 'control', control: 'none' }), false],
    [act({ action: 'control', control: 'pause' }), true],
    [act({ action: 'create', scene: 'none' }), false],
  ])('%j → %s', (a, ok) => expect(sensible(a)).toBe(ok));
});

describe('understand', () => {
  const provider = (answer: Awaited<ReturnType<LlmProvider['ask']>>): LlmProvider => ({
    name: 'ollama',
    model: 'm',
    timeoutMs: 1000,
    mode: 'fallback',
    ask: async () => answer,
  });
  const req = { alternatives: ['hi'], board: {}, history: [] };

  it('impossible actions are filtered; with nothing left and no reply, it is not for the board', async () => {
    const out = await understand(provider({ understanding: reply({ actions: [act({ scene: 'binary_search' })] }) }), req);
    expect(out).toEqual({ for_board: false, actions: [], reply: null, language: 'en' });
  });
  it('a timeout is reported as unparsed, so the browser uses its rules', async () => {
    expect(await understand(provider({ error: 'timeout' }), req)).toEqual({ error: 'unparsed' });
  });
});

describe('OllamaProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the schema as format and reads the reply', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ message: { content: JSON.stringify(reply({ actions: [act({ scene: 'atom' })] })) } })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const r = await new OllamaProvider('qwen2.5:7b', 'http://ollama:11434').ask('sys', 'user');
    expect('understanding' in r).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://ollama:11434/api/chat');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: 'qwen2.5:7b', stream: false, keep_alive: '4h', think: false, options: { temperature: 0 } });
    expect(body.format.type).toBe('object');
  });

  it('status: matches "llama3.1" to "llama3.1:latest"; unreachable never throws', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ models: [{ name: 'llama3.1:latest' }] }))));
    expect(await new OllamaProvider('llama3.1').status()).toEqual({ reachable: true, hasModel: true });
    expect(await new OllamaProvider('qwen2.5:7b').status()).toEqual({ reachable: true, hasModel: false });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('fetch failed'))));
    expect(await new OllamaProvider('llama3.1').status()).toEqual({ reachable: false, hasModel: false });
  });
});

describe('fill keeps only numbers or a kind', () => {
  it('from/to on a fill (a misplaced condition) are dropped', () => {
    const a = toCleanAction(act({ action: 'edit', scene: 'array', numbers: [{ name: 'from', value: 10 }, { name: 'to', value: 50 }], words: [{ name: 'op', value: 'fill' }] }));
    expect(a.params).toEqual({ op: 'fill' });
  });
  it('values and kind survive', () => {
    expect(toCleanAction(act({ action: 'edit', scene: 'array', values: [12, 27, 43], words: [{ name: 'op', value: 'fill' }] })).params).toEqual({ op: 'fill', values: [12, 27, 43] });
    expect(toCleanAction(act({ action: 'edit', scene: 'array', words: [{ name: 'op', value: 'fill' }, { name: 'kind', value: 'Even' }] })).params).toEqual({ op: 'fill', kind: 'even' });
  });
  it('change still keeps from/to', () => {
    expect(toCleanAction(act({ action: 'edit', scene: 'array', numbers: [{ name: 'from', value: 14 }, { name: 'to', value: 40 }], words: [{ name: 'op', value: 'change' }] })).params).toEqual({ op: 'change', from: 14, to: 40 });
  });
});

describe('a fill that would ignore the teacher\'s condition', () => {
  const ask = (u: Understanding): LlmProvider => ({ name: 'ollama', model: 'm', timeoutMs: 1, mode: 'fallback', ask: async () => ({ understanding: u }) });
  const fill = (extra: Partial<Action> = {}) =>
    reply({ actions: [act({ action: 'edit', scene: 'array', words: [{ name: 'op', value: 'fill' }], ...extra })] });

  it('is replaced by a request to say the numbers', async () => {
    const out = await understand(ask(fill()), { alternatives: ['put some negative numbers'], board: {}, history: [] });
    expect(out).toMatchObject({ for_board: true, actions: [] });
    expect('reply' in out && out.reply).toMatch(/say them/);
  });
  it('a plain "add some numbers" still fills', async () => {
    const out = await understand(ask(fill()), { alternatives: ['add some numbers'], board: {}, history: [] });
    expect('actions' in out && out.actions).toHaveLength(1);
  });
  it('a fill with the numbers in it is kept', async () => {
    const out = await understand(ask(fill({ values: [-8, -3, -1] })), { alternatives: ['put some negative numbers'], board: {}, history: [] });
    expect('actions' in out && out.actions[0].params).toEqual({ op: 'fill', values: [-8, -3, -1] });
  });
});

describe('model numbers are checked against the condition', () => {
  const ask = (u: Understanding): LlmProvider => ({ name: 'ollama', model: 'm', timeoutMs: 1, mode: 'fallback', ask: async () => ({ understanding: u }) });
  it('"negative" answered with [-5, -3, 0, 2, 7] is not drawn', async () => {
    const u = reply({ actions: [act({ action: 'edit', scene: 'array', values: [-5, -3, 0, 2, 7], words: [{ name: 'op', value: 'fill' }] })] });
    const out = await understand(ask(u), { alternatives: ['put some negative numbers'], board: {}, history: [] });
    expect(out).toMatchObject({ actions: [] });
  });
  it('a create of "5 odd numbers" with an even one is not drawn', async () => {
    const u = reply({ actions: [act({ action: 'create', scene: 'array', values: [1, 3, 4, 7, 9] })] });
    const out = await understand(ask(u), { alternatives: ['make an array of 5 odd numbers'], board: {}, history: [] });
    expect(out).toMatchObject({ actions: [] });
  });
});
