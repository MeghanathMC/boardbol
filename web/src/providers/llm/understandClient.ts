import type { Intent, Language } from '../../core/types';
import type { BoardUnderstanding, Understander, UnderstandRequest } from '../../core/understand';

export type AiStatus = 'unknown' | 'ready' | 'key not set';

/** Ask the server whether Claude understanding has a key. Never throws. */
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

/** A voice command needs an answer fast; past this the rules take over. */
const TIMEOUT_MS = 6000;

/**
 * Understander backed by POST /api/understand (Claude Haiku 5.5 on the server).
 * Returns null on "key not set", errors and timeouts, so the pipeline falls
 * back to the rule parser and the board keeps working.
 */
export class ServerUnderstander implements Understander {
  constructor(private readonly enabled: () => boolean) {}

  isEnabled(): boolean {
    return this.enabled();
  }

  async understand(req: UnderstandRequest): Promise<BoardUnderstanding | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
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
