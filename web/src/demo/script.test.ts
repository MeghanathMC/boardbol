/**
 * Keeps the demo honest: every scripted line goes through the real pipeline,
 * and each must do what the script means it to do.
 */
import { resetBoard, useBoard } from '../store/board';
import { pipeline } from '../store/pipeline';
import { configureReplies } from '../store/replies';
import { DEMO_SCRIPT } from './script';

configureReplies({ tts: null, chime: () => {} });

describe('demo script', () => {
  it('runs end to end with the expected outcomes', async () => {
    resetBoard();
    const outcomes: string[] = [];
    for (const line of DEMO_SCRIPT) {
      const r = await pipeline.handleUtterance([{ transcript: line.transcript, confidence: 1 }], {
        source: 'demo',
      });
      outcomes.push(r.kind === 'rejected' ? `rejected:${r.errorKey}` : r.kind);
      // Stand in for the player finishing the scene.
      const s = useBoard.getState();
      s.setStep(s.steps.length - 1);
      s.pause();
    }
    expect(outcomes).toEqual([
      'applied', // array 5..14
      'applied', // "minary" search, fixed to binary
      'applied', // search for 3 (not found)
      'ignored', // talk without "Board"
      'applied', // change 14 to 40
      'applied', // linear search for 8
      'applied', // unsorted array
      'rejected:notSorted', // binary search refused
      'applied', // sort it
      'applied', // binary search for 7
      'applied', // Hinglish search
      'applied', // linked list
      'applied', // insert 5 after 3
      'applied', // right triangle
    ]);
    expect(useBoard.getState().scene).toBe('right_triangle');
  });

  it('the Hinglish line switches captions to Hinglish', async () => {
    resetBoard();
    await pipeline.handleUtterance([{ transcript: 'Board, array 1, 3, 5', confidence: 1 }], { source: 'demo' });
    await pipeline.handleUtterance([{ transcript: 'Board, 3 ko search karo', confidence: 1 }], {
      source: 'demo',
    });
    expect(useBoard.getState().lastLanguage).not.toBe('en');
  });
});
