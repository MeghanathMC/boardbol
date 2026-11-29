/**
 * Google Gemini through generateContent with structured output
 * (responseMimeType + responseJsonSchema). The reply is validated again with
 * zod before anything reaches the board.
 */
import { understandingFormat, UnderstandingSchema, type LlmProvider, type ProviderAnswer } from '../understand.js';
import { postJson, typedSchema } from './http.js';

/** Google's fastest stable 3.5 model (aistudio.google.com/docs/models, Nov 2026); thinks minimally by default. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta';

/** Read the JSON text out of a generateContent answer; a safety block counts as a refusal. */
export function parseGeminiReply(body: unknown): ProviderAnswer {
  const b = body as {
    promptFeedback?: { blockReason?: string };
    candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
  } | null;
  if (b?.promptFeedback?.blockReason) return { error: 'refusal' };
  const cand = b?.candidates?.[0];
  if (cand?.finishReason === 'SAFETY' || cand?.finishReason === 'PROHIBITED_CONTENT') return { error: 'refusal' };
  const text = (cand?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  if (!text) return { error: 'unparsed' };
  try {
    const parsed = UnderstandingSchema.safeParse(JSON.parse(text));
    return parsed.success ? { understanding: parsed.data } : { error: 'unparsed' };
  } catch {
    return { error: 'unparsed' };
  }
}

export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini' as const;
  readonly timeoutMs = 6000;
  private readonly schema = typedSchema(understandingFormat().schema);

  constructor(
    private readonly apiKey: string,
    readonly model: string = DEFAULT_GEMINI_MODEL,
    readonly mode: 'first' | 'fallback' = 'first',
    private readonly url: string = DEFAULT_GEMINI_URL,
  ) {}

  async ask(system: string, user: string): Promise<ProviderAnswer> {
    const body = await postJson(
      'Gemini',
      `${this.url}/models/${encodeURIComponent(this.model)}:generateContent`,
      // Header, not a ?key= query parameter, so the key never lands in URL logs.
      { 'x-goog-api-key': this.apiKey },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
          responseJsonSchema: this.schema,
        },
      },
      this.timeoutMs,
    );
    return body === null ? { error: 'timeout' } : parseGeminiReply(body);
  }
}
