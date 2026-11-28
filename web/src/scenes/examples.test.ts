/** Every example the cheat sheet shows must be a command BoardBol understands. */
import { controlExamples } from '../core/commonRules';
import { parse } from '../core/parser';
import { ALL_RULES, SCENES } from './registry';

const understood = (phrase: string) =>
  parse([{ transcript: `Board, ${phrase}`, confidence: 0.95 }], ALL_RULES);

describe('cheat sheet examples', () => {
  for (const scene of SCENES) {
    it.each(scene.examples)(`${scene.id}: "%s"`, (ex) => {
      const r = understood(ex);
      expect(r.kind).toBe('intent');
      // A plain "search for 3" resolves its scene later, from the board.
      if (r.kind === 'intent' && r.intent.scene !== null) expect(r.intent.scene).toBe(scene.id);
    });
  }

  it.each(controlExamples.flatMap((line) => line.split(' · ')))('control: "%s"', (ex) => {
    expect(understood(ex).kind).toBe('intent');
  });
});
