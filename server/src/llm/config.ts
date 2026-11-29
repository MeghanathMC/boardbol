/**
 * Which model understands speech, chosen from the environment:
 *
 *   LLM_PROVIDER=auto (default)  The first one with a key or model set, in
 *                                this order: Claude, OpenAI, Gemini, Ollama.
 *                                None set: rules only.
 *   LLM_PROVIDER=anthropic       Claude (needs ANTHROPIC_API_KEY). Also "claude".
 *   LLM_PROVIDER=openai          OpenAI (needs OPENAI_API_KEY). Also "chatgpt", "gpt".
 *   LLM_PROVIDER=gemini          Gemini (needs GEMINI_API_KEY or GOOGLE_API_KEY). Also "google".
 *   LLM_PROVIDER=ollama          A local open model (needs OLLAMA_MODEL).
 *   LLM_PROVIDER=none            Rules only. Also "rules".
 *
 * LLM_MODE=first|fallback overrides when the model is asked: 'first' (the
 * default for the cloud models) sends every sentence to it; 'fallback' (the
 * default for Ollama, as local models are slower) lets the rules answer first.
 *
 * With none, the browser's rule parser handles every command shown in the
 * cheat sheet, so the app always works.
 */
import { AnthropicProvider, DEFAULT_ANTHROPIC_MODEL } from './anthropic.js';
import { DEFAULT_GEMINI_MODEL, GeminiProvider } from './gemini.js';
import { DEFAULT_OLLAMA_KEEP_ALIVE, DEFAULT_OLLAMA_TIMEOUT_MS, DEFAULT_OLLAMA_URL, OllamaProvider } from './ollama.js';
import { DEFAULT_OPENAI_MODEL, OpenAIProvider } from './openai.js';

export type LlmMode = 'first' | 'fallback';

export type ProviderChoice =
  | { kind: 'anthropic'; apiKey: string; model: string; mode: LlmMode }
  | { kind: 'openai'; apiKey: string; model: string; mode: LlmMode; effort: string }
  | { kind: 'gemini'; apiKey: string; model: string; mode: LlmMode }
  | { kind: 'ollama'; url: string; model: string; timeoutMs: number; mode: LlmMode; keepAlive: string; think: boolean }
  | { kind: 'none'; reason: string };

/** A value copied straight from .env.example ("your-...-here") counts as not set. */
export function readValue(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim() ?? '';
  return value && !value.startsWith('your-') ? value : '';
}

export function chooseProvider(env: NodeJS.ProcessEnv): ProviderChoice {
  const wanted = (readValue(env, 'LLM_PROVIDER') || 'auto').toLowerCase();
  const anthropicKey = readValue(env, 'ANTHROPIC_API_KEY');
  const openaiKey = readValue(env, 'OPENAI_API_KEY');
  const geminiKey = readValue(env, 'GEMINI_API_KEY') || readValue(env, 'GOOGLE_API_KEY');
  const ollamaModel = readValue(env, 'OLLAMA_MODEL');
  const modeEnv = readValue(env, 'LLM_MODE').toLowerCase();
  const mode = (fallback: LlmMode): LlmMode => (modeEnv === 'first' || modeEnv === 'fallback' ? modeEnv : fallback);

  const anthropic = (): ProviderChoice =>
    anthropicKey
      ? { kind: 'anthropic', apiKey: anthropicKey, model: readValue(env, 'ANTHROPIC_MODEL') || DEFAULT_ANTHROPIC_MODEL, mode: mode('first') }
      : { kind: 'none', reason: 'ANTHROPIC_API_KEY not set' };
  const openai = (): ProviderChoice => {
    if (!openaiKey) return { kind: 'none', reason: 'OPENAI_API_KEY not set' };
    const model = readValue(env, 'OPENAI_MODEL') || DEFAULT_OPENAI_MODEL;
    // 'none' is right for the default model; another model keeps its own default unless told.
    const effortEnv = env.OPENAI_REASONING_EFFORT;
    const effort = effortEnv !== undefined ? effortEnv.trim() : model === DEFAULT_OPENAI_MODEL ? 'none' : '';
    return { kind: 'openai', apiKey: openaiKey, model, mode: mode('first'), effort };
  };
  const gemini = (): ProviderChoice =>
    geminiKey
      ? { kind: 'gemini', apiKey: geminiKey, model: readValue(env, 'GEMINI_MODEL') || DEFAULT_GEMINI_MODEL, mode: mode('first') }
      : { kind: 'none', reason: 'GEMINI_API_KEY not set' };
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
      think: readValue(env, 'OLLAMA_THINK').toLowerCase() === 'true',
    };
  };

  switch (wanted) {
    case 'anthropic':
    case 'claude':
      return anthropic();
    case 'openai':
    case 'chatgpt':
    case 'gpt':
      return openai();
    case 'gemini':
    case 'google':
      return gemini();
    case 'ollama':
      return ollama();
    case 'none':
    case 'rules':
      return { kind: 'none', reason: 'LLM_PROVIDER=none' };
    default:
      if (anthropicKey) return anthropic();
      if (openaiKey) return openai();
      if (geminiKey) return gemini();
      if (ollamaModel) return ollama();
      return { kind: 'none', reason: 'no API key (ANTHROPIC, OPENAI or GEMINI) or OLLAMA_MODEL set' };
  }
}

export type Provider = AnthropicProvider | OpenAIProvider | GeminiProvider | OllamaProvider;

export function createProvider(choice: ProviderChoice): Provider | null {
  switch (choice.kind) {
    case 'anthropic':
      return new AnthropicProvider(choice.apiKey, choice.model, choice.mode);
    case 'openai':
      return new OpenAIProvider(choice.apiKey, choice.model, choice.mode, choice.effort);
    case 'gemini':
      return new GeminiProvider(choice.apiKey, choice.model, choice.mode);
    case 'ollama':
      return new OllamaProvider(choice.model, choice.url, choice.timeoutMs, choice.mode, choice.keepAlive, choice.think);
    default:
      return null;
  }
}
