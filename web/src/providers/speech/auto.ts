/**
 * The recogniser the app uses: Sarvam when the server has a Sarvam key,
 * otherwise the browser's own (Chrome/Edge). If Sarvam refuses mid-class
 * (bad key, no credit), it switches to the browser's recogniser on its own,
 * so the teacher can keep talking.
 */
import type { LangCode, SpeechError, SpeechProvider, SpeechResult } from '../../core/types';
import { SarvamSpeechProvider } from './sarvam';
import { WebSpeechProvider } from './webspeech';

export class AutoSpeechProvider implements SpeechProvider {
  readonly id = 'auto';
  private readonly sarvam = new SarvamSpeechProvider();
  private readonly browser = new WebSpeechProvider();
  private sarvamBroken = false;
  private active: SpeechProvider | null = null;
  private resultSubs = new Set<(r: SpeechResult) => void>();
  private errorSubs = new Set<(e: SpeechError) => void>();

  /** `sarvamReady` reads the server's health: is a Sarvam key set? */
  constructor(
    private readonly sarvamReady: () => boolean,
    private readonly onSwitch?: (to: 'browser', why: string) => void,
  ) {
    for (const p of [this.sarvam, this.browser]) {
      p.onResult((r) => this.resultSubs.forEach((cb) => cb(r)));
      p.onError((e) => this.errorSubs.forEach((cb) => cb(e)));
    }
    this.sarvam.onServiceFailure = (why) => {
      this.sarvamBroken = true;
      this.active = this.browser;
      this.onSwitch?.('browser', why);
      this.browser.start(this.lang);
    };
  }

  private lang: LangCode = 'en-IN';

  /** Which recogniser is listening (or would listen next). */
  current(): 'sarvam' | 'browser' {
    return this.useSarvam() ? 'sarvam' : 'browser';
  }

  private useSarvam(): boolean {
    return !this.sarvamBroken && this.sarvamReady() && this.sarvam.isSupported();
  }

  isSupported(): boolean {
    return this.useSarvam() || this.browser.isSupported();
  }

  start(lang: LangCode): void {
    this.lang = lang;
    this.active = this.useSarvam() ? this.sarvam : this.browser;
    this.active.start(lang);
  }

  stop(): void {
    this.sarvam.stop();
    this.browser.stop();
    this.active = null;
  }

  onResult(cb: (r: SpeechResult) => void): () => void {
    this.resultSubs.add(cb);
    return () => this.resultSubs.delete(cb);
  }

  onError(cb: (e: SpeechError) => void): () => void {
    this.errorSubs.add(cb);
    return () => this.errorSubs.delete(cb);
  }
}
