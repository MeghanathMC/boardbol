/**
 * Reply service (T29): every caption-bar reply goes through deliver(), which
 * shows it, speaks it when asked (clarifying questions), and chimes on success.
 * Narration ("explain while you run") speaks each step as the player reaches it.
 */
import { tSay } from '../core/messages';
import type { LangCode, Reply, Step, TTSProvider } from '../core/types';
import { chime } from '../providers/tts/chime';
import { useBoard } from './board';

let tts: TTSProvider | null = null;
let chimeFn: () => void = chime;

/** Set once at start-up (and in tests). */
export function configureReplies(opts: { tts?: TTSProvider | null; chime?: () => void }): void {
  if (opts.tts !== undefined) tts = opts.tts;
  if (opts.chime) chimeFn = opts.chime;
}

/** Voice language. Hinglish is Roman script, which Indian English voices read well. */
const voiceLang = (): LangCode => 'en-IN';

export function deliver(reply: Reply, corrected?: string[]): void {
  const s = useBoard.getState();
  s.showReply(reply, corrected);
  if (reply.speak) tts?.speak(tSay(reply.key, reply.vars, s.lastLanguage), voiceLang());
  if (reply.tone === 'success') chimeFn();
}

/** Player hook: narrate a step if "explain while you run" is on. */
export function narrateStep(step: Step): void {
  const s = useBoard.getState();
  if (!s.narrate || !step.captionKey) return;
  tts?.speak(tSay(step.captionKey, step.captionVars, s.lastLanguage), voiceLang());
}

export function stopSpeaking(): void {
  tts?.cancel();
}
