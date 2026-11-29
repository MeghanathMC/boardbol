/**
 * BoardBol's voice by Sarvam (Bulbul): captions and replies read in a natural
 * Indian voice, in English, Hindi or Hinglish. The browser asks this server
 * (POST /api/tts), so the key stays here. Answers are cached: replays and
 * repeated captions ("Check i < 5…") cost nothing the second time.
 */
import { ProviderHttpError } from '../llm/http.js';

export const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
export const DEFAULT_SARVAM_TTS_MODEL = 'bulbul:v3';
export const DEFAULT_SARVAM_TTS_SPEAKER = 'shubh';
/** Sarvam's limit is 2,500 characters; a caption is far shorter. */
export const MAX_TTS_CHARS = 600;

export interface TtsOptions {
  apiKey: string;
  model: string;
  speaker: string;
  /** Override for tests. */
  url?: string;
}

export type TtsLang = 'en-IN' | 'hi-IN';

const cache = new Map<string, Buffer>();
const CACHE_LIMIT = 300;

export function clearTtsCache(): void {
  cache.clear();
}

/** Speech for a line of text, as MP3. Throws ProviderHttpError on a bad key, no credit or a limit. */
export async function sarvamSpeak(o: TtsOptions, text: string, lang: TtsLang): Promise<Buffer> {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_TTS_CHARS);
  const key = `${o.model}|${o.speaker}|${lang}|${clean}`;
  const hit = cache.get(key);
  if (hit) {
    // Most recently used goes to the back, so the oldest is dropped first.
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const res = await fetch(o.url ?? SARVAM_TTS_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': o.apiKey, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      text: clean,
      target_language_code: lang,
      model: o.model,
      speaker: o.speaker,
      output_audio_codec: 'mp3',
      speech_sample_rate: 22050,
    }),
  });
  if (!res.ok) throw new ProviderHttpError('Sarvam', res.status, await res.text());
  const body = (await res.json()) as { audios?: string[] };
  const b64 = body.audios?.[0];
  if (!b64) throw new ProviderHttpError('Sarvam', 502, 'no audio in the answer');
  const audio = Buffer.from(b64, 'base64');
  cache.set(key, audio);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  return audio;
}
