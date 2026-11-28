/**
 * Behaviour switches for the voice pipeline. Pure: no React, no browser.
 */

/**
 * Must every command start with the wake word "Board"?
 *
 * false (current): plain commands like "binary search for 12" act directly.
 * "Board, …" still works. To keep a teacher's normal talk from changing the
 * board, a sentence WITHOUT the wake word acts only when it is a complete
 * command (a teaching warning such as "not sorted" still shows). Anything
 * else is ignored silently: no clarifying questions, no "didn't catch that",
 * no AI fallback.
 *
 * true: only sentences starting with "Board" are acted on (the PRD's design).
 */
export const WAKE_WORD_REQUIRED = false;
