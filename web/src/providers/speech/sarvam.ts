/**
 * Speech recognition by Sarvam (saaras:v4), built for Indian English, Hindi
 * and code-mixed speech. The microphone is captured here at 16 kHz and
 * streamed to BoardBol's own server (/ws/stt), which holds the API key and
 * relays to Sarvam. Works in any modern browser, not only Chrome.
 */
import type { LangCode, SpeechError, SpeechProvider, SpeechResult } from '../../core/types';

const SAMPLE_RATE = 16000;
/** 100 ms of audio per message, as Sarvam recommends. */
const CHUNK = 1600;

/** Copies each block of microphone samples to the main thread. */
const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor('boardbol-tap', Tap);
`;

type ServerMessage =
  | { type: 'ready' }
  | { type: 'partial' | 'final'; text: string; language: string | null }
  | { type: 'error'; code: 'auth' | 'quota' | 'rate' | 'network' | 'bad_request'; message: string };

/** Float samples (-1..1) to 16-bit little-endian PCM. */
export function toPcm16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] as number));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export class SarvamSpeechProvider implements SpeechProvider {
  readonly id = 'sarvam';
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private pending = new Int16Array(CHUNK);
  private filled = 0;
  private wanted = false;
  private lang: LangCode = 'en-IN';
  private retries = 0;
  private resultSubs = new Set<(r: SpeechResult) => void>();
  private errorSubs = new Set<(e: SpeechError) => void>();
  /** Called when Sarvam itself refuses (bad key, no credit): the caller can switch to another recogniser. */
  onServiceFailure: ((why: string) => void) | null = null;

  isSupported(): boolean {
    return typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined' && typeof WebSocket !== 'undefined';
  }

  start(lang: LangCode): void {
    if (!this.isSupported()) {
      this.emitError('unsupported');
      return;
    }
    this.wanted = true;
    this.lang = lang;
    this.retries = 0;
    void this.open();
  }

  stop(): void {
    this.wanted = false;
    this.teardown();
  }

  onResult(cb: (r: SpeechResult) => void): () => void {
    this.resultSubs.add(cb);
    return () => this.resultSubs.delete(cb);
  }

  onError(cb: (e: SpeechError) => void): () => void {
    this.errorSubs.add(cb);
    return () => this.errorSubs.delete(cb);
  }

  private async open(): Promise<void> {
    try {
      this.stream ??= await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      this.wanted = false;
      this.emitError('not-allowed');
      return;
    }
    if (!this.wanted) return this.teardown();

    if (!this.ctx) {
      // The browser resamples the microphone to 16 kHz for us.
      this.ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const source = this.ctx.createMediaStreamSource(this.stream);
      this.node = new AudioWorkletNode(this.ctx, 'boardbol-tap');
      this.node.port.onmessage = (e: MessageEvent<Float32Array>) => this.push(e.data);
      source.connect(this.node);
    }
    this.connect();
  }

  private connect(): void {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${scheme}://${location.host}/ws/stt?lang=${encodeURIComponent(this.lang)}`);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onmessage = (e) => {
      let m: ServerMessage;
      try {
        m = JSON.parse(String(e.data)) as ServerMessage;
      } catch {
        return;
      }
      if (m.type === 'ready') this.retries = 0;
      else if (m.type === 'partial' || m.type === 'final') {
        const text = m.text.trim();
        if (!text) return;
        // Sarvam gives no per-sentence confidence; its final text is taken as heard.
        const r: SpeechResult = { alternatives: [{ transcript: text, confidence: 0.9 }], isFinal: m.type === 'final', lang: this.lang };
        this.resultSubs.forEach((cb) => cb(r));
      } else if (m.type === 'error') {
        if (m.code === 'auth' || m.code === 'quota' || m.code === 'bad_request') {
          this.wanted = false;
          this.teardown();
          if (this.onServiceFailure) this.onServiceFailure(m.message);
          else this.emitError('unknown');
        } else this.emitError('network');
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      // The service closed (a network blip): try again a few times, then report it.
      if (this.wanted && this.retries < 3) {
        this.retries += 1;
        window.setTimeout(() => this.wanted && this.connect(), 600 * this.retries);
      } else if (this.wanted) this.emitError('network');
    };
  }

  private push(samples: Float32Array): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pcm = toPcm16(samples);
    let i = 0;
    while (i < pcm.length) {
      const n = Math.min(CHUNK - this.filled, pcm.length - i);
      this.pending.set(pcm.subarray(i, i + n), this.filled);
      this.filled += n;
      i += n;
      if (this.filled === CHUNK) {
        this.ws.send(this.pending.buffer.slice(0));
        this.filled = 0;
      }
    }
  }

  private teardown(): void {
    const ws = this.ws;
    this.ws = null;
    if (ws && ws.readyState <= WebSocket.OPEN) ws.close();
    this.node?.disconnect();
    this.node = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.filled = 0;
  }

  private emitError(e: SpeechError): void {
    this.errorSubs.forEach((cb) => cb(e));
  }
}
