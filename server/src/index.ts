import Anthropic from '@anthropic-ai/sdk';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { understand, type UnderstandRequest } from './understand.js';

const PORT = Number(process.env.PORT ?? 3000);
// A key copied straight from .env.example ("your-...-here") counts as not set.
function readKey(name: string): string {
  const value = process.env[name]?.trim() ?? '';
  return value && !value.startsWith('your-') ? value : '';
}
const ANTHROPIC_API_KEY = readKey('ANTHROPIC_API_KEY');
const SARVAM_API_KEY = readKey('SARVAM_API_KEY');

const here = path.dirname(fileURLToPath(import.meta.url));
// server/dist/index.js -> ../../web/dist (works locally and in the Docker image).
const webDist = process.env.WEB_DIST ?? path.resolve(here, '../../web/dist');

const app = express();
app.use(express.json({ limit: '32kb' }));

// Health check. Also tells the browser which optional providers have keys,
// so the UI can show "key not set" badges without ever seeing the keys.
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    providers: {
      llm: ANTHROPIC_API_KEY ? 'ready' : 'key not set',
      stt: SARVAM_API_KEY ? 'ready' : 'key not set',
    },
  });
});

const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.length <= 3 && v.every((x) => typeof x === 'string');

// Natural-language understanding (Claude-first). Without a key it answers
// "key not set" and the browser uses its rule parser alone.
app.post('/api/understand', async (req, res) => {
  const body = req.body as Partial<UnderstandRequest> | undefined;
  if (!body || !isStrings(body.alternatives)) {
    res.status(400).json({ error: 'alternatives required' });
    return;
  }
  if (!ANTHROPIC_API_KEY) {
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
    res.json(await understand(ANTHROPIC_API_KEY, request));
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
    } else {
      console.error('[boardbol] /api/understand:', err);
      res.status(500).json({ error: 'llm unavailable' });
    }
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

app.listen(PORT, () => {
  console.log(`[boardbol] listening on http://localhost:${PORT}`);
  console.log(`[boardbol] Claude understanding: ${ANTHROPIC_API_KEY ? 'ready' : 'key not set (rules only)'}`);
  console.log(`[boardbol] Sarvam STT:   ${SARVAM_API_KEY ? 'ready' : 'key not set'}`);
});
