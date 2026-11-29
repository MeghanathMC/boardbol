/**
 * Commands that are not tied to one scene: playback, history, narration,
 * a plain "search for N", and bare answers to a clarifying question.
 */
import { anchored, pickTarget, readArrayValues } from './ruleHelpers';
import type { CommandRule, ControlKind } from './types';

const control = (id: ControlKind, alts: string): CommandRule => ({
  id: `control.${id}`,
  patterns: [anchored(alts)],
  toIntent: () => ({ action: 'control', scene: null, params: {}, control: id }),
});

/** Exact, whole-sentence commands. Checked before scene rules. */
export const controlRules: CommandRule[] = [
  {
    id: 'explain.off',
    patterns: [
      /^(?:stop|dont|do not|no more|quit|no)\s+(?:explaining|explanation|explain|narrating|narration|talking|speaking)\b/,
      /^(?:be\s+)?(?:quiet|silent|chup|mute)\b/,
    ],
    toIntent: () => ({ action: 'explain', scene: null, params: { on: false } }),
  },
  {
    id: 'explain.on',
    // Not "explain for loop" or "explain binary search": those ask for the topic itself.
    patterns: [/^(?:explain|narrate|talk me through|explanation)\b(?!.*\b(?:loops?|code|program|array|search|sort|list|graph|path|atom|triangle|projectile|ball|recursion|memory|variable|if)\b)/],
    toIntent: () => ({ action: 'explain', scene: null, params: { on: true } }),
  },
  {
    id: 'undo',
    patterns: [anchored('undo|revert|oops')],
    toIntent: () => ({ action: 'undo', scene: null, params: {} }),
  },
  {
    id: 'redo',
    patterns: [anchored('redo')],
    toIntent: () => ({ action: 'redo', scene: null, params: {} }),
  },
  {
    id: 'clear',
    patterns: [anchored('clear|erase|wipe|reset|clean|start over|delete|new board')],
    toIntent: () => ({ action: 'clear', scene: null, params: {} }),
  },
  // Before "replay"/"back": "the last one again" is the previous animation, not this one.
  // Patterns see normalised text: "one" -> "1", "pichla" -> "back".
  control(
    'earlier',
    '(?:show |go to )?(?:the )?(?:previous|last|earlier) (?:one|1)(?: again)?|(?:show )?the (?:one|1) before|back wala(?: dikhao)?|back dikhao|pehle wala(?: dikhao)?',
  ),
  control(
    'replay',
    'replay|repeat|restart|again|play again|play it again|start again|run again|once more|from the start|from the beginning',
  ),
  control('end', 'skip to the end|jump to the end|go to the end|skip|show the result|show the answer|finish it|to the end'),
  control('passes', 'show only passes|only passes|passes only|just the passes|skip the details|only the passes'),
  control('detail', 'step by step|show every step|every step|all steps|show all steps|in detail'),
  control('back', 'go back|back|previous|previous step|step back|one step back|last step'),
  control('next', 'next|next step|forward|step forward|go forward|go ahead'),
  control('slower', 'slower|slow|slow down|go slower|more slowly|slowly'),
  control('faster', 'faster|fast|speed up|go faster|quicker|hurry up'),
  control('pause', 'pause|stop|hold|hold on|wait|freeze'),
  control('play', 'play|resume|continue|go|go on|start|carry on|run'),
];

/** Looser rules checked after the scene rules. */
export const fallbackRules: CommandRule[] = [
  {
    // "search for 3", "now find 12", "12 ko search": the pipeline picks binary or linear.
    id: 'search.any',
    patterns: [/\b(?:search|find|look for|locate|where is)\b/],
    toIntent: (_m, text) => {
      const target = pickTarget(text);
      return { action: 'run', scene: null, params: target === undefined ? {} : { target } };
    },
  },
  {
    // A sentence of only numbers answers a clarifying question:
    // "10 elements 1 to 10", "1 to 10", "12".
    id: 'answer',
    patterns: [
      /^(?=.*\d)(?:\d+|to|and|elements?|items?|numbers?|values?|of|from|ka|ke|ki|with|size|nodes?|sides?|is|it)(?:\s+(?:\d+|to|and|elements?|items?|numbers?|values?|of|from|ka|ke|ki|with|size|nodes?|sides?|is|it))*$/,
    ],
    toIntent: (_m, text) => ({ action: 'answer', scene: null, params: { ...readArrayValues(text) } }),
  },
];

/** Shown in the cheat sheet under "Playback and history". */
export const controlExamples: string[] = [
  'slower · faster · pause · play',
  'next step · go back · replay',
  'undo · redo · clear',
  'explain while you run',
];
