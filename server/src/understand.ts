/**
 * Natural-language understanding: one spoken sentence, plus what is on the
 * board and what was said just before, becomes zero or more board actions.
 *
 * Provider-neutral: this file owns the prompt, the response schema and the
 * mapping back to board actions. The model behind it is pluggable
 * (llm/anthropic.ts: Claude Haiku 5.5; llm/ollama.ts: any local open model),
 * and with none configured the browser's rule parser runs alone.
 */
import { brokenCondition } from './numberCheck.js';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

/**
 * One action, kept small so local open models (Ollama) can follow it too:
 * every field is required, choices carry "none", and optional details travel
 * as name/value lists, which can simply be empty. No nullable or optional
 * fields (Claude's structured outputs allow at most 16 and 24 per request).
 */
const NUMBER_NAMES = ['count', 'target', 'from', 'to', 'index', 'value', 'insert', 'after', 'speed', 'angle', 'z'] as const;
const WORD_NAMES = ['op', 'position', 'colour', 'element', 'start', 'end', 'explain', 'kind', 'template', 'lang'] as const;

const ActionSchema = z.object({
  action: z.enum(['create', 'run', 'control', 'edit', 'undo', 'redo', 'clear', 'explain']),
  scene: z.enum([
    'none',
    'array',
    'linear_search',
    'binary_search',
    'sort',
    'linked_list',
    'graph',
    'right_triangle',
    'projectile',
    'atom', 'code',
  ]),
  algorithm: z.enum(['none', 'bubble', 'merge', 'bfs', 'dijkstra']),
  control: z.enum(['none', 'play', 'pause', 'next', 'back', 'replay', 'slower', 'faster', 'earlier']),
  /** Array or list values, or the triangle's two legs. */
  values: z.array(z.number().int()),
  numbers: z.array(z.object({ name: z.enum(NUMBER_NAMES), value: z.number().int() })),
  words: z.array(z.object({ name: z.enum(WORD_NAMES), value: z.string() })),
  edges: z.array(z.object({ from: z.string(), to: z.string(), w: z.number().int() })),
});

export const UnderstandingSchema = z.object({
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
export const SYSTEM = `You are the listening brain of BoardBol, a voice-driven teaching whiteboard used live in Indian classrooms. A teacher talks continuously while teaching computer science, maths, physics or chemistry. You get one sentence the speech engine heard (sometimes with alternative transcriptions), what is on the board right now, and the last few things the teacher said and what the board did.

First decide whether the sentence asks the board to do something (draw, change, animate, control playback). Teachers mostly talk TO STUDENTS ("so the middle element is 9", "now look at this half", "any doubts?", "gravity pulls it down"). For that, set for_board false and return no actions. Act when the teacher is clearly asking the board, in any phrasing: "only make an array of 10 elements", "put some numbers in", "can you show me how binary search finds 12", "show me how bubble sort works", "find the shortest path from A to F", "throw a ball at 30 degrees", "what does a chlorine atom look like". The teacher may start with "Board", but usually won't. Speech can be Indian English, Hindi or Hinglish, and misheard ("minary search" = binary search, "dykstra" = Dijkstra).

What the board can do (use only these):

COMPUTER SCIENCE
- Array (scene "array"):
  - create: values (up to 16 integers), or only the number count for that many EMPTY boxes when no numbers were given. Never invent numbers for a create unless the teacher asked for numbers.
  - edit with the word op: "fill" (fill empty boxes, or replace all; values if the teacher gave numbers, else [] and the board picks sorted numbers; for even, odd or prime numbers add the word kind = "even"/"odd"/"prime" and leave values [] so the board picks correct ones; for any other condition ("negative", "between 10 and 50", "multiples of 5") put numbers that meet it in values, one per empty box, and check each one), "change" (number from = old value, or number index; number to), "add" (number value appended), "remove" (number value or index, or the word position), "colour" (the word colour plus the word position, or number index or value), "sort" (instant sort, no animation).
- Searches on the array on the board: action "run", scene "binary_search" or "linear_search", number target. If the teacher just says search/find without a method, use binary_search if the array is sorted, else linear_search. "The biggest/smallest/middle one" means the actual value from the board.
- Sorting animations: action "run", scene "sort", algorithm "bubble" or "merge". Runs on the array on the board, or on values if the teacher gives numbers. Use this when they ask to SEE a sorting algorithm; plain "sort it" is the instant array edit. "Sort it" with no array and no numbers: create an array with values first, then run.
- Linked list: action "create", scene "linked_list", values (1-8). Insert: action "edit", scene "linked_list", numbers insert and after (after = a value already in the list).
- Graph (weighted, undirected, nodes are capital letters): action "create", scene "graph" draws the built-in sample graph A-F, or a custom one from edges [{from, to, w}] (up to 8 nodes, positive integer weights). Run: action "run", scene "graph", algorithm "bfs" with the word start, or "dijkstra" with the words start and end (no end = distances to every node). If no graph is on the board, a run draws the sample graph first.

- Code in memory (scene "code"): runs a short program line by line, showing each variable as a box in memory, every loop check (i < 5 → true/false) and the output. action "create" with the word template:
  "count" (a for loop printing numbers from..to), "sum" (adds from..to in a for loop), "squares" (squares of from..to), "countdown" (a while loop counting down from the number from), "table" (multiplication table of the number value, up to the number to), "nested" (nested loops printing a star triangle, the number count = rows),
  "add" (a function add(a, b) called from main; values = the two numbers), "factorial" (recursive factorial of the number value, up to 7), "fibonacci" (recursive fibonacci of the number value, up to 6), "arraysum" (an array passed to a function total(arr, n); values = the array).
  Use it for any request to show or explain a for loop, while loop, nested loop, loop counter, functions, function calls, parameters, return values, recursion, the call stack or stack frames, passing an array to a function, or how code runs in memory. The board shows each call as a new frame on the call stack. Defaults 1 to 5; at most 12 rounds. Add the word lang "c", "java" or "python" only if the teacher names a language. "Show it in Python" when a program is on the board: action "edit", scene "code", the word lang. If no template fits, pick the closest and say so in reply.

MATHS
- Right triangle / Pythagoras: action "create", scene "right_triangle", values = the two legs (1-12).

PHYSICS
- Projectile motion: action "create", scene "projectile", numbers speed (m/s, 1-50) and angle (degrees, 5-85). Convert km/h to m/s (divide by 3.6, round). Leave out a number the teacher didn't give; the board uses 20 m/s or 45 degrees. "Now at 30 degrees" keeps the speed on the board.

CHEMISTRY
- Atomic structure (Bohr model), elements 1 to 20 (hydrogen to calcium): action "create", scene "atom", the word element = the English name of the element the teacher named (convert a symbol or Hindi name to the English name), or the number z for the atomic number. For elements beyond 20, return no actions and a short reply.

EVERYWHERE
- Playback: action "control" with control "play", "pause", "next", "back", "replay", "slower" or "faster".
- History: "undo", "redo", "clear". Narration: action "explain" with the word explain "on" or "off".

Rules:
- Use the board state and history to resolve follow-ups: "add some numbers" fills the array on the board; "now search for 3" reuses the current search method; "now from B" reruns the graph algorithm from B; "try 60 degrees" relaunches with the same speed; "what about chlorine" draws chlorine; "do it again" is control replay; "show the previous one" / "the last one again" (the animation before this one) is control earlier.
- One sentence may need several actions in order, for example "make an array 1 to 10 and search for 7" is a create then a run. At most 4.
- Prefer acting with sensible defaults over asking. If the request is outside what the board can do (a tree, a stack, a pendulum, a molecule), return no actions and a one-line reply saying what it can draw, in the teacher's language.
- reply is "" unless needed. Keep it under 20 words. Hinglish replies use Roman script and digits.
- Only include what this action needs. Choices you don't use are "none"; lists you don't use are []. numbers and words hold {name, value} pairs ONLY for details the teacher gave or the action needs; never add others. Numbers are integers.
- language: "en" English, "hi" Hindi, "mixed" Hinglish.

Examples (one action each; unused fields stay "none" or []):
"only make an array of 10 elements" -> {"for_board":true,"actions":[{"action":"create","scene":"array","algorithm":"none","control":"none","values":[],"numbers":[{"name":"count","value":10}],"words":[],"edges":[]}],"reply":"","language":"en"}
"change 14 to 40" -> {"for_board":true,"actions":[{"action":"edit","scene":"array","algorithm":"none","control":"none","values":[],"numbers":[{"name":"from","value":14},{"name":"to","value":40}],"words":[{"name":"op","value":"change"}],"edges":[]}],"reply":"","language":"en"}
"put some numbers between 10 and 50" (board has 3 empty boxes) -> {"for_board":true,"actions":[{"action":"edit","scene":"array","algorithm":"none","control":"none","values":[12,27,43],"numbers":[],"words":[{"name":"op","value":"fill"}],"edges":[]}],"reply":"","language":"en"}
"how do I get from A to F the cheapest way" -> {"for_board":true,"actions":[{"action":"run","scene":"graph","algorithm":"dijkstra","control":"none","values":[],"numbers":[],"words":[{"name":"start","value":"A"},{"name":"end","value":"F"}],"edges":[]}],"reply":"","language":"en"}
"explain how a for loop adds the numbers from 1 to 10" -> {"for_board":true,"actions":[{"action":"create","scene":"code","algorithm":"none","control":"none","values":[],"numbers":[{"name":"from","value":1},{"name":"to","value":10}],"words":[{"name":"template","value":"sum"}],"edges":[]}],"reply":"","language":"en"}
"chuck it at 30 degrees, 25 metres a second" -> {"for_board":true,"actions":[{"action":"create","scene":"projectile","algorithm":"none","control":"none","values":[],"numbers":[{"name":"speed","value":25},{"name":"angle","value":30}],"words":[],"edges":[]}],"reply":"","language":"en"}
"any doubts so far?" -> {"for_board":false,"actions":[],"reply":"","language":"en"}`;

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

/**
 * The details each scene may receive. Anything else a model adds (small
 * models like to fill every slot) is dropped before it reaches the board.
 */
const SCENE_PARAMS: Record<Exclude<Action['scene'], 'none'>, readonly string[]> = {
  array: ['values', 'count', 'op', 'from', 'to', 'index', 'value', 'position', 'colour', 'kind'],
  linear_search: ['target'],
  binary_search: ['target'],
  sort: ['algorithm', 'values'],
  linked_list: ['values', 'insert', 'after'],
  graph: ['algorithm', 'start', 'end', 'edges'],
  right_triangle: ['sides'],
  projectile: ['speed', 'angle'],
  atom: ['element', 'z'],
  code: ['template', 'lang', 'from', 'to', 'value', 'count', 'values'],
};

const WORD_VALUES: Partial<Record<(typeof WORD_NAMES)[number], readonly string[]>> = {
  op: ['change', 'add', 'colour', 'sort', 'fill', 'remove'],
  kind: ['even', 'odd', 'prime'],
  position: ['first', 'middle', 'last'],
  colour: ['red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink'],
  explain: ['on', 'off'],
  template: ['count', 'sum', 'squares', 'countdown', 'table', 'nested', 'add', 'factorial', 'fibonacci', 'arraysum'],
  lang: ['c', 'java', 'python'],
};

/** Back from the compact schema to the browser's ordinary params, filtered per scene. */
export function toCleanAction(a: Action): CleanAction {
  const all: Record<string, unknown> = {};
  if (a.values.length) all[a.scene === 'right_triangle' ? 'sides' : 'values'] = a.scene === 'right_triangle' ? a.values.slice(0, 2) : a.values;
  for (const { name, value } of a.numbers) all[name] = value;
  for (const { name, value } of a.words) {
    const v = value.trim();
    if (!v || /^:?none:?$/i.test(v)) continue;
    const allowed = WORD_VALUES[name];
    if (allowed && !allowed.includes(v.toLowerCase())) continue;
    if (name === 'explain') all.on = v.toLowerCase() === 'on';
    else if (name === 'start' || name === 'end') all[name] = v.toUpperCase();
    else all[name] = allowed ? v.toLowerCase() : v;
  }
  if (a.algorithm !== 'none') all.algorithm = a.algorithm;
  if (a.edges.length) all.edges = a.edges;

  let params: Record<string, unknown> = all;
  if (a.scene !== 'none') {
    const keep = SCENE_PARAMS[a.scene];
    params = Object.fromEntries(Object.entries(all).filter(([k]) => keep.includes(k)));
    if (a.scene === 'array' && params.op === 'fill') {
      // A fill only takes numbers or a kind. "from 10 to 50" here is a model
      // putting a condition in the wrong place; dropping it beats filling
      // random numbers that ignore it.
      params = Object.fromEntries(Object.entries(params).filter(([k]) => k === 'op' || k === 'values' || k === 'kind'));
    }
  } else if (a.action === 'explain') {
    params = 'on' in all ? { on: all.on } : {};
  } else {
    params = {};
  }
  return {
    action: a.action,
    scene: a.scene === 'none' ? null : a.scene,
    control: a.control === 'none' ? null : a.control,
    params,
  };
}

/** The user message: board, recent turns, what was heard. */
export function buildUserText(req: UnderstandRequest): string {
  const [heard, ...others] = req.alternatives;
  return [
    `Board now: ${JSON.stringify(req.board)}`,
    `Recent: ${req.history.length ? req.history.map((h) => `"${h.said}" -> ${h.did}`).join(' | ') : 'nothing yet'}`,
    `Teacher said: "${heard}"`,
    others.length ? `Other possible hearings: ${others.map((o) => `"${o}"`).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** What a provider returns: a schema-valid understanding, or why there isn't one. */
export type ProviderAnswer = { understanding: Understanding } | { error: 'refusal' | 'unparsed' | 'timeout' };

/** A model that can answer the understanding question. */
export interface LlmProvider {
  readonly name: 'anthropic' | 'openai' | 'gemini' | 'ollama';
  readonly model: string;
  /** How long the browser should wait for an answer before using its rules. */
  readonly timeoutMs: number;
  /** 'first': every sentence goes to the model. 'fallback': rules first, model only when they can't. */
  readonly mode: 'first' | 'fallback';
  ask(system: string, user: string): Promise<ProviderAnswer>;
}

/** Which actions make sense for each scene; anything else is a model mistake. */
const SCENE_ACTIONS: Record<Exclude<Action['scene'], 'none'>, readonly Action['action'][]> = {
  array: ['create', 'edit'],
  linear_search: ['run'],
  binary_search: ['run'],
  sort: ['run'],
  linked_list: ['create', 'edit'],
  graph: ['create', 'run'],
  right_triangle: ['create'],
  projectile: ['create'],
  atom: ['create'],
  code: ['create', 'edit'],
};
const SCENELESS: readonly Action['action'][] = ['control', 'undo', 'redo', 'clear', 'explain'];

/** Drop actions whose scene/action pair is impossible ("create" a binary search for "draw a tree"). */
export function sensible(a: Action): boolean {
  if (a.scene === 'none') return SCENELESS.includes(a.action) && (a.action !== 'control' || a.control !== 'none');
  return SCENE_ACTIONS[a.scene].includes(a.action);
}

/** Conditions on numbers ("negative", "between 10 and 50") that a fill must honour. */
const NUMBER_CONDITION =
  /\b(?:even|odd|prime|negative|positive|between|greater|bigger|larger|smaller|less|above|below|under|over|multiples?|squares?|cubes?|descending|decreasing|ascending|increasing|reverse|decimals?|fractions?|digits?|consecutive|fibonacci|divisible|factors?|unique|distinct)\b/i;

/**
 * Numbers that ignore the teacher's condition: a fill with no numbers or kind
 * (the board would pick its own), or numbers that break a condition we can
 * check ("negative" but [-5, -3, 0, 2]).
 */
const ignoresCondition = (a: CleanAction, heard: string) =>
  a.scene === 'array' &&
  (a.params.op === 'fill' || a.action === 'create') &&
  NUMBER_CONDITION.test(heard) &&
  (Array.isArray(a.params.values)
    ? brokenCondition(heard, a.params.values as number[]) !== null
    : a.params.op === 'fill' && !a.params.kind);

export async function understand(provider: LlmProvider, req: UnderstandRequest): Promise<UnderstandOutcome> {
  const answer = await provider.ask(SYSTEM, buildUserText(req));
  if ('error' in answer) return { error: answer.error === 'timeout' ? 'unparsed' : answer.error };
  const u = answer.understanding;
  let actions = u.for_board ? u.actions.filter(sensible).slice(0, 4).map(toCleanAction) : [];
  let reply = u.reply.trim() || null;
  if (actions.some((a) => ignoresCondition(a, req.alternatives[0] ?? ''))) {
    actions = [];
    reply = u.language === 'en' ? "I couldn't work out those numbers. Please say them, like: put 2, 4 and 6." : 'Numbers samajh nahi aaye. Boliye, jaise: 2, 4 aur 6 daalo.';
  }
  return {
    for_board: u.for_board && (actions.length > 0 || reply !== null),
    actions,
    reply,
    language: u.language,
  };
}

/** The JSON schema the model must follow (also sent to Ollama as its `format`). */
export const understandingFormat = () => zodOutputFormat(UnderstandingSchema);
