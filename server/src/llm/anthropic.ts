/**
 * Claude via the Anthropic SDK, with structured outputs (messages.parse) so
 * the reply is schema-valid by construction.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { UnderstandingSchema, type LlmProvider, type ProviderAnswer } from '../understand.js';

export const DEFAULT_ANTHROPIC_MODEL = 'claude-haiku-5-5';

export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic' as const;
  readonly timeoutMs = 6000;
  readonly mode: 'first' | 'fallback';
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string = DEFAULT_ANTHROPIC_MODEL,
    mode: 'first' | 'fallback' = 'first',
  ) {
    this.mode = mode;
    // Short timeout: a class is waiting. The SDK's typed errors propagate to the route.
    this.client = new Anthropic({ apiKey, timeout: 8_000, maxRetries: 1 });
  }

  async ask(system: string, user: string): Promise<ProviderAnswer> {
    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 2048,
      // Fast classification-and-mapping task: low effort keeps latency down.
      output_config: { effort: 'low', format: zodOutputFormat(UnderstandingSchema) },
      system,
      messages: [{ role: 'user', content: user }],
    });
    // Claude Haiku 5.5 has no server-side refusal fallback: treat a refusal as "not understood".
    if (response.stop_reason === 'refusal') return { error: 'refusal' };
    return response.parsed_output ? { understanding: response.parsed_output } : { error: 'unparsed' };
  }
}
