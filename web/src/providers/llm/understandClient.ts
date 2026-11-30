import type { Intent, Language } from '../../core/types';
import type { BoardUnderstanding, Understander, UnderstandRequest } from '../../core/understand';

export type AiStatus = 'unknown' | 'ready' | 'key not set' | 'unavailable';

/** Which model understands speech, as the server reports it (never any key). */
export interface AiInfo {
  status: AiStatus;
  provider: 'anthropic' | 'openai' | 'gemini' | 'ollama' | 'none';
  model: string | null;
  mode: 'first' | 'fallback';
  timeoutMs: number;
  /** Why it isn't ready, e.g. "Ollama is not running". */
  detail: string | null;
  /** The server can relay speech to Sarvam (a Sarvam key is set). */
  sarvam?: boolean;
  /** The server can speak with Sarvam's voice (works even where live speech recognition can't). */
  sarvamVoice?: boolean;
}

export const NO_AI: AiInfo = { status: 'unknown', provider: 'none', model: null, mode: 'first', timeoutMs: 6000, detail: null };

/** Ask the server which model (if any) is ready. Never throws. */
export async function fetchAiInfo(): Promise<AiInfo> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return NO_AI;
    const body = (await res.json()) as {
      providers?: { llm?: string; stt?: string; tts?: string };
      llm?: { provider?: AiInfo['provider']; model?: string | null; mode?: AiInfo['mode'] | null; timeoutMs?: number | null; detail?: string | null };
    };
    const state = body.providers?.llm;
    return {
      status: state === 'ready' ? 'ready' : state === 'unavailable' ? 'unavailable' : 'key not set',
      provider: body.llm?.provider ?? 'none',
      model: body.llm?.model ?? null,
      mode: body.llm?.mode ?? 'first',
      timeoutMs: body.llm?.timeoutMs ?? 6000,
      detail: body.llm?.detail ?? null,
      sarvam: body.providers?.stt === 'ready',
      sarvamVoice: (body.providers?.tts ?? body.providers?.stt) === 'ready',
    };
  } catch {
    return NO_AI;
  }
}

interface ServerAction {
  action: Intent['action'];
  scene: Intent['scene'];
  control: Intent['control'] | null;
  params: Record<string, unknown>;
}

interface ServerUnderstanding {
  for_board?: boolean;
  actions?: ServerAction[];
  reply?: string | null;
  language?: Language;
  error?: string;
}


/**
 * Understander backed by POST /api/understand (Claude, OpenAI, Gemini or Ollama on the server).
 * Returns null on "key not set", errors and timeouts, so the pipeline falls
 * back to the rule parser and the board keeps working.
 */
export class ServerUnderstander implements Understander {
  constructor(private readonly info: () => AiInfo) {}

  isEnabled(): boolean {
    return this.info().status === 'ready';
  }

  mode(): 'first' | 'fallback' {
    return this.info().mode;
  }

  async understand(req: UnderstandRequest): Promise<BoardUnderstanding | null> {
    const ctrl = new AbortController();
    // The server's own model timeout, plus a second for the round trip; past it, the rules take over.
    const timer = setTimeout(() => ctrl.abort(), this.info().timeoutMs + 1000);
    try {
      const res = await fetch('/api/understand', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const body = (await res.json()) as ServerUnderstanding;
      if (body.error || body.for_board === undefined) return null;
      const language = body.language ?? 'en';
      const raw = req.alternatives[0] ?? '';
      return {
        forBoard: body.for_board,
        reply: body.reply ?? null,
        language,
        actions: (body.actions ?? []).map((a) => ({
          action: a.action,
          scene: a.scene,
          params: a.params ?? {},
          control: a.control ?? undefined,
          language,
          confidence: 0.8,
          source: 'llm' as const,
          corrected: [],
          raw,
          // The model decided this was meant for the board.
          addressed: true,
        })),
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
