/**
 * OpenAI (ChatGPT) models through the Responses API, with Structured Outputs
 * (strict JSON schema), so the reply has the same shape a Claude answer has.
 * It is validated again with zod before anything reaches the board.
 */
import { understandingFormat, UnderstandingSchema, type LlmProvider, type ProviderAnswer } from '../understand.js';
import { postJson, typedSchema } from './http.js';

/** OpenAI's model for "focused, high-volume tasks" (developers.openai.com, Nov 2026). */
export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';
export const DEFAULT_OPENAI_URL = 'https://api.openai.com/v1';

/** Read the JSON text (or a refusal) out of a Responses API answer. */
export function parseOpenAIReply(body: unknown): ProviderAnswer {
  const output = (body as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] } | null)?.output;
  if (!Array.isArray(output)) return { error: 'unparsed' };
  const parts = output.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []);
  if (parts.some((p) => p.type === 'refusal')) return { error: 'refusal' };
  const text = parts.find((p) => p.type === 'output_text')?.text;
  if (typeof text !== 'string') return { error: 'unparsed' };
  try {
    const parsed = UnderstandingSchema.safeParse(JSON.parse(text));
    return parsed.success ? { understanding: parsed.data } : { error: 'unparsed' };
  } catch {
    return { error: 'unparsed' };
  }
}

export class OpenAIProvider implements LlmProvider {
  readonly name = 'openai' as const;
  readonly timeoutMs = 6000;
  private readonly schema = typedSchema(understandingFormat().schema);

  constructor(
    private readonly apiKey: string,
    readonly model: string = DEFAULT_OPENAI_MODEL,
    readonly mode: 'first' | 'fallback' = 'first',
    /** Reasoning effort; '' leaves the model's default. Short mapping task: 'none' keeps it fast. */
    private readonly effort: string = 'none',
    private readonly url: string = DEFAULT_OPENAI_URL,
  ) {}

  async ask(system: string, user: string): Promise<ProviderAnswer> {
    const body = await postJson(
      'OpenAI',
      `${this.url}/responses`,
      { authorization: `Bearer ${this.apiKey}` },
      {
        model: this.model,
        instructions: system,
        input: user,
        store: false,
        max_output_tokens: 1024,
        ...(this.effort ? { reasoning: { effort: this.effort } } : {}),
        text: { format: { type: 'json_schema', name: 'understanding', strict: true, schema: this.schema } },
      },
      this.timeoutMs,
    );
    return body === null ? { error: 'timeout' } : parseOpenAIReply(body);
  }
}
