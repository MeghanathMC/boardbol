/**
 * Wake word filter (T13). The canvas only reacts to sentences that start with
 * "Board" (or a common mishearing of it). Normal teaching talk is ignored.
 */

/** Spellings the speech engine produces for "board". */
export const WAKE_WORDS = new Set(['board', 'bord', 'boad', 'bored', 'bod', 'boards', "board's"]);

/** Words people say before the wake word ("okay Board, …") that we skip over. */
const LEAD_INS = new Set(['ok', 'okay', 'hey', 'hi', 'so', 'now', 'um', 'uh', 'umm', 'haan', 'acha', 'achha']);

/** Strip punctuation that the engine glues to words ("Board," "board.") */
function bare(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
}

/**
 * If the transcript starts with the wake word (after optional lead-ins such
 * as "okay"), return the rest of the sentence; otherwise return null.
 *
 *   stripWake("Board, binary search for 12") -> "binary search for 12"
 *   stripWake("okay board sort it")          -> "sort it"
 *   stripWake("the board shows an array")    -> null
 */
export function stripWake(transcript: string): string | null {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  let i = 0;
  // Allow at most two lead-in words so "so now board …" works but long talk doesn't.
  while (i < words.length && i < 2 && LEAD_INS.has(bare(words[i] ?? ''))) i++;
  const first = words[i];
  if (first === undefined || !WAKE_WORDS.has(bare(first))) return null;
  return words
    .slice(i + 1)
    .join(' ')
    .replace(/^[\s,.:;!?-]+/, '')
    .trim();
}
