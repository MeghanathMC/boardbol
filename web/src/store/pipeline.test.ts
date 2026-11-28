/**
 * End-to-end through the real pipeline, scenes and store (T30, T31):
 * clarifying questions and the error replies from the PRD's table.
 */
import { resetBoard, useBoard } from './board';
import { pipeline } from './pipeline';
import { configureReplies } from './replies';

const spoken: string[] = [];
configureReplies({ tts: { speak: (t) => spoken.push(t), cancel: () => {} }, chime: () => {} });

const say = (t: string, confidence = 0.9) => pipeline.handleUtterance([{ transcript: t, confidence }]);
const s = () => useBoard.getState();
const reply = () => s().caption.reply;

beforeEach(() => {
  resetBoard();
  spoken.length = 0;
});

describe('clarifying questions', () => {
  it('"make an array" asks, speaks the question, then the answer draws it', async () => {
    await say('Board, make an array');
    expect(reply()?.key).toBe('askValues');
    expect(spoken).toEqual(['How many elements, and which numbers?']);
    expect(s().scene).toBeNull();

    await say('Board, 10 elements 1 to 10');
    expect(s().scene).toBe('array');
    expect(s().params.values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(s().pending).toBeNull();
  });

  it('a size without numbers draws empty boxes; "add some numbers" fills them', async () => {
    await say('only make an array of 5 elements');
    expect(s().params.values).toEqual([null, null, null, null, null]);
    await say('add some numbers');
    const values = s().params.values as number[];
    expect(values).toHaveLength(5);
    expect(values.every((v) => typeof v === 'number')).toBe(true);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });

  it('searching an array with empty boxes asks for numbers first', async () => {
    await say('make an array of 3 elements');
    await say('binary search for 4');
    expect(reply()?.key).toBe('arrayEmpty');
  });

  it('binary search without a number asks for it', async () => {
    await say('Board, make an array of 10 elements, 5 to 14');
    await say('Board, binary search');
    expect(reply()?.key).toBe('askTarget');
    await say('Board, 12');
    expect(s().scene).toBe('binary_search');
    expect(s().params.target).toBe(12);
  });

  it('triangle sides and linked list values can be answered', async () => {
    await say('Board, right triangle');
    expect(reply()?.key).toBe('askSides');
    await say('Board, 3 and 4');
    expect(s().params.sides).toEqual([3, 4]);

    await say('Board, linked list');
    expect(reply()?.key).toBe('askList');
    await say('Board, 3 7 9');
    expect(s().params.values).toEqual([3, 7, 9]);
  });

  it('a new command abandons the question', async () => {
    await say('Board, make an array');
    await say('Board, linked list 1 2');
    expect(s().pending).toBeNull();
    expect(s().scene).toBe('linked_list');
  });
});

describe('error replies (PRD table)', () => {
  it('talk that is not a command never changes the canvas', async () => {
    await say('so this is an array of ten elements');
    expect(s().scene).toBeNull();
    expect(reply()).toBeNull();
  });

  it('low confidence never draws', async () => {
    await say('Board, make an array of 5 elements, 1 to 5', 0.3);
    expect(s().scene).toBeNull();
    expect(reply()?.key).toBe('didntCatch');
  });

  it('search with no array on the canvas', async () => {
    await say('Board, binary search for 12');
    expect(reply()?.key).toBe('noArray');
    expect(s().scene).toBeNull();
  });

  it('binary search on an unsorted array warns instead of silently sorting', async () => {
    await say('Board, array 9 3 7');
    await say('Board, binary search for 3');
    expect(reply()?.key).toBe('notSorted');
    expect(s().params.values).toEqual([9, 3, 7]);
  });

  it('unsupported request names what BoardBol can draw', async () => {
    await say('Board, draw a binary tree with seven nodes');
    expect(reply()?.key).toBe('unsupported');
  });

  it('Hinglish commands work end to end', async () => {
    await say('Board, das elements ka array banao, 1 se 10');
    expect(s().params.values).toHaveLength(10);
    expect(s().lastLanguage).toBe('mixed');
    await say('Board, 7 ko search karo');
    expect(s().scene).toBe('binary_search');
    expect(s().params.target).toBe(7);
  });
});
