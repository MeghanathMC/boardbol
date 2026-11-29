import Anthropic from '@anthropic-ai/sdk';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chooseProvider, createProvider, readValue } from './llm/config.js';
import { ProviderHttpError } from './llm/http.js';
import { OllamaProvider } from './llm/ollama.js';
import { attachSarvamStt, DEFAULT_SARVAM_STT_MODE, DEFAULT_SARVAM_STT_MODEL } from './stt/sarvam.js';
import { DEFAULT_SARVAM_TTS_MODEL, DEFAULT_SARVAM_TTS_SPEAKER, MAX_TTS_CHARS, sarvamSpeak } from './tts/sarvam.js';
import { SYSTEM, understand, type UnderstandRequest } from './understand.js';

const PORT = Number(process.env.PORT ?? 3000);
const SARVAM_API_KEY = readValue(process.env, 'SARVAM_API_KEY');

// Which model understands free speech: Claude, OpenAI, Gemini, a local Ollama model, or none (rules only).
const choice = chooseProvider(process.env);
const provider = createProvider(choice);

/** Ollama can be down or missing the model; check at most every 15 s. */
let ollamaCheck: { at: number; ok: boolean; detail: string } | null = null;
async function llmStatus(): Promise<{ state: 'ready' | 'key not set' | 'unavailable'; detail: string }> {
  if (!provider) return { state: 'key not set', detail: choice.kind === 'none' ? choice.reason : '' };
  if (!(provider instanceof OllamaProvider)) return { state: 'ready', detail: '' };
  if (!ollamaCheck || Date.now() - ollamaCheck.at > 15_000) {
    const st = await provider.status();
    const detail = !st.reachable
      ? 'Ollama is not running or not reachable'
      : !st.hasModel
        ? `model ${provider.model} is not downloaded (run: ollama pull ${provider.model})`
        : '';
    ollamaCheck = { at: Date.now(), ok: st.reachable && st.hasModel, detail };
  }
  return ollamaCheck.ok ? { state: 'ready', detail: '' } : { state: 'unavailable', detail: ollamaCheck.detail };
}

const here = path.dirname(fileURLToPath(import.meta.url));
// server/dist/index.js -> ../../web/dist (works locally and in the Docker image).
const webDist = process.env.WEB_DIST ?? path.resolve(here, '../../web/dist');

const app = express();
app.use(express.json({ limit: '32kb' }));

// Health check. Tells the browser which model (if any) understands speech and
// how long to wait for it, without ever exposing keys.
app.get('/api/health', async (_req, res) => {
  const llm = await llmStatus();
  res.json({
    ok: true,
    providers: {
      llm: llm.state,
      stt: SARVAM_API_KEY ? 'ready' : 'key not set',
    },
    llm: {
      provider: provider?.name ?? 'none',
      model: provider?.model ?? null,
      timeoutMs: provider?.timeoutMs ?? null,
      mode: provider?.mode ?? null,
      detail: llm.detail || null,
    },
  });
});

const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.length <= 3 && v.every((x) => typeof x === 'string');

// Natural-language understanding (Claude, OpenAI, Gemini or Ollama). With neither it answers
// "key not set" and the browser uses its rule parser alone.
app.post('/api/understand', async (req, res) => {
  const body = req.body as Partial<UnderstandRequest> | undefined;
  if (!body || !isStrings(body.alternatives)) {
    res.status(400).json({ error: 'alternatives required' });
    return;
  }
  if (!provider) {
    res.json({ error: 'key not set' });
    return;
  }
  const request: UnderstandRequest = {
    alternatives: body.alternatives.map((a) => a.slice(0, 300)),
    board: body.board ?? null,
    history: Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((h) => h && typeof h.said === 'string' && typeof h.did === 'string')
          .map((h) => ({ said: h.said.slice(0, 200), did: h.did.slice(0, 200) }))
      : [],
  };
  try {
    res.json(await understand(provider, request));
  } catch (err) {
    // Most specific first. The browser falls back to its rules on any error.
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('[boardbol] /api/understand: invalid ANTHROPIC_API_KEY');
      res.status(502).json({ error: 'invalid key' });
    } else if (err instanceof Anthropic.RateLimitError) {
      res.status(503).json({ error: 'rate limited' });
    } else if (err instanceof Anthropic.APIError) {
      console.error(`[boardbol] /api/understand: API error ${err.status}: ${err.message}`);
      res.status(502).json({ error: 'llm error' });
    } else if (err instanceof ProviderHttpError && (err.status === 401 || err.status === 403 || err.body.includes('API_KEY_INVALID'))) {
      console.error(`[boardbol] /api/understand: ${err.provider} rejected the API key (${err.status})`);
      res.status(502).json({ error: 'invalid key' });
    } else if (err instanceof ProviderHttpError && err.status === 429) {
      console.warn(`[boardbol] /api/understand: ${err.provider} rate limit reached (429); the rules answer meanwhile`);
      res.status(503).json({ error: 'rate limited' });
    } else if (err instanceof ProviderHttpError && (err.status === 503 || err.status === 529)) {
      console.warn(`[boardbol] /api/understand: ${err.provider} is overloaded (${err.status}); the rules answer meanwhile`);
      res.status(503).json({ error: 'model busy' });
    } else {
      // Model not found, Ollama down, or anything unexpected.
      console.error('[boardbol] /api/understand:', err instanceof Error ? err.message : err);
      ollamaCheck = null;
      res.status(502).json({ error: 'llm unavailable' });
    }
  }
});

// BoardBol's voice by Sarvam: MP3 for one caption or reply. Without a key the
// browser uses the laptop's own voice.
const ttsOptions = {
  apiKey: SARVAM_API_KEY,
  model: readValue(process.env, 'SARVAM_TTS_MODEL') || DEFAULT_SARVAM_TTS_MODEL,
  speaker: readValue(process.env, 'SARVAM_TTS_SPEAKER') || DEFAULT_SARVAM_TTS_SPEAKER,
};
app.post('/api/tts', async (req, res) => {
  const body = req.body as { text?: unknown; lang?: unknown } | undefined;
  const text = typeof body?.text === 'string' ? body.text : '';
  if (!text.trim() || text.length > MAX_TTS_CHARS) {
    res.status(400).json({ error: 'text required (up to 600 characters)' });
    return;
  }
  if (!SARVAM_API_KEY) {
    res.status(404).json({ error: 'key not set' });
    return;
  }
  try {
    const audio = await sarvamSpeak(ttsOptions, text, body?.lang === 'hi-IN' ? 'hi-IN' : 'en-IN');
    res.set({ 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400' }).send(audio);
  } catch (err) {
    const status = err instanceof ProviderHttpError ? err.status : 0;
    if (status) console.warn(`[boardbol] /api/tts: Sarvam ${status}`);
    res.status(status === 403 || status === 401 ? 502 : status === 429 || status === 402 ? 503 : 502).json({ error: 'voice unavailable' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'not found' });
});

if (existsSync(webDist)) {
  app.use(express.static(webDist));
  // Single-page app: every other path gets index.html.
  app.get('*', (_req, res) => {
    res.sendFile(path.join(webDist, 'index.html'));
  });
} else {
  console.warn(`[boardbol] ${webDist} not found — run "npm run build" to serve the web app.`);
}

const server = app.listen(PORT, () => {
  console.log(`[boardbol] listening on http://localhost:${PORT}`);
  if (provider) {
    console.log(`[boardbol] Understanding: ${provider.name} · ${provider.model} (${provider.mode === 'first' ? 'model first' : 'rules first, model as fallback'})`);
  } else {
    console.log(`[boardbol] Understanding: rules only (${choice.kind === 'none' ? choice.reason : ''})`);
  }
  if (provider instanceof OllamaProvider) {
    void provider.status().then((st) => {
      if (!st.reachable) console.warn('[boardbol] Ollama is not reachable yet; rules are used until it is.');
      else if (!st.hasModel) console.warn(`[boardbol] Ollama has no ${provider.model}. Run: ollama pull ${provider.model}`);
      else void provider.warmUp(SYSTEM).then(() => console.log(`[boardbol] ${provider.model} is loaded and ready.`));
    });
  }
  console.log(`[boardbol] Speech: ${SARVAM_API_KEY ? `Sarvam ${process.env.SARVAM_STT_MODEL || DEFAULT_SARVAM_STT_MODEL}` : "the browser's own recognition (no SARVAM_API_KEY)"}`);
});

// Sarvam speech-to-text for the browser, through this server so the key stays here.
if (SARVAM_API_KEY) {
  attachSarvamStt(server, {
    apiKey: SARVAM_API_KEY,
    model: readValue(process.env, 'SARVAM_STT_MODEL') || DEFAULT_SARVAM_STT_MODEL,
    mode: readValue(process.env, 'SARVAM_STT_MODE') || DEFAULT_SARVAM_STT_MODE,
  });
}
