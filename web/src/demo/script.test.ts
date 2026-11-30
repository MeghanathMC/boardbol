/**
 * Keeps the demo honest: every scripted line goes through the real pipeline,
 * and each must do what the script means it to do.
 */
import { resetBoard, useBoard } from '../store/board';
import { pipeline } from '../store/pipeline';
import { configureReplies } from '../store/replies';
import { getScene } from '../scenes/registry';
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
      'ignored', // talk that isn't a command
      'applied', // linked list
      'applied', // insert 5 after 3
      'applied', // Dijkstra A -> F
      'applied', // right triangle
      'applied', // sodium
      'applied', // chlorine (Hinglish)
      'applied', // projectile
      'applied', // bubble sort
      'applied', // merge sort
      'applied', // for loop: sum of 1 to 3, in memory
      'applied', // the same program in Python
    ]);
    expect(useBoard.getState().scene).toBe('code');
  });

  it('visits every domain', async () => {
    resetBoard();
    const domains = new Set<string>();
    for (const line of DEMO_SCRIPT) {
      await pipeline.handleUtterance([{ transcript: line.transcript, confidence: 1 }], { source: 'demo' });
      const scene = useBoard.getState().scene;
      if (scene) domains.add(getScene(scene)?.domain ?? '');
    }
    expect([...domains].sort()).toEqual(['chemistry', 'cs', 'maths', 'physics']);
  });
});
