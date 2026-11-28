import type { Intent, IntentLLM, Language } from '../../core/types';

export type AiStatus = 'unknown' | 'ready' | 'key not set';

/** Ask the server whether the optional Claude fallback has a key. Never throws. */
export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return 'unknown';
    const body = (await res.json()) as { providers?: { llm?: string } };
    return body.providers?.llm === 'ready' ? 'ready' : 'key not set';
  } catch {
    return 'unknown';
  }
}

interface ServerIntent {
  action: Intent['action'];
  scene: Intent['scene'];
  control: Intent['control'] | null;
  language: Language;
  params: Record<string, unknown>;
}

const TIMEOUT_MS = 6000;

/**
 * IntentLLM backed by POST /api/parse (T32). Called by the pipeline only when
 * no rule matched; returns null for "not understood", "key not set", errors
 * and timeouts, so the pipeline falls back to its normal "unsupported" reply.
 */
export class ApiParseLLM implements IntentLLM {
  constructor(private readonly isEnabled: () => boolean) {}

  async parse(raw: string): Promise<Intent | null> {
    if (!this.isEnabled()) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: raw }),
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { intent?: ServerIntent | null; error?: string };
      const i = body.intent;
      if (!i) return null;
      return {
        action: i.action,
        scene: i.scene,
        params: i.params ?? {},
        control: i.control ?? undefined,
        language: i.language,
        // Below the rule parser's typical score: the model guessed the phrasing.
        confidence: 0.75,
        source: 'llm',
        corrected: [],
        raw,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
