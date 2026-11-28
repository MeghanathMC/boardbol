/**
 * Natural-language understanding: one spoken sentence, plus what is on the
 * board and what was said just before, becomes zero or more board actions.
 * Claude Haiku 5.5 with structured outputs. Only used when
 * ANTHROPIC_API_KEY is set; without it the browser's rule parser runs alone.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

export const MODEL = 'claude-haiku-5-5';

/**
 * One action. Structured outputs allow at most 16 nullable ("union") fields
 * and 24 optional ones per request, so this schema has NEITHER: every field is
 * required, choices carry a "none" option, absent lists are empty, and single
 * numbers travel as name/value pairs.
 */
const NUMBER_NAMES = ['count', 'target', 'from', 'to', 'index', 'value', 'insert', 'after'] as const;

const ActionSchema = z.object({
  action: z.enum(['create', 'run', 'control', 'edit', 'undo', 'redo', 'clear', 'explain']),
  scene: z.enum(['none', 'array', 'linear_search', 'binary_search', 'linked_list', 'right_triangle']),
  control: z.enum(['none', 'play', 'pause', 'next', 'back', 'replay', 'slower', 'faster']),
  values: z.array(z.number().int()),
  sides: z.array(z.number().int()),
  numbers: z.array(z.object({ name: z.enum(NUMBER_NAMES), value: z.number().int() })),
  op: z.enum(['none', 'change', 'add', 'colour', 'sort', 'fill', 'remove']),
  position: z.enum(['none', 'first', 'middle', 'last']),
  colour: z.enum(['none', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink']),
  explain: z.enum(['none', 'on', 'off']),
});

const UnderstandingSchema = z.object({
  /** false: the teacher is explaining to students, not asking the board to do anything. */
  for_board: z.boolean(),
  actions: z.array(ActionSchema),
  /** A short caption ("" for none), only when the board can't do what was asked. */
  reply: z.string(),
  language: z.enum(['en', 'hi', 'mixed']),
});

export type Understanding = z.infer<typeof UnderstandingSchema>;

/**
 * Stable instructions (cache-friendly: nothing per-request in here).
 * The board state and history arrive in the user message.
 */
const SYSTEM = `You are the listening brain of BoardBol, a voice-driven teaching whiteboard used live in Indian classrooms. A teacher talks continuously while teaching maths and computer science. You get one sentence the speech engine heard (sometimes with alternative transcriptions), what is on the board right now, and the last few things the teacher said and what the board did.

First decide whether the sentence asks the board to do something (draw, change, animate, control playback). Teachers mostly talk TO STUDENTS ("so the middle element is 9", "now look at this half", "any doubts?"). For that, set for_board false and return no actions. Act when the teacher is clearly asking the board, in any phrasing: "only make an array of 10 elements", "put some numbers in", "can you show me how binary search finds 12", "now try it with 3", "make it red", "let's see a linked list of 3, 7 and 9". The teacher may start with "Board", but usually won't. Speech can be Indian English, Hindi or Hinglish, and misheard ("minary search" = binary search).

What the board can do (use only these):
- Array (scene "array"):
  - create: values (up to 16 integers), or only a number named count for that many EMPTY boxes when no numbers were given. Never invent numbers for a create unless the teacher asked for numbers.
  - edit with op: "fill" (fill empty boxes, or replace all; values if the teacher gave numbers, else empty and the board picks sorted numbers), "change" (number from = old value, or index; number to), "add" (number value appended), "remove" (number value or index, or position), "colour" (colour plus position, or number index or value).
  - sort: action "edit" with op "sort".
- Searches on the array that is already on the board: action "run", scene "binary_search" or "linear_search", number target. If the teacher just says search/find without a method, use binary_search if the array is sorted, else linear_search. "The biggest/smallest/middle one" means the actual value from the board.
- Linked list: action "create", scene "linked_list", values (1-8). Insert: action "edit", scene "linked_list", numbers insert and after (after = a value already in the list).
- Right triangle / Pythagoras: action "create", scene "right_triangle", sides = the two legs (1-12).
- Playback: action "control" with control "play", "pause", "next", "back", "replay", "slower" or "faster".
- History: "undo", "redo", "clear". Narration: action "explain" with explain "on" or "off".

Rules:
- Use the board state and history to resolve follow-ups: "add some numbers" fills the array on the board; "now search for 3" reuses the current search method; "make the last one 40" changes the value at the last index; "do it again" is control replay.
- One sentence may need several actions in order, for example "make an array 1 to 10 and search for 7" is a create then a run. At most 4.
- Prefer acting with sensible defaults over asking. If the request is outside what the board can do (a tree, a graph, a stack, sorting animation), return no actions and a one-line reply saying what it can draw, in the teacher's language.
- reply is "" unless needed. Keep it under 20 words. Hinglish replies use Roman script and digits.
- Fields you don't use: "none" for choices, [] for lists. Put single numbers in numbers as {name, value}; leave out names you don't use. Numbers are integers.
- language: "en" English, "hi" Hindi, "mixed" Hinglish.`;

let client: Anthropic | null = null;

/** Lazily built so the server starts without a key. Short timeout: a class is waiting. */
function getClient(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey, timeout: 8_000, maxRetries: 1 });
  return client;
}

export interface UnderstandRequest {
  /** What the speech engine heard; alternatives after the first are lower-ranked guesses. */
  alternatives: string[];
  /** Compact description of the board, built by the browser. */
  board: unknown;
  /** Recent turns: what was said and what the board did. */
  history: { said: string; did: string }[];
}

type Action = z.infer<typeof ActionSchema>;

/** The browser's action shape: the same as the rule parser's intents. */
export interface CleanAction {
  action: Action['action'];
  scene: Exclude<Action['scene'], 'none'> | null;
  control: Exclude<Action['control'], 'none'> | null;
  params: Record<string, unknown>;
}

export type UnderstandOutcome =
  | { for_board: boolean; actions: CleanAction[]; reply: string | null; language: Understanding['language'] }
  | { error: 'refusal' | 'unparsed' };

/** Back from the flat, union-free schema to ordinary params. */
export function toCleanAction(a: Action): CleanAction {
  const params: Record<string, unknown> = {};
  if (a.values.length) params.values = a.values;
  if (a.sides.length) params.sides = a.sides.slice(0, 2);
  for (const { name, value } of a.numbers) params[name] = value;
  if (a.op !== 'none') params.op = a.op;
  if (a.position !== 'none') params.position = a.position;
  if (a.colour !== 'none') params.colour = a.colour;
  if (a.explain !== 'none') params.on = a.explain === 'on';
  return {
    action: a.action,
    scene: a.scene === 'none' ? null : a.scene,
    control: a.control === 'none' ? null : a.control,
    params,
  };
}

export async function understand(apiKey: string, req: UnderstandRequest): Promise<UnderstandOutcome> {
  const [heard, ...others] = req.alternatives;
  const userText = [
    `Board now: ${JSON.stringify(req.board)}`,
    `Recent: ${req.history.length ? req.history.map((h) => `"${h.said}" -> ${h.did}`).join(' | ') : 'nothing yet'}`,
    `Teacher said: "${heard}"`,
    others.length ? `Other possible hearings: ${others.map((o) => `"${o}"`).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await getClient(apiKey).messages.parse({
    model: MODEL,
    max_tokens: 2048,
    // Fast classification-and-mapping task: low effort keeps latency down.
    output_config: { effort: 'low', format: zodOutputFormat(UnderstandingSchema) },
    system: SYSTEM,
    messages: [{ role: 'user', content: userText }],
  });

  // Claude Haiku 5.5 has no server-side refusal fallback: treat a refusal as "not for the board".
  if (response.stop_reason === 'refusal') return { error: 'refusal' };
  const u = response.parsed_output;
  if (!u) return { error: 'unparsed' };
  return {
    for_board: u.for_board,
    actions: u.for_board ? u.actions.slice(0, 4).map(toCleanAction) : [],
    reply: u.reply.trim() || null,
    language: u.language,
  };
}

/** The JSON schema sent to the API, for checking its complexity in tests. */
export const understandingFormat = () => zodOutputFormat(UnderstandingSchema);
