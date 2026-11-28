/**
 * Parser (T17): speech alternatives -> ParseResult.
 * For each alternative, best first: wake word -> normalise -> vocabulary fix
 * -> ordered rules. The first alternative that matches a rule wins.
 */
import { WAKE_WORD_REQUIRED } from './config';
import { normalize } from './normalize';
import type { Alternative, CommandRule, Intent, ParseResult, RuleIntent } from './types';
import { fixVocab } from './vocab';
import { stripWake } from './wake';

/** Below this, the canvas does nothing and says "Didn't catch that". */
export const CONFIDENCE_THRESHOLD = 0.6;

/** Penalty when the vocabulary fix had to change a word. */
export const CORRECTION_FACTOR = 0.8;

/**
 * Used when the engine reports 0, which Chrome does when it has no estimate
 * (often for every alternative but the first, and sometimes for all of them).
 * Zero means "unknown" here, not "certainly wrong".
 */
export const UNKNOWN_CONFIDENCE = 0.85;

export function effectiveConfidence(alternatives: Alternative[], index: number): number {
  const alt = alternatives[index];
  if (!alt) return 0;
  if (alt.confidence > 0) return Math.min(1, alt.confidence);
  if (index === 0) return UNKNOWN_CONFIDENCE;
  // A lower-ranked alternative with no score: a little less than the top one.
  const top = alternatives[0]?.confidence || UNKNOWN_CONFIDENCE;
  return Math.min(top, UNKNOWN_CONFIDENCE) * 0.9;
}

export function matchRules(text: string, rules: CommandRule[]): RuleIntent | null {
  for (const rule of rules) {
    for (const pattern of rule.patterns) {
      const m = text.match(pattern);
      if (m) return rule.toIntent(m, text);
    }
  }
  return null;
}

export interface ParseOptions {
  source?: Intent['source'];
  threshold?: number;
  /** Override WAKE_WORD_REQUIRED (tests, settings). */
  requireWake?: boolean;
}

export function parse(
  alternatives: Alternative[],
  rules: CommandRule[],
  opts: ParseOptions = {},
): ParseResult {
  const threshold = opts.threshold ?? CONFIDENCE_THRESHOLD;
  const source = opts.source ?? 'rules';
  const requireWake = opts.requireWake ?? WAKE_WORD_REQUIRED;

  let heardWake = false;
  let firstRaw = '';
  let bestConfidence = 0;

  for (let i = 0; i < alternatives.length; i++) {
    const alt = alternatives[i] as Alternative;
    const woke = stripWake(alt.transcript);
    if (woke === null && requireWake) continue;
    // Without a wake word the whole sentence is the command candidate.
    const addressed = woke !== null;
    const rest = woke ?? alt.transcript;

    const confidence = effectiveConfidence(alternatives, i);
    if (addressed) {
      if (!heardWake) {
        heardWake = true;
        firstRaw = alt.transcript.trim();
      }
      bestConfidence = Math.max(bestConfidence, confidence);
    }

    const norm = normalize(rest);
    if (!norm.text) continue;
    const vocab = fixVocab(norm.text);

    const matched = matchRules(vocab.text, rules);
    if (!matched) continue;

    const finalConfidence =
      source === 'demo' ? 1 : confidence * (vocab.corrected.length ? CORRECTION_FACTOR : 1);
    if (finalConfidence < threshold) {
      // Unsure and not addressed to the board: probably just talk, so stay quiet.
      if (!addressed) continue;
      return { kind: 'lowConfidence', raw: alt.transcript.trim() };
    }

    const intent: Intent = {
      ...matched,
      language: norm.language,
      confidence: Math.round(finalConfidence * 100) / 100,
      source,
      corrected: vocab.corrected,
      raw: alt.transcript.trim(),
      addressed,
    };
    return { kind: 'intent', intent };
  }

  // Nothing matched. Unless someone said "Board", this was ordinary talk.
  if (!heardWake) return { kind: 'ignored' };
  // Heard "Board" but nothing usable: too unsure, or simply not a command we know.
  const restOfFirst = stripWake(firstRaw) ?? '';
  if (!normalize(restOfFirst).text || bestConfidence < threshold) {
    return { kind: 'lowConfidence', raw: firstRaw };
  }
  return { kind: 'unknown', raw: firstRaw };
}
