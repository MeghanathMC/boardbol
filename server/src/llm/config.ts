/**
 * Which model understands speech, chosen from the environment:
 *
 *   LLM_PROVIDER=auto (default)  Claude if ANTHROPIC_API_KEY is set, else
 *                                Ollama if OLLAMA_MODEL is set, else none.
 *   LLM_PROVIDER=anthropic       Claude (needs ANTHROPIC_API_KEY).
 *   LLM_PROVIDER=ollama          A local open model (needs OLLAMA_MODEL).
 *   LLM_PROVIDER=none            Rules only.
 *
 * LLM_MODE=first|fallback overrides when the model is asked: 'first' (the
 * default for Claude) sends every sentence to it; 'fallback' (the default for
 * Ollama, as local models are slower) lets the rules answer first.
 *
 * With none, the browser's rule parser handles every command shown in the
 * cheat sheet, so the app always works.
 */
import { AnthropicProvider, DEFAULT_ANTHROPIC_MODEL } from './anthropic.js';
import { DEFAULT_OLLAMA_KEEP_ALIVE, DEFAULT_OLLAMA_TIMEOUT_MS, DEFAULT_OLLAMA_URL, OllamaProvider } from './ollama.js';

export type LlmMode = 'first' | 'fallback';

export type ProviderChoice =
  | { kind: 'anthropic'; apiKey: string; model: string; mode: LlmMode }
  | { kind: 'ollama'; url: string; model: string; timeoutMs: number; mode: LlmMode; keepAlive: string }
  | { kind: 'none'; reason: string };

/** A value copied straight from .env.example ("your-...-here") counts as not set. */
export function readValue(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim() ?? '';
  return value && !value.startsWith('your-') ? value : '';
}

export function chooseProvider(env: NodeJS.ProcessEnv): ProviderChoice {
  const wanted = (readValue(env, 'LLM_PROVIDER') || 'auto').toLowerCase();
  const apiKey = readValue(env, 'ANTHROPIC_API_KEY');
  const ollamaModel = readValue(env, 'OLLAMA_MODEL');
  const modeEnv = readValue(env, 'LLM_MODE').toLowerCase();
  const mode = (fallback: LlmMode): LlmMode => (modeEnv === 'first' || modeEnv === 'fallback' ? modeEnv : fallback);
  const anthropic = (): ProviderChoice =>
    apiKey
      ? { kind: 'anthropic', apiKey, model: readValue(env, 'ANTHROPIC_MODEL') || DEFAULT_ANTHROPIC_MODEL, mode: mode('first') }
      : { kind: 'none', reason: 'ANTHROPIC_API_KEY not set' };
  const ollama = (): ProviderChoice => {
    if (!ollamaModel) return { kind: 'none', reason: 'OLLAMA_MODEL not set' };
    const timeout = Number(readValue(env, 'OLLAMA_TIMEOUT_MS'));
    return {
      kind: 'ollama',
      url: (readValue(env, 'OLLAMA_URL') || DEFAULT_OLLAMA_URL).replace(/\/+$/, ''),
      model: ollamaModel,
      timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_OLLAMA_TIMEOUT_MS,
      mode: mode('fallback'),
      keepAlive: readValue(env, 'OLLAMA_KEEP_ALIVE') || DEFAULT_OLLAMA_KEEP_ALIVE,
    };
  };

  switch (wanted) {
    case 'anthropic':
    case 'claude':
      return anthropic();
    case 'ollama':
      return ollama();
    case 'none':
    case 'rules':
      return { kind: 'none', reason: 'LLM_PROVIDER=none' };
    default:
      if (apiKey) return anthropic();
      if (ollamaModel) return ollama();
      return { kind: 'none', reason: 'no ANTHROPIC_API_KEY or OLLAMA_MODEL' };
  }
}

export function createProvider(choice: ProviderChoice): AnthropicProvider | OllamaProvider | null {
  if (choice.kind === 'anthropic') return new AnthropicProvider(choice.apiKey, choice.model, choice.mode);
  if (choice.kind === 'ollama') {
    return new OllamaProvider(choice.model, choice.url, choice.timeoutMs, choice.mode, choice.keepAlive);
  }
  return null;
}
