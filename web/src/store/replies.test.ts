import type { TTSProvider } from '../core/types';
import { resetBoard, useBoard } from './board';
import { configureReplies, deliver, narrateStep } from './replies';

const spoken: string[] = [];
const fakeTts: TTSProvider = { speak: (text) => spoken.push(text), cancel: () => {} };
let chimes = 0;

beforeEach(() => {
  resetBoard();
  spoken.length = 0;
  chimes = 0;
  configureReplies({ tts: fakeTts, chime: () => chimes++ });
});

describe('reply service', () => {
  it('shows every reply; speaks only when asked', () => {
    deliver({ key: 'cleared' });
    expect(useBoard.getState().caption.reply?.key).toBe('cleared');
    expect(spoken).toEqual([]);
    deliver({ key: 'askValues', speak: true });
    expect(spoken).toEqual(['How many elements, and which numbers?']);
  });

  it('chimes on success only', () => {
    deliver({ key: 'didntCatch', tone: 'warn' });
    expect(chimes).toBe(0);
    deliver({ key: 'arr.range', vars: { n: 10, first: 5, last: 14 }, tone: 'success' });
    expect(chimes).toBe(1);
  });

  it('speaks clarifying questions in Hinglish after a Hinglish command', () => {
    useBoard.getState().setLastLanguage('mixed');
    deliver({ key: 'askTarget', speak: true });
    expect(spoken).toEqual(['Kaun sa number dhoondhun?']);
  });

  it('narrates steps only while "explain" is on', () => {
    const step = { id: 'x', data: {}, captionKey: 'bs.right', captionVars: { mid: 4, value: 9, target: 12 } };
    narrateStep(step);
    expect(spoken).toEqual([]);
    useBoard.getState().setNarrate(true);
    narrateStep(step);
    expect(spoken).toEqual(['Mid is 9. 12 is bigger, so we drop the left half.']);
  });
});
