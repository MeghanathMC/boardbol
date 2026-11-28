import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

// LLM fallback for sentences the rule parser misses. Wired to Claude in T32;
// until then, and always when no key is set, it reports "key not set".
app.post('/api/parse', (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (!text) {
    res.status(400).json({ error: 'text required' });
    return;
  }
  if (!ANTHROPIC_API_KEY) {
    res.json({ error: 'key not set' });
    return;
  }
  res.status(501).json({ error: 'not implemented' });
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
  console.log(`[boardbol] LLM fallback: ${ANTHROPIC_API_KEY ? 'ready' : 'key not set'}`);
  console.log(`[boardbol] Sarvam STT:   ${SARVAM_API_KEY ? 'ready' : 'key not set'}`);
});
