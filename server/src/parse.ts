/**
 * LLM fallback (T32): turns one voice command the rule parser didn't match
 * into BoardBol intent JSON, using Claude Haiku 5.5 with structured outputs.
 * Only called when ANTHROPIC_API_KEY is set; the app works fully without it.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

export const MODEL = 'claude-haiku-5-5';

/**
 * The shape Claude must return. Every field is present and nullable, so the
 * schema stays strict; the server drops the nulls before replying.
 */
const IntentSchema = z.object({
  action: z.enum(['create', 'run', 'control', 'edit', 'undo', 'redo', 'clear', 'explain', 'sort', 'none']),
  scene: z.enum(['array', 'linear_search', 'binary_search', 'linked_list', 'right_triangle']).nullable(),
  control: z.enum(['play', 'pause', 'next', 'back', 'replay', 'slower', 'faster']).nullable(),
  language: z.enum(['en', 'hi', 'mixed']),
  params: z.object({
    values: z.array(z.number().int()).nullable(),
    count: z.number().int().nullable(),
    target: z.number().int().nullable(),
    op: z.enum(['change', 'add', 'colour', 'sort']).nullable(),
    from: z.number().int().nullable(),
    to: z.number().int().nullable(),
    index: z.number().int().nullable(),
    value: z.number().int().nullable(),
    position: z.enum(['first', 'middle', 'last']).nullable(),
    colour: z.enum(['red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink']).nullable(),
    insert: z.number().int().nullable(),
    after: z.number().int().nullable(),
    sides: z.array(z.number().int()).nullable(),
    on: z.boolean().nullable(),
  }),
});

export type ParsedIntent = z.infer<typeof IntentSchema>;

/** Stable (cache-friendly) instructions: what BoardBol can do and how to map a sentence. */
const SYSTEM = `You convert one spoken classroom command for BoardBol, a voice-driven teaching whiteboard, into intent JSON. The teacher speaks Indian English, Hindi or Hinglish; the wake word "Board" has already been removed. Numbers may be words ("fourteen", "das") - return them as integers.

BoardBol can only do the following. Pick the single best match; if the sentence asks for anything else, return action "none".

- Draw an array: action "create", scene "array", params.values (1-16 integers). A count with no values goes in params.count.
- Edit the array on the board: action "edit", scene "array", params.op one of:
  "change" (params.from = old value, or params.index; params.to = new value),
  "add" (params.value appended at the end),
  "colour" (params.colour, plus params.position "first"/"middle"/"last", or params.index, or params.value).
- Sort the array: action "sort", scene "array", params.op "sort".
- Binary search: action "run", scene "binary_search", params.target. Linear search: scene "linear_search". A plain "search/find N" with no method: action "run", scene null, params.target.
- Draw a linked list: action "create", scene "linked_list", params.values (1-8). Insert into it: action "edit", scene "linked_list", params.insert and params.after.
- Right triangle / Pythagoras: action "create", scene "right_triangle", params.sides = the two legs (1-12).
- Playback: action "control" with control "play", "pause", "next", "back", "replay", "slower" or "faster".
- History: action "undo", "redo" or "clear". Narration: action "explain", params.on true or false.

Set language to "en" for English, "hi" for Hindi, "mixed" for Hinglish. Set every field you do not use to null. Never invent numbers the teacher did not say.`;

let client: Anthropic | null = null;

/** Lazily built so the server starts without a key. Short timeout: someone is waiting at the board. */
function getClient(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey, timeout: 8_000, maxRetries: 1 });
  return client;
}

/** Drop null fields so the browser gets the same shape the rule parser produces. */
function compact(p: ParsedIntent['params']): Record<string, unknown> {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null));
}

export type ParseOutcome =
  | { intent: Omit<ParsedIntent, 'params'> & { params: Record<string, unknown> } }
  | { intent: null; reason: 'none' | 'refusal' | 'unparsed' };

export async function parseWithClaude(apiKey: string, text: string): Promise<ParseOutcome> {
  const response = await getClient(apiKey).messages.parse({
    model: MODEL,
    max_tokens: 2048,
    // Short classification task: low effort keeps it fast and cheap.
    output_config: { effort: 'low', format: zodOutputFormat(IntentSchema) },
    system: SYSTEM,
    messages: [{ role: 'user', content: text }],
  });

  // Claude Haiku 5.5 has no server-side refusal fallback; treat a refusal as "not understood".
  if (response.stop_reason === 'refusal') return { intent: null, reason: 'refusal' };
  const parsed = response.parsed_output;
  if (!parsed) return { intent: null, reason: 'unparsed' };
  if (parsed.action === 'none') return { intent: null, reason: 'none' };
  return { intent: { ...parsed, params: compact(parsed.params) } };
}
