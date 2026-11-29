import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseProvider } from './llm/config.js';
import { GeminiProvider, parseGeminiReply } from './llm/gemini.js';
import { ProviderHttpError, typedSchema } from './llm/http.js';
import { OpenAIProvider, parseOpenAIReply } from './llm/openai.js';
import { understandingFormat, type Understanding } from './understand.js';

const good: Understanding = {
  for_board: true,
  actions: [{ action: 'create', scene: 'atom', algorithm: 'none', control: 'none', values: [], numbers: [{ name: 'z', value: 17 }], words: [], edges: [] }],
  reply: '',
  language: 'en',
};
const text = JSON.stringify(good);

describe('chooseProvider: OpenAI and Gemini', () => {
  it('auto order: Claude, then OpenAI, then Gemini, then Ollama', () => {
    expect(chooseProvider({ OPENAI_API_KEY: 'o', GEMINI_API_KEY: 'g', OLLAMA_MODEL: 'm' }).kind).toBe('openai');
    expect(chooseProvider({ GEMINI_API_KEY: 'g', OLLAMA_MODEL: 'm' }).kind).toBe('gemini');
    expect(chooseProvider({ ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o' }).kind).toBe('anthropic');
  });
  it('OpenAI defaults: gpt-6-luna, model first, no reasoning', () => {
    expect(chooseProvider({ OPENAI_API_KEY: 'o' })).toEqual({ kind: 'openai', apiKey: 'o', model: 'gpt-6-luna', mode: 'first', effort: 'none' });
  });
  it('another OpenAI model keeps its own reasoning default unless told', () => {
    expect(chooseProvider({ OPENAI_API_KEY: 'o', OPENAI_MODEL: 'gpt-6.2-sol' })).toMatchObject({ effort: '' });
    expect(chooseProvider({ OPENAI_API_KEY: 'o', OPENAI_MODEL: 'gpt-6.2-sol', OPENAI_REASONING_EFFORT: 'low' })).toMatchObject({ effort: 'low' });
  });
  it('Gemini defaults, and GOOGLE_API_KEY works too', () => {
    expect(chooseProvider({ GOOGLE_API_KEY: 'g' })).toEqual({ kind: 'gemini', apiKey: 'g', model: 'gemini-3.5-flash-lite', mode: 'first' });
  });
  it('names people use pick the right one', () => {
    expect(chooseProvider({ LLM_PROVIDER: 'chatgpt', OPENAI_API_KEY: 'o', ANTHROPIC_API_KEY: 'a' }).kind).toBe('openai');
    expect(chooseProvider({ LLM_PROVIDER: 'google', GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a' }).kind).toBe('gemini');
  });
  it('asked for OpenAI without its key: rules only, with the reason', () => {
    expect(chooseProvider({ LLM_PROVIDER: 'openai', ANTHROPIC_API_KEY: 'a' })).toEqual({ kind: 'none', reason: 'OPENAI_API_KEY not set' });
  });
});

describe('typedSchema', () => {
  it('types every enum and changes nothing else', () => {
    const enums: Record<string, unknown>[] = [];
    const walk = (n: unknown): void => {
      if (!n || typeof n !== 'object') return;
      if ('enum' in n) enums.push(n as Record<string, unknown>);
      Object.values(n).forEach(walk);
    };
    walk(typedSchema(understandingFormat().schema));
    expect(enums.length).toBeGreaterThan(5);
    expect(enums.every((e) => e.type === 'string')).toBe(true);
    expect(typedSchema({ type: 'object', properties: { a: { enum: ['x'] } } })).toEqual({ type: 'object', properties: { a: { enum: ['x'], type: 'string' } } });
  });
});

describe('parseOpenAIReply', () => {
  it('reads output_text from the message item', () => {
    const r = parseOpenAIReply({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] });
    expect(r).toEqual({ understanding: good });
  });
  it('a refusal is a refusal; junk is unparsed', () => {
    expect(parseOpenAIReply({ output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] })).toEqual({ error: 'refusal' });
    expect(parseOpenAIReply({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'hello' }] }] })).toEqual({ error: 'unparsed' });
    expect(parseOpenAIReply({})).toEqual({ error: 'unparsed' });
  });
});

describe('parseGeminiReply', () => {
  it('joins the text parts of the first candidate', () => {
    const half = Math.floor(text.length / 2);
    const r = parseGeminiReply({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: text.slice(0, half) }, { text: text.slice(half) }] } }] });
    expect(r).toEqual({ understanding: good });
  });
  it('a safety block is a refusal; empty is unparsed', () => {
    expect(parseGeminiReply({ promptFeedback: { blockReason: 'SAFETY' } })).toEqual({ error: 'refusal' });
    expect(parseGeminiReply({ candidates: [{ finishReason: 'SAFETY' }] })).toEqual({ error: 'refusal' });
    expect(parseGeminiReply({ candidates: [] })).toEqual({ error: 'unparsed' });
  });
});

describe('requests', () => {
  afterEach(() => vi.unstubAllGlobals());
  const capture = (reply: unknown, status = 200) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(reply), { status }));
    vi.stubGlobal('fetch', fetchMock);
    return () => {
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      return { url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) };
    };
  };

  it('OpenAI: Responses API, strict schema, key in the Authorization header', async () => {
    const sent = capture({ output: [{ type: 'message', content: [{ type: 'output_text', text }] }] });
    expect(await new OpenAIProvider('sk-test').ask('sys', 'user')).toEqual({ understanding: good });
    const { url, headers, body } = sent();
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(headers.authorization).toBe('Bearer sk-test');
    expect(body).toMatchObject({ model: 'gpt-6-luna', instructions: 'sys', input: 'user', store: false, reasoning: { effort: 'none' } });
    expect(body.text.format).toMatchObject({ type: 'json_schema', strict: true, name: 'understanding' });
  });

  it('OpenAI: no reasoning field when effort is empty', async () => {
    const sent = capture({ output: [] });
    await new OpenAIProvider('sk-test', 'gpt-6.2-sol', 'first', '').ask('s', 'u');
    expect(sent().body).not.toHaveProperty('reasoning');
  });

  it('Gemini: generateContent with a JSON schema, key in a header (not the URL)', async () => {
    const sent = capture({ candidates: [{ content: { parts: [{ text }] } }] });
    expect(await new GeminiProvider('g-test').ask('sys', 'user')).toEqual({ understanding: good });
    const { url, headers, body } = sent();
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(url).not.toContain('g-test');
    expect(headers['x-goog-api-key']).toBe('g-test');
    expect(body.systemInstruction.parts[0].text).toBe('sys');
    expect(body.generationConfig).toMatchObject({ responseMimeType: 'application/json', temperature: 0 });
    expect(body.generationConfig.responseJsonSchema.type).toBe('object');
  });

  it('a rejected key becomes a ProviderHttpError with the status', async () => {
    capture({ error: { message: 'Incorrect API key' } }, 401);
    await expect(new OpenAIProvider('bad').ask('s', 'u')).rejects.toMatchObject({ name: 'ProviderHttpError', status: 401 });
    // Gemini's real answer is long; the reason comes after the first 200 characters.
    capture({ error: { code: 400, message: 'API key not valid. Please pass a valid API key. '.repeat(4), status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }, 400);
    const err = await new GeminiProvider('bad').ask('s', 'u').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderHttpError);
    expect((err as ProviderHttpError).body).toContain('API_KEY_INVALID');
  });

  it('a timeout is reported as timeout, so the browser uses its rules', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(Object.assign(new Error('t'), { name: 'TimeoutError' }))));
    expect(await new GeminiProvider('g').ask('s', 'u')).toEqual({ error: 'timeout' });
    expect(await new OpenAIProvider('o').ask('s', 'u')).toEqual({ error: 'timeout' });
  });
});
