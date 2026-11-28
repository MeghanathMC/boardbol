import type {
  Alternative,
  LangCode,
  SpeechError,
  SpeechProvider,
  SpeechResult,
} from '../../core/types';

/*
 * Minimal typings for the Web Speech API. TypeScript's DOM lib does not ship
 * SpeechRecognition, and Chrome still exposes it as webkitSpeechRecognition.
 */
interface SRAlternative {
  transcript: string;
  confidence: number;
}
interface SRResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SRAlternative;
}
interface SRResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: SRResult };
}
interface SRErrorEvent {
  readonly error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SRResultEvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRConstructor = new () => SpeechRecognitionLike;

function getConstructor(): SRConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: SRConstructor;
    webkitSpeechRecognition?: SRConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Map the browser's error strings onto our small set. `null` = not worth reporting. */
export function mapSpeechError(error: string): SpeechError | null {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
    case 'audio-capture':
      return 'not-allowed';
    case 'network':
      return 'network';
    case 'no-speech':
      return 'no-speech';
    case 'aborted':
      return null;
    default:
      return 'unknown';
  }
}

const RESTART_DELAY_MS = 300;

/**
 * SpeechProvider backed by the browser's Web Speech API (T12): continuous,
 * interim results, 3 alternatives, and an automatic restart when Chrome ends
 * the session on its own (it does so after silence or ~60 s).
 */
export class WebSpeechProvider implements SpeechProvider {
  readonly id = 'webspeech';

  private recognition: SpeechRecognitionLike | null = null;
  private wanted = false;
  private lang: LangCode = 'en-IN';
  private restartTimer: number | undefined;
  private resultSubs = new Set<(r: SpeechResult) => void>();
  private errorSubs = new Set<(e: SpeechError) => void>();

  isSupported(): boolean {
    return getConstructor() !== null;
  }

  start(lang: LangCode): void {
    const Ctor = getConstructor();
    if (!Ctor) {
      this.emitError('unsupported');
      return;
    }
    this.wanted = true;
    this.lang = lang;
    // A language change needs a fresh session.
    if (this.recognition && this.recognition.lang !== lang) this.teardown();
    if (!this.recognition) this.recognition = this.create(Ctor);
    this.safeStart();
  }

  stop(): void {
    this.wanted = false;
    window.clearTimeout(this.restartTimer);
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

  private create(Ctor: SRConstructor): SpeechRecognitionLike {
    const rec = new Ctor();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        const alternatives: Alternative[] = [];
        for (let j = 0; j < res.length; j++) {
          const alt = res[j];
          if (alt) alternatives.push({ transcript: alt.transcript, confidence: alt.confidence });
        }
        if (alternatives.length === 0) continue;
        const result: SpeechResult = { alternatives, isFinal: res.isFinal, lang: this.lang };
        this.resultSubs.forEach((cb) => cb(result));
      }
    };

    rec.onerror = (e) => {
      const mapped = mapSpeechError(e.error);
      if (mapped === 'not-allowed' || mapped === 'unsupported') this.wanted = false;
      if (mapped) this.emitError(mapped);
    };

    rec.onend = () => {
      if (!this.wanted) return;
      window.clearTimeout(this.restartTimer);
      this.restartTimer = window.setTimeout(() => this.safeStart(), RESTART_DELAY_MS);
    };

    return rec;
  }

  private safeStart(): void {
    if (!this.wanted || !this.recognition) return;
    try {
      this.recognition.start();
    } catch {
      // start() throws if a session is already running; that is fine.
    }
  }

  private teardown(): void {
    const rec = this.recognition;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.abort();
    } catch {
      /* ignore */
    }
    this.recognition = null;
  }

  private emitError(e: SpeechError): void {
    this.errorSubs.forEach((cb) => cb(e));
  }
}
