/**
 * Shared bits for providers called over plain HTTP (OpenAI, Gemini, Ollama).
 */

/** A non-2xx answer from a model API. The route maps 401/403 and 429 to clear errors. */
export class ProviderHttpError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number,
    /** The full response body (the message keeps only its start). */
    readonly body: string,
  ) {
    super(`${provider} ${status}: ${body.replace(/\s+/g, ' ').slice(0, 200)}`);
    this.name = 'ProviderHttpError';
  }
}

/** POST JSON with a timeout. Returns null on timeout; throws ProviderHttpError on a bad status. */
export async function postJson(provider: string, url: string, headers: Record<string, string>, body: unknown, timeoutMs: number): Promise<unknown | null> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) return null;
    throw err;
  }
  if (!res.ok) throw new ProviderHttpError(provider, res.status, await res.text());
  return res.json();
}

/**
 * The schema with `type: "string"` added to bare enums. Strict JSON-schema
 * modes (OpenAI, Gemini) want every node typed; the meaning doesn't change.
 */
export function typedSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(typedSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) out[k] = k === 'enum' ? v : typedSchema(v);
  if (Array.isArray(out.enum) && !('type' in out) && out.enum.every((e) => typeof e === 'string')) out.type = 'string';
  return out;
}
