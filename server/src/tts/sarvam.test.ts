import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProviderHttpError } from '../llm/http.js';
import { clearTtsCache, sarvamSpeak } from './sarvam.js';

const o = { apiKey: 'k', model: 'bulbul:v3', speaker: 'shubh' };
const mp3 = Buffer.from('fff3c0aa', 'hex');

describe('Sarvam voice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearTtsCache();
  });

  it('asks for MP3 in the right language with the key in a header, and caches the answer', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ request_id: 'r', audios: [mp3.toString('base64')] })));
    vi.stubGlobal('fetch', f);
    const a = await sarvamSpeak(o, '  Mid 9 hai.   Mil gaya! ', 'hi-IN');
    const b = await sarvamSpeak(o, 'Mid 9 hai. Mil gaya!', 'hi-IN');
    expect(a).toEqual(mp3);
    expect(b).toBe(a);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.sarvam.ai/text-to-speech');
    expect((init.headers as Record<string, string>)['api-subscription-key']).toBe('k');
    expect(JSON.parse(init.body as string)).toMatchObject({ text: 'Mid 9 hai. Mil gaya!', target_language_code: 'hi-IN', model: 'bulbul:v3', speaker: 'shubh', output_audio_codec: 'mp3' });
  });

  it('a different language is a different voice line', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ audios: [mp3.toString('base64')] })));
    vi.stubGlobal('fetch', f);
    await sarvamSpeak(o, 'Found 12', 'en-IN');
    await sarvamSpeak(o, 'Found 12', 'hi-IN');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('a refused key or no credit is an error the route can report (and is not cached)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":{"code":"invalid_api_key_error"}}', { status: 403 })));
    await expect(sarvamSpeak(o, 'x', 'en-IN')).rejects.toBeInstanceOf(ProviderHttpError);
    await expect(sarvamSpeak(o, 'x', 'en-IN')).rejects.toMatchObject({ status: 403 });
  });
});
