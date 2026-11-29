/**
 * BoardBol's voice: Sarvam (Bulbul) through BoardBol's server when it has a
 * Sarvam key, a natural Indian voice for English, Hindi and Hinglish; the
 * laptop's own voice otherwise, or whenever Sarvam doesn't answer in time.
 * New speech replaces old, so narration keeps up with the steps.
 */
import type { LangCode, TTSProvider } from '../../core/types';
import { WebTTS } from './webtts';

/** Past this, the laptop's voice speaks instead: a reply shouldn't lag the board. */
const SARVAM_WAIT_MS = 2500;
/** After speech ends, the microphone keeps ignoring for a moment (room echo). */
const ECHO_TAIL_MS = 500;

export class AutoTTS implements TTSProvider {
  private readonly laptop = new WebTTS();
  private audio: HTMLAudioElement | null = null;
  private request: AbortController | null = null;
  private seq = 0;
  private quietUntil = 0;
  private readonly urls = new Map<string, string>();

  /**
   * `sarvamReady`: the server has a Sarvam key. `spokenLanguage`: the
   * language of the last command, so Hinglish captions get a Hindi voice.
   */
  constructor(
    private readonly sarvamReady: () => boolean,
    private readonly spokenLanguage: () => 'en' | 'hi' | 'mixed',
  ) {}

  /** BoardBol is talking (or just finished): the microphone should not act on what it hears. */
  isSpeaking(): boolean {
    const laptop = typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking;
    return laptop || this.request !== null || (this.audio !== null && !this.audio.paused) || Date.now() < this.quietUntil;
  }

  speak(text: string, lang: LangCode): void {
    if (!text.trim()) return;
    this.cancel();
    if (!this.sarvamReady()) {
      this.laptop.speak(text, lang);
      return;
    }
    const id = ++this.seq;
    const voiceLang = this.spokenLanguage() === 'en' ? 'en-IN' : 'hi-IN';
    void this.fetchVoice(text, voiceLang)
      .then((url) => {
        if (id !== this.seq) return;
        const a = new Audio(url);
        this.audio = a;
        a.onended = () => {
          this.quietUntil = Date.now() + ECHO_TAIL_MS;
          if (this.audio === a) this.audio = null;
        };
        void a.play().catch(() => {
          // Autoplay blocked or bad audio: say it with the laptop's voice.
          if (id === this.seq) this.laptop.speak(text, lang);
        });
      })
      .catch(() => {
        if (id === this.seq) this.laptop.speak(text, lang);
      });
  }

  cancel(): void {
    this.seq += 1;
    this.request?.abort();
    this.request = null;
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
      this.quietUntil = Date.now() + ECHO_TAIL_MS;
    }
    this.laptop.cancel();
  }

  private async fetchVoice(text: string, lang: 'en-IN' | 'hi-IN'): Promise<string> {
    const key = `${lang}|${text}`;
    const hit = this.urls.get(key);
    if (hit) return hit;
    const ctrl = new AbortController();
    this.request = ctrl;
    const timer = window.setTimeout(() => ctrl.abort(), SARVAM_WAIT_MS);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`voice ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      this.urls.set(key, url);
      // Keep the last 60 lines; replays and repeated captions play instantly.
      if (this.urls.size > 60) {
        const [oldKey, oldUrl] = this.urls.entries().next().value as [string, string];
        URL.revokeObjectURL(oldUrl);
        this.urls.delete(oldKey);
      }
      return url;
    } finally {
      window.clearTimeout(timer);
      if (this.request === ctrl) this.request = null;
    }
  }
}
