/**
 * Parser regression table (T19). Every supported sentence, in English,
 * Hinglish and common mishearings, with the intent it must produce.
 * When a command misbehaves in class, add its transcript here first.
 */
import { ALL_RULES } from '../../scenes/registry';
import { effectiveConfidence, parse } from '../parser';
import type { Alternative, Intent, ParseResult } from '../types';

const say = (transcript: string, confidence = 0.92): ParseResult =>
  parse([{ transcript, confidence }], ALL_RULES);

const intentOf = (transcript: string): Intent => {
  const r = say(transcript);
  if (r.kind !== 'intent') throw new Error(`"${transcript}" gave ${r.kind}`);
  return r.intent;
};

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

type Expected = Partial<Pick<Intent, 'action' | 'scene' | 'params' | 'control' | 'language'>>;

const TABLE: [string, Expected][] = [
  // --- Core flow -----------------------------------------------------------
  ['Board, make an array of 10 elements, 5 to 14', { action: 'create', scene: 'array', params: { count: 10, values: range(5, 14) } }],
  ['Board, binary search for 12', { action: 'run', scene: 'binary_search', params: { target: 12 } }],
  ['Board, now search for 3', { action: 'run', scene: null, params: { target: 3 } }],

  // --- Array create variants ----------------------------------------------
  ['Board make an array of ten elements five to fourteen', { action: 'create', scene: 'array', params: { count: 10, values: range(5, 14) } }],
  ['Board, make an array of 10 elements, 5-14', { scene: 'array', params: { count: 10, values: range(5, 14) } }],
  ['Board, make an array of 10 elements 5 2 14', { scene: 'array', params: { count: 10, values: range(5, 14) } }],
  ['Board, array 3, 7, 1, 9', { action: 'create', scene: 'array', params: { values: [3, 7, 1, 9] } }],
  ['Board, create an array with 4 8 15 16 23 42', { scene: 'array', params: { values: [4, 8, 15, 16, 23, 42] } }],
  ['Board, make an array', { action: 'create', scene: 'array', params: {} }],
  ['Board, make an array of 5', { scene: 'array', params: { count: 5 } }],
  ['Board, make an arrey of 5 elements 1 to 5', { scene: 'array', params: { count: 5, values: range(1, 5) } }],

  // --- Searches -----------------------------------------------------------
  ['Board, binary search 12', { scene: 'binary_search', params: { target: 12 } }],
  ['Board, minary search for 12', { scene: 'binary_search', params: { target: 12 } }],
  ['Board, by nary search for twelve', { scene: 'binary_search', params: { target: 12 } }],
  ['Board, search 12 using binary search', { scene: 'binary_search', params: { target: 12 } }],
  ['Board, binary search', { scene: 'binary_search', params: {} }],
  ['Board, linear search for 8', { action: 'run', scene: 'linear_search', params: { target: 8 } }],
  ['Board, liner search for eight', { scene: 'linear_search', params: { target: 8 } }],
  ['Board, find 7', { action: 'run', scene: null, params: { target: 7 } }],
  ['Board, where is 9', { scene: null, params: { target: 9 } }],

  // --- Array edits --------------------------------------------------------
  ['Board, change 14 to 40', { action: 'edit', scene: 'array', params: { op: 'change', from: 14, to: 40 } }],
  ['Board, replace 14 with 40', { params: { op: 'change', from: 14, to: 40 } }],
  ['Board, change index 3 to 40', { params: { op: 'change', index: 3, to: 40 } }],
  ['Board, add 20 at the end', { action: 'edit', scene: 'array', params: { op: 'add', value: 20 } }],
  ['Board, append 20', { params: { op: 'add', value: 20 } }],
  ['Board, make the middle box red', { action: 'edit', scene: 'array', params: { op: 'colour', colour: 'red', position: 'middle' } }],
  ['Board, colour index 2 green', { params: { op: 'colour', colour: 'green', index: 2 } }],
  ['Board, make 9 blue', { params: { op: 'colour', colour: 'blue', value: 9 } }],
  ['Board, sort it', { action: 'sort', scene: 'array' }],
  ['Board, short it', { action: 'sort', scene: 'array' }],
  ['Board, sort the array', { action: 'sort', scene: 'array' }],

  // --- Linked list --------------------------------------------------------
  ['Board, linked list 3, 7, 9', { action: 'create', scene: 'linked_list', params: { values: [3, 7, 9] } }],
  ['Board, make a link list of 3 7 and 9', { scene: 'linked_list', params: { values: [3, 7, 9] } }],
  ['Board, insert 5 after 3', { action: 'edit', scene: 'linked_list', params: { insert: 5, after: 3 } }],
  ['Board, insert node 5 after node 3', { params: { insert: 5, after: 3 } }],
  ['Board, add 5 after 3', { scene: 'linked_list', params: { insert: 5, after: 3 } }],

  // --- Right triangle -----------------------------------------------------
  ['Board, right triangle with sides 3 and 4, show squares', { action: 'create', scene: 'right_triangle', params: { sides: [3, 4] } }],
  ['Board, right angled triangle 5 and 12', { scene: 'right_triangle', params: { sides: [5, 12] } }],
  ['Board, Pythagoras 6 8', { scene: 'right_triangle', params: { sides: [6, 8] } }],
  ['Board, show the hippo tenuse for 3 and 4', { scene: 'right_triangle', params: { sides: [3, 4] } }],

  // --- Playback controls --------------------------------------------------
  ['Board, slower', { action: 'control', control: 'slower' }],
  ['Board, a little slower please', { control: 'slower' }],
  ['Board, slow down', { control: 'slower' }],
  ['Board, faster', { control: 'faster' }],
  ['Board, speed up', { control: 'faster' }],
  ['Board, pause', { control: 'pause' }],
  ['Board, stop', { control: 'pause' }],
  ['Board, play', { control: 'play' }],
  ['Board, continue', { control: 'play' }],
  ['Board, next step', { control: 'next' }],
  ['Board, go back', { control: 'back' }],
  ['Board, previous step', { control: 'back' }],
  ['Board, replay', { control: 'replay' }],
  ['Board, play it again', { control: 'replay' }],
  ['Board, start again', { control: 'replay' }],

  // --- History and narration ----------------------------------------------
  ['Board, undo', { action: 'undo' }],
  ['Board, undo that', { action: 'undo' }],
  ['Board, redo', { action: 'redo' }],
  ['Board, clear', { action: 'clear' }],
  ['Board, clear the board', { action: 'clear' }],
  ['Board, clear the array', { action: 'clear' }],
  ['Board, explain while you run', { action: 'explain', params: { on: true } }],
  ['Board, stop explaining', { action: 'explain', params: { on: false } }],

  // --- Hinglish -----------------------------------------------------------
  ['Board, 12 ko search karo', { action: 'run', scene: null, params: { target: 12 }, language: 'hi' }],
  ['Board, baarah ko dhoondo', { scene: null, params: { target: 12 } }],
  ['Board, das elements ka array banao, 1 se 10', { action: 'create', scene: 'array', params: { count: 10, values: range(1, 10) }, language: 'mixed' }],
  ['Board, 12 ko binary search karo', { scene: 'binary_search', params: { target: 12 } }],
  ['Board, 14 ko 40 se badlo', { action: 'edit', params: { op: 'change', from: 14, to: 40 } }],
  ['Board, end mein 20 jodo', { params: { op: 'add', value: 20 } }],
  ['Board, beech wala box laal karo', { params: { op: 'colour', colour: 'red', position: 'middle' } }],
  ['Board, 3 ke baad 5 daalo', { scene: 'linked_list', params: { insert: 5, after: 3 } }],
  ['Board, sort karo', { action: 'sort' }],
  ['Board, thoda dheere', { control: 'slower' }],
  ['Board, ruko', { control: 'pause' }],
  ['Board, phir se', { control: 'replay' }],
  ['Board, wapas', { action: 'undo' }],
  ['Board, saaf karo', { action: 'clear' }],
  ['Board, samjhao', { action: 'explain', params: { on: true } }],

  // --- Sorting ---------------------------------------------------------------
  ['Board, bubble sort it', { action: 'run', scene: 'sort', params: { algorithm: 'bubble' } }],
  ['Board, sort it using merge sort', { scene: 'sort', params: { algorithm: 'merge' } }],
  ['Board, merge sort 8 3 5 1', { scene: 'sort', params: { algorithm: 'merge', values: [8, 3, 5, 1] } }],
  ['Board, bubble sort karo', { scene: 'sort', params: { algorithm: 'bubble' } }],

  // --- Graphs ----------------------------------------------------------------
  ['Board, show a graph', { action: 'create', scene: 'graph' }],
  ['Board, BFS from A', { action: 'run', scene: 'graph', params: { algorithm: 'bfs', start: 'a' } }],
  ['Board, breadth first search from c', { scene: 'graph', params: { algorithm: 'bfs', start: 'c' } }],
  ['Board, shortest path from A to F', { scene: 'graph', params: { algorithm: 'dijkstra', start: 'a', end: 'f' } }],
  ['Board, run Dijkstra from B to E', { scene: 'graph', params: { algorithm: 'dijkstra', start: 'b', end: 'e' } }],
  ['Board, a se f tak shortest path', { scene: 'graph', params: { algorithm: 'dijkstra', start: 'a', end: 'f' } }],

  // --- Physics ---------------------------------------------------------------
  ['Board, throw a ball at 45 degrees at 20 metres per second', { action: 'create', scene: 'projectile', params: { speed: 20, angle: 45 } }],
  ['Board, launch it at 30 degrees, 25 m/s', { scene: 'projectile', params: { speed: 25, angle: 30 } }],
  ['Board, show projectile motion', { scene: 'projectile', params: {} }],
  ['Board, 60 degree par ball phenko', { scene: 'projectile', params: { angle: 60 } }],

  // --- Chemistry -------------------------------------------------------------
  ['Board, show the structure of sodium', { action: 'create', scene: 'atom', params: { element: 'sodium' } }],
  ['Board, Bohr model of carbon', { scene: 'atom', params: { element: 'carbon' } }],
  ['Board, atomic number 17', { scene: 'atom', params: { z: 17 } }],
  ['Board, oxygen ka atomic structure', { scene: 'atom', params: { element: 'oxygen' } }],

  // --- Answers to a clarifying question -----------------------------------
  ['Board, 10 elements 1 to 10', { action: 'answer', params: { count: 10, values: range(1, 10) } }],
  ['Board, 1 to 10', { action: 'answer', params: { values: range(1, 10) } }],
  ['Board, 12', { action: 'answer', params: { values: [12] } }],
];

describe('parser table', () => {
  it(`covers at least 40 utterances (${TABLE.length})`, () => {
    expect(TABLE.length).toBeGreaterThanOrEqual(40);
  });

  it.each(TABLE)('%s', (transcript, expected) => {
    expect(intentOf(transcript)).toMatchObject(expected);
  });
});

describe('parser branches', () => {
  it('with the wake word required, ignores speech without it', () => {
    const strict = (t: string) => parse([{ transcript: t, confidence: 0.92 }], ALL_RULES, { requireWake: true });
    expect(strict('binary search for 12').kind).toBe('ignored');
    expect(strict('so the middle element is 9').kind).toBe('ignored');
    expect(strict('Board, binary search for 12').kind).toBe('intent');
  });

  it('wake word optional (current): plain commands parse, marked not addressed', () => {
    const r = say('binary search for 12');
    expect(r.kind).toBe('intent');
    if (r.kind === 'intent') expect(r.intent).toMatchObject({ scene: 'binary_search', params: { target: 12 }, addressed: false });
    const woke = say('Board, binary search for 12');
    expect(woke.kind === 'intent' && woke.intent.addressed).toBe(true);
  });

  it('wake word optional: talk that is not a command stays silent (ignored, never unknown)', () => {
    expect(say('so the middle element is 9').kind).toBe('ignored');
    expect(say('look at this, every step throws away half').kind).toBe('ignored');
    expect(say('um uh').kind).toBe('ignored');
  });

  it('wake word optional: an unsure command without the wake word stays silent', () => {
    expect(say('binary search for 12', 0.4).kind).toBe('ignored');
    expect(say('Board, binary search for 12', 0.4).kind).toBe('lowConfidence');
  });

  it('reports low confidence for an empty or mumbled command', () => {
    expect(say('Board').kind).toBe('lowConfidence');
    expect(say('Board, um uh').kind).toBe('lowConfidence');
  });

  it('reports low confidence when the engine is unsure', () => {
    expect(say('Board, binary search for 12', 0.4).kind).toBe('lowConfidence');
  });

  it('penalises corrected words: 0.7 x 0.8 falls below 0.6', () => {
    expect(say('Board, binary search for 12', 0.7).kind).toBe('intent');
    expect(say('Board, minary search for 12', 0.7).kind).toBe('lowConfidence');
  });

  it('reports unknown for a clear sentence it has no rule for', () => {
    expect(say('Board, draw a binary tree with seven nodes').kind).toBe('unknown');
  });

  it('records corrected words for underlining', () => {
    expect(intentOf('Board, minary search for 12').corrected).toEqual(['binary']);
    expect(intentOf('Board, binary search for 12').corrected).toEqual([]);
  });

  it('falls through to a later alternative that matches', () => {
    const alts: Alternative[] = [
      { transcript: 'Board, binary surge for 12', confidence: 0.8 },
      { transcript: 'Board, binary search for 12', confidence: 0 },
    ];
    const r = parse(alts, ALL_RULES);
    expect(r.kind).toBe('intent');
    if (r.kind === 'intent') expect(r.intent.params).toEqual({ target: 12 });
  });

  it('accepts the wake word in a lower alternative', () => {
    const alts: Alternative[] = [
      { transcript: 'bored of binary search for 12', confidence: 0.7 },
      { transcript: 'Board, binary search for 12', confidence: 0 },
    ];
    expect(parse(alts, ALL_RULES).kind).toBe('intent');
  });

  it('demo input is always trusted', () => {
    const r = parse([{ transcript: 'Board, minary search for 12', confidence: 0 }], ALL_RULES, {
      source: 'demo',
    });
    expect(r.kind === 'intent' && r.intent.confidence).toBe(1);
  });
});

describe('effectiveConfidence', () => {
  it('treats 0 as "no estimate", not "wrong"', () => {
    expect(effectiveConfidence([{ transcript: 'x', confidence: 0 }], 0)).toBeGreaterThan(0.6);
  });
  it('keeps real scores', () => {
    expect(effectiveConfidence([{ transcript: 'x', confidence: 0.42 }], 0)).toBe(0.42);
  });
  it('scores an unrated lower alternative just below the top one', () => {
    const alts = [
      { transcript: 'a', confidence: 0.8 },
      { transcript: 'b', confidence: 0 },
    ];
    expect(effectiveConfidence(alts, 1)).toBeCloseTo(0.72);
  });
});
