import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { app, choice, provider, SARVAM_API_KEY } from './app.js';
import { readValue } from './llm/config.js';
import { OllamaProvider } from './llm/ollama.js';
import { attachSarvamStt, DEFAULT_SARVAM_STT_MODE, DEFAULT_SARVAM_STT_MODEL } from './stt/sarvam.js';
import { SYSTEM } from './understand.js';

const PORT = Number(process.env.PORT ?? 3000);

const here = path.dirname(fileURLToPath(import.meta.url));
// server/dist/index.js -> ../../web/dist (works locally and in the Docker image).
const webDist = process.env.WEB_DIST ?? path.resolve(here, '../../web/dist');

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
  const ollama = provider instanceof OllamaProvider ? provider : null;
  if (ollama) {
    void ollama.status().then((st) => {
      if (!st.reachable) console.warn('[boardbol] Ollama is not reachable yet; rules are used until it is.');
      else if (!st.hasModel) console.warn(`[boardbol] Ollama has no ${ollama.model}. Run: ollama pull ${ollama.model}`);
      else void ollama.warmUp(SYSTEM).then(() => console.log(`[boardbol] ${ollama.model} is loaded and ready.`));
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
