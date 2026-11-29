/**
 * Speed picker and the replay list: everything drawn can be shown again from
 * its saved steps, without the language model.
 */
import { DEMO_SCRIPT } from '../demo/script';
import { SPEEDS } from '../core/types';
import { REPLAY_LIMIT, resetBoard, useBoard } from './board';
import { pipeline } from './pipeline';
import { configureReplies } from './replies';

configureReplies({ tts: { speak: () => {}, cancel: () => {} }, chime: () => {} });
const say = (t: string, source?: 'demo') => pipeline.handleUtterance([{ transcript: t, confidence: 0.9 }], source ? { source } : undefined);
const s = () => useBoard.getState();

beforeEach(() => resetBoard());

describe('speed', () => {
  it('offers six speeds; "slower"/"faster" step through them and stop at the ends', async () => {
    expect(SPEEDS).toEqual([0.25, 0.5, 0.75, 1, 1.5, 2]);
    s().setSpeed(1);
    await say('slower');
    expect(s().speed).toBe(0.75);
    for (let i = 0; i < 5; i++) await say('slower');
    expect(s().speed).toBe(0.25);
    for (let i = 0; i < 8; i++) await say('faster');
    expect(s().speed).toBe(2);
  });
});

describe('replay list', () => {
  it('every drawing is listed, newest first, with what was said', async () => {
    await say('make an array of 5 elements, 1 to 5');
    await say('binary search for 4');
    expect(s().replays.map((r) => r.scene)).toEqual(['binary_search', 'array']);
    expect(s().replays[0]).toMatchObject({ domain: 'cs', said: 'binary search for 4' });
  });

  it('replay from the start plays the saved steps; "result" jumps to the end', async () => {
    await say('make an array of 5 elements, 1 to 5');
    await say('binary search for 4');
    const search = s().replays[0]!;
    await say('throw a ball at 45 degrees at 20 metres per second');
    expect(s().scene).toBe('projectile');

    s().playReplay(search.id, 'start');
    expect(s()).toMatchObject({ scene: 'binary_search', stepIndex: 0, playing: true, motion: 'forward', activeReplay: search.id });
    expect(s().steps).toBe(search.steps);

    s().playReplay(search.id, 'end');
    expect(s()).toMatchObject({ stepIndex: search.steps.length - 1, playing: false, motion: 'instant' });
  });

  it('replaying doesn\'t add to the list, and undo goes back to what was on the board', async () => {
    await say('make an array of 5 elements, 1 to 5');
    await say('show the structure of sodium');
    s().playReplay(s().replays[1]!.id, 'start');
    expect(s().replays).toHaveLength(2);
    expect(s().scene).toBe('array');
    s().undo();
    expect(s().scene).toBe('atom');
  });

  it('"show the previous one" plays the animation before the current one, then the one before that', async () => {
    await say('make an array of 5 elements, 1 to 5');
    await say('show the structure of sodium');
    await say('throw a ball at 45 degrees at 20 metres per second');
    await say('show the previous one');
    expect(s().scene).toBe('atom');
    expect(s().caption.reply?.key).toBe('showingEarlier');
    await say('show the last one again');
    expect(s().scene).toBe('array');
    await say('pichla wala');
    expect(s().caption.reply?.key).toBe('noEarlier');
  });

  it('"previous" on its own is still one step back', async () => {
    await say('make an array of 5 elements, 1 to 5');
    await say('binary search for 4');
    s().toEnd();
    const at = s().stepIndex;
    await say('previous');
    expect(s().stepIndex).toBe(at - 1);
  });

  it('demo lines stay out of the list', async () => {
    await say('make an array of 5 elements, 1 to 5', 'demo');
    expect(s().replays).toHaveLength(0);
  });

  it('keeps the newest entries only', () => {
    for (let i = 0; i < REPLAY_LIMIT + 5; i++) {
      s().addReplay({ scene: 'array', domain: 'cs', label: `n${i}`, said: '', params: {}, steps: [] });
    }
    expect(s().replays).toHaveLength(REPLAY_LIMIT);
    expect(s().replays[0]!.label).toBe(`n${REPLAY_LIMIT + 4}`);
  });

  it('every scene\'s steps survive being saved and loaded (JSON) unchanged', async () => {
    for (const line of DEMO_SCRIPT) await say(line.transcript);
    expect(new Set(s().replays.map((r) => r.scene)).size).toBeGreaterThanOrEqual(8);
    for (const r of s().replays) expect(JSON.parse(JSON.stringify(r.steps))).toEqual(r.steps);
  });
});
