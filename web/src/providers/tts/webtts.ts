import type { LangCode, TTSProvider } from '../../core/types';

/**
 * TTSProvider backed by the browser's speechSynthesis (T29). Prefers an
 * Indian English voice: the app's Hinglish is written in Roman script, which
 * en-IN voices read far better than hi-IN ones.
 */
export class WebTTS implements TTSProvider {
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (!this.supported()) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices();
    };
    load();
    // Chrome loads voices asynchronously.
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
  }

  private supported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  private pickVoice(lang: LangCode): SpeechSynthesisVoice | undefined {
    const v = this.voices;
    return (
      v.find((x) => x.lang === lang) ??
      v.find((x) => x.lang === 'en-IN') ??
      v.find((x) => x.lang.startsWith(lang.slice(0, 2))) ??
      v.find((x) => x.lang.startsWith('en'))
    );
  }

  speak(text: string, lang: LangCode): void {
    if (!this.supported() || !text.trim()) return;
    const synth = window.speechSynthesis;
    // New speech replaces old: narration should keep up with the steps.
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = this.pickVoice(lang);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? lang;
    u.rate = 1;
    synth.speak(u);
  }

  cancel(): void {
    if (this.supported()) window.speechSynthesis.cancel();
  }
}
