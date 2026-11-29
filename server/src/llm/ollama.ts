/**
 * Any open model served by Ollama (https://ollama.com), on this machine or
 * another. Uses Ollama's structured outputs: the same JSON schema Claude
 * gets is passed as `format`, and the reply is validated again with zod, so
 * a small model can't put anything on the board that a Claude answer couldn't.
 */
import { understandingFormat, UnderstandingSchema, type LlmProvider, type ProviderAnswer } from '../understand.js';
import { ProviderHttpError } from './http.js';

export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';
export const DEFAULT_OLLAMA_TIMEOUT_MS = 15_000;
/** How long Ollama keeps the model in memory after a request (reloading takes ~10 s). */
export const DEFAULT_OLLAMA_KEEP_ALIVE = '4h';

export interface OllamaStatus {
  reachable: boolean;
  /** The configured model is downloaded on that Ollama. */
  hasModel: boolean;
}

/** Ollama answers with message.content as a JSON string; check it against the schema. */
export function parseOllamaReply(body: unknown): ProviderAnswer {
  const content = (body as { message?: { content?: unknown } } | null)?.message?.content;
  if (typeof content !== 'string') return { error: 'unparsed' };
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return { error: 'unparsed' };
  }
  const parsed = UnderstandingSchema.safeParse(json);
  return parsed.success ? { understanding: parsed.data } : { error: 'unparsed' };
}

/** "qwen2.5:7b" matches "qwen2.5:7b"; "llama3.1" matches "llama3.1:latest". */
const sameModel = (want: string, have: string) =>
  have === want || (!want.includes(':') && have === `${want}:latest`);

export class OllamaProvider implements LlmProvider {
  readonly name = 'ollama' as const;
  /** Local models are slower: let the rules answer first and ask the model only when they can't. */
  readonly mode: 'first' | 'fallback';
  private readonly schema = understandingFormat().schema;

  constructor(
    readonly model: string,
    private readonly url: string = DEFAULT_OLLAMA_URL,
    readonly timeoutMs: number = DEFAULT_OLLAMA_TIMEOUT_MS,
    mode: 'first' | 'fallback' = 'fallback',
    private readonly keepAlive: string = DEFAULT_OLLAMA_KEEP_ALIVE,
    /**
     * Let a thinking model (Qwen 3.5, Gemma 4, DeepSeek R1…) reason before
     * answering. Off by default: thinking adds seconds, and mapping one
     * sentence to the schema doesn't need it. Non-thinking models ignore false.
     */
    private readonly think: boolean = false,
  ) {
    this.mode = mode;
  }

  async ask(system: string, user: string): Promise<ProviderAnswer> {
    let res: Response;
    try {
      res = await fetch(`${this.url}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: JSON.stringify({
          model: this.model,
          stream: false,
          // Keep the model loaded through a class; loading takes seconds.
          keep_alive: this.keepAlive,
          think: this.think,
          format: this.schema,
          // num_ctx: the instructions alone are ~2k tokens; a smaller window silently cuts them.
          options: { temperature: 0, num_ctx: 8192, num_predict: 400 },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) return { error: 'timeout' };
      throw err;
    }
    if (!res.ok) throw new ProviderHttpError('Ollama', res.status, await res.text());
    return parseOllamaReply(await res.json());
  }

  /** Is Ollama up, and is the model downloaded? Never throws. */
  async status(): Promise<OllamaStatus> {
    try {
      const res = await fetch(`${this.url}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) return { reachable: false, hasModel: false };
      const body = (await res.json()) as { models?: { name?: string; model?: string }[] };
      const names = (body.models ?? []).flatMap((m) => [m.name ?? '', m.model ?? '']);
      return { reachable: true, hasModel: names.some((n) => sameModel(this.model, n)) };
    } catch {
      return { reachable: false, hasModel: false };
    }
  }

  /**
   * Load the model and process the (fixed) instructions now, so the first
   * sentence in class is as fast as the rest. Never throws.
   */
  async warmUp(system: string): Promise<void> {
    const timeoutMs = Math.max(this.timeoutMs, 120_000);
    try {
      await new OllamaProvider(this.model, this.url, timeoutMs, this.mode, this.keepAlive, this.think).ask(system, 'Teacher said: "good morning class"');
    } catch {
      /* Ollama not up yet: the first request will load it */
    }
  }
}
