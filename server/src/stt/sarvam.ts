/**
 * Sarvam speech-to-text (saaras:v4, realtime), relayed through this server
 * so the API key never reaches the browser.
 *
 *   browser --(binary: 16 kHz mono 16-bit PCM)--> /ws/stt --(JSON, base64)--> Sarvam
 *   browser <--(JSON: partial / final / error)-- /ws/stt <--(events)-- Sarvam
 *
 * mode "translit" writes Hindi speech in Roman letters ("12 ko search karo"),
 * which is what BoardBol's rules understand; English stays English.
 */
import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer, type RawData } from 'ws';

export const SARVAM_STT_URL = 'wss://api.sarvam.ai/speech-to-text-realtime/ws';
export const DEFAULT_SARVAM_STT_MODEL = 'saaras:v4';
export const DEFAULT_SARVAM_STT_MODE = 'translit';

export interface SttOptions {
  apiKey: string;
  model: string;
  mode: string;
  /** Override for tests. */
  url?: string;
}

/** What the browser receives. */
export type SttMessage =
  | { type: 'ready' }
  | { type: 'partial'; text: string; language: string | null }
  | { type: 'final'; text: string; language: string | null }
  | { type: 'error'; code: 'auth' | 'quota' | 'rate' | 'network' | 'bad_request'; message: string };

/** "hi-IN", "en-IN" or auto-detect: the teacher may switch mid-sentence. */
export function upstreamUrl(o: SttOptions, lang: string | null): string {
  const q = new URLSearchParams({
    language_code: lang === 'hi-IN' || lang === 'en-IN' ? lang : 'auto',
    model: o.model,
    mode: o.mode,
    encoding: 'linear16',
    sample_rate: '16000',
    stream_type: 'balanced',
    // A teacher pauses mid-thought; wait a little longer than the default before ending the sentence.
    silence_duration_ms: '800',
  });
  return `${o.url ?? SARVAM_STT_URL}?${q.toString()}`;
}

/** Turn one Sarvam event into what the browser needs, or null to drop it. */
export function mapUpstream(raw: string): SttMessage | null {
  let e: { event?: string; text?: string; language?: string | null; code?: string; message?: string; status_code?: number; is_fatal?: boolean };
  try {
    e = JSON.parse(raw);
  } catch {
    return null;
  }
  switch (e.event) {
    case 'session.begin':
      return { type: 'ready' };
    case 'transcript.partial':
      return e.text ? { type: 'partial', text: e.text, language: e.language ?? null } : null;
    case 'transcript.final':
      return { type: 'final', text: e.text ?? '', language: e.language ?? null };
    case 'error': {
      if (e.is_fatal === false) return null;
      const s = e.status_code;
      const code = s === 403 ? 'auth' : s === 402 ? 'quota' : s === 429 ? 'rate' : s === 400 ? 'bad_request' : 'network';
      return { type: 'error', code, message: e.message ?? 'speech service error' };
    }
    default:
      return null;
  }
}

/** Attach /ws/stt to the HTTP server. Each browser connection gets its own Sarvam session. */
export function attachSarvamStt(server: Server, opts: SttOptions): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws/stt', maxPayload: 64 * 1024 });

  wss.on('connection', (client: WebSocket, req: IncomingMessage) => {
    const lang = new URL(req.url ?? '', 'http://x').searchParams.get('lang');
    const send = (m: SttMessage) => {
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(m));
    };
    const upstream = new WebSocket(upstreamUrl(opts, lang), { headers: { 'api-subscription-key': opts.apiKey } });
    const queued: string[] = [];

    upstream.on('open', () => {
      for (const q of queued.splice(0)) upstream.send(q);
    });
    upstream.on('message', (data: RawData) => {
      const m = mapUpstream(data.toString());
      if (m) send(m);
    });
    upstream.on('unexpected-response', (_r, res) => {
      const s = res.statusCode ?? 0;
      send({ type: 'error', code: s === 403 || s === 401 ? 'auth' : s === 402 ? 'quota' : s === 429 ? 'rate' : 'network', message: `speech service answered ${s}` });
      client.close();
    });
    upstream.on('close', (code) => {
      // 1003: bad key, or a rate/quota limit.
      if (code === 1003) send({ type: 'error', code: 'auth', message: 'speech service refused the key or the limit was reached' });
      if (client.readyState === WebSocket.OPEN) client.close();
    });
    upstream.on('error', () => {
      send({ type: 'error', code: 'network', message: 'could not reach the speech service' });
    });

    client.on('message', (data: RawData, isBinary: boolean) => {
      if (!isBinary) return;
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
      const frame = JSON.stringify({ event: 'audio_input', audio: buf.toString('base64') });
      if (upstream.readyState === WebSocket.OPEN) upstream.send(frame);
      else if (upstream.readyState === WebSocket.CONNECTING && queued.length < 50) queued.push(frame);
    });
    client.on('close', () => {
      if (upstream.readyState === WebSocket.OPEN) {
        upstream.send(JSON.stringify({ event: 'end' }));
        upstream.close();
      } else if (upstream.readyState === WebSocket.CONNECTING) upstream.terminate();
    });
  });

  return wss;
}
