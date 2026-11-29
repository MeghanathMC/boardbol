import { HISTORY_LIMIT, type Step } from '../core/types';
import { resetBoard, useBoard, ZOOM_MAX, ZOOM_MIN } from './board';

const steps = (n: number): Step[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, data: { i } }));

const s = () => useBoard.getState();

beforeEach(() => resetBoard());

describe('board store', () => {
  it('starts empty', () => {
    expect(s().scene).toBeNull();
    expect(s().history).toEqual([]);
    expect(s().speed).toBe(1);
  });

  it('setScene draws and auto-plays multi-step scenes', () => {
    s().setScene('array', { values: [1, 2] }, steps(1));
    expect(s().scene).toBe('array');
    expect(s().playing).toBe(false);

    s().setScene('binary_search', { target: 2 }, steps(3));
    expect(s().playing).toBe(true);
    expect(s().stepIndex).toBe(0);
  });

  it('next, back and setStep stay in range', () => {
    s().setScene('binary_search', {}, steps(3));
    s().next();
    s().next();
    expect(s().stepIndex).toBe(2);
    s().next();
    expect(s().stepIndex).toBe(2);
    expect(s().playing).toBe(false);
    s().back();
    s().back();
    s().back();
    expect(s().stepIndex).toBe(0);
    s().setStep(99);
    expect(s().stepIndex).toBe(2);
  });

  it('play from the last step restarts; replay goes to 0', () => {
    s().setScene('binary_search', {}, steps(3));
    s().setStep(2);
    s().pause();
    s().play();
    expect(s().stepIndex).toBe(0);
    expect(s().playing).toBe(true);
    s().setStep(1);
    s().replay();
    expect(s().stepIndex).toBe(0);
  });

  it('slower and faster step through 0.25x … 2x and stop at the ends', () => {
    s().slower();
    expect(s().speed).toBe(0.75);
    s().slower();
    s().slower();
    s().slower();
    expect(s().speed).toBe(0.25);
    for (let i = 0; i < 6; i++) s().faster();
    expect(s().speed).toBe(2);
  });

  it('undo restores the previous scene and redo brings it back', () => {
    s().setScene('array', { values: [1, 2, 3] }, steps(1));
    s().setScene('array', { values: [1, 2, 40] }, steps(1));
    expect(s().undo()).toBe(true);
    expect(s().params).toEqual({ values: [1, 2, 3] });
    expect(s().redo()).toBe(true);
    expect(s().params).toEqual({ values: [1, 2, 40] });
    expect(s().redo()).toBe(false);
  });

  it('undo back to an empty board, then nothing more', () => {
    s().setScene('array', { values: [1] }, steps(1));
    s().clear();
    expect(s().scene).toBeNull();
    expect(s().undo()).toBe(true);
    expect(s().scene).toBe('array');
    expect(s().undo()).toBe(false);
  });

  it('a new change clears redo', () => {
    s().setScene('array', { values: [1] }, steps(1));
    s().setScene('array', { values: [2] }, steps(1));
    s().undo();
    s().setScene('array', { values: [3] }, steps(1));
    expect(s().future).toEqual([]);
  });

  it(`keeps at most ${HISTORY_LIMIT} history entries`, () => {
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) s().setScene('array', { values: [i] }, steps(1));
    expect(s().history.length).toBe(HISTORY_LIMIT);
    // Oldest entries are dropped, newest kept.
    expect(s().history.at(-1)?.params).toEqual({ values: [HISTORY_LIMIT + 8] });
  });

  it('clear on an empty board does nothing', () => {
    s().clear();
    expect(s().history).toEqual([]);
  });

  it('zoom is clamped to 50–200%', () => {
    s().setZoom(5);
    expect(s().zoom).toBe(ZOOM_MAX);
    s().zoomBy(-10);
    expect(s().zoom).toBe(ZOOM_MIN);
  });

  it('showReply replaces the interim text and gets a fresh id', () => {
    s().setInterim('board binary');
    s().showReply({ key: 'found', tone: 'success' });
    const first = s().caption.reply?.id;
    expect(s().caption.interim).toBe('');
    s().showReply({ key: 'found' });
    expect(s().caption.reply?.id).not.toBe(first);
  });

  it('new draws and replays animate; back, undo and redo show the finished drawing', () => {
    s().setScene('array', { values: [1] }, steps(3));
    const n0 = s().buildNonce;
    expect(s().motion).toBe('forward');
    s().next();
    expect(s().motion).toBe('forward');
    s().back();
    expect(s().motion).toBe('instant');
    s().replay();
    expect(s().motion).toBe('forward');
    expect(s().buildNonce).toBe(n0 + 1);
    s().setScene('array', { values: [2] }, steps(1));
    s().undo();
    expect(s().motion).toBe('instant');
    expect(s().params).toEqual({ values: [1] });
    s().redo();
    expect(s().motion).toBe('instant');
  });

  it('undo restores the step you were on', () => {
    s().setScene('binary_search', {}, steps(3));
    s().setStep(2);
    s().setScene('array', { values: [9] }, steps(1));
    s().undo();
    expect(s().stepIndex).toBe(2);
  });
});
