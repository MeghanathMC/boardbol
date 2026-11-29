import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket, WebSocketServer } from 'ws';
import { attachSarvamStt, mapUpstream, upstreamUrl, type SttMessage } from './sarvam.js';

describe('Sarvam speech-to-text relay', () => {
  it('asks Sarvam for romanised text (translit), 16 kHz PCM, the teacher’s language or auto', () => {
    const o = { apiKey: 'k', model: 'saaras:v4', mode: 'translit' };
    const u = new URL(upstreamUrl(o, 'hi-IN'));
    expect(u.origin + u.pathname).toBe('wss://api.sarvam.ai/speech-to-text-realtime/ws');
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ language_code: 'hi-IN', model: 'saaras:v4', mode: 'translit', encoding: 'linear16', sample_rate: '16000' });
    expect(new URL(upstreamUrl(o, 'fr-FR')).searchParams.get('language_code')).toBe('auto');
    expect(upstreamUrl(o, 'en-IN')).not.toContain('k&');
  });

  it.each([
    ['{"event":"session.begin","request_id":"r"}', { type: 'ready' }],
    ['{"event":"transcript.partial","text":"12 ko","language":"hi-IN"}', { type: 'partial', text: '12 ko', language: 'hi-IN' }],
    ['{"event":"transcript.final","text":"12 ko search karo","language":"hi-IN"}', { type: 'final', text: '12 ko search karo', language: 'hi-IN' }],
    ['{"event":"error","status_code":403,"is_fatal":true,"message":"invalid key"}', { type: 'error', code: 'auth', message: 'invalid key' }],
    ['{"event":"error","status_code":402,"message":"no credit"}', { type: 'error', code: 'quota', message: 'no credit' }],
    ['{"event":"error","code":"chunk_too_large","is_fatal":false}', null],
    ['{"event":"vad.speech_start"}', null],
    ['not json', null],
  ])('%s', (raw, expected) => expect(mapUpstream(raw)).toEqual(expected));

  describe('end to end, against a fake Sarvam', () => {
    let app: Server;
    let fake: WebSocketServer;
    afterEach(async () => {
      await new Promise((r) => fake?.close(() => r(null)));
      await new Promise((r) => app?.close(() => r(null)));
    });

    it('audio goes up as base64 JSON with the key in a header; transcripts come back; the key never reaches the browser', async () => {
      const seen: { header?: string; frames: { event: string; audio?: string }[] } = { frames: [] };
      fake = new WebSocketServer({ port: 0 });
      fake.on('connection', (ws, req) => {
        seen.header = req.headers['api-subscription-key'] as string;
        ws.send(JSON.stringify({ event: 'session.begin', request_id: 'r1' }));
        ws.on('message', (d) => {
          const m = JSON.parse(d.toString());
          seen.frames.push(m);
          if (m.event === 'audio_input') {
            ws.send(JSON.stringify({ event: 'transcript.partial', text: '12 ko', language: 'hi-IN' }));
            ws.send(JSON.stringify({ event: 'transcript.final', text: '12 ko search karo', language: 'hi-IN' }));
          }
        });
      });
      await new Promise((r) => fake.once('listening', r));
      const fakeUrl = `ws://127.0.0.1:${(fake.address() as AddressInfo).port}`;

      app = createServer();
      attachSarvamStt(app, { apiKey: 'secret-key', model: 'saaras:v4', mode: 'translit', url: fakeUrl });
      await new Promise<void>((r) => app.listen(0, '127.0.0.1', () => r()));
      const port = (app.address() as AddressInfo).port;

      const client = new WebSocket(`ws://127.0.0.1:${port}/ws/stt?lang=hi-IN`);
      const got: SttMessage[] = [];
      const raw: string[] = [];
      client.on('message', (d) => {
        raw.push(d.toString());
        got.push(JSON.parse(d.toString()));
      });
      await new Promise((r) => client.once('open', r));
      const pcm = Buffer.from(new Int16Array([0, 1000, -1000, 32767]).buffer);
      client.send(pcm, { binary: true });

      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('no final transcript')), 2000);
        const check = () => (got.some((m) => m.type === 'final') ? (clearTimeout(t), resolve()) : setTimeout(check, 20));
        check();
      });
      client.close();

      expect(seen.header).toBe('secret-key');
      expect(seen.frames[0]).toEqual({ event: 'audio_input', audio: pcm.toString('base64') });
      expect(got).toEqual([
        { type: 'ready' },
        { type: 'partial', text: '12 ko', language: 'hi-IN' },
        { type: 'final', text: '12 ko search karo', language: 'hi-IN' },
      ]);
      expect(raw.join('')).not.toContain('secret-key');
    });
  });
});
