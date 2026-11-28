import { en } from '../messages/en';
import { hi } from '../messages/hi';
import { speakable, t, tSay } from '../messages';

const placeholders = (s: string) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));

describe('message catalogues', () => {
  it('every Hinglish key exists in English', () => {
    const missing = Object.keys(hi).filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('Hinglish uses only placeholders the English message provides', () => {
    for (const [k, v] of Object.entries(hi)) {
      const allowed = placeholders((en as Record<string, string>)[k] ?? '');
      for (const p of placeholders(v ?? '')) expect([k, allowed.has(p)]).toEqual([k, true]);
    }
  });

  it('every reply key used by the pipeline and scenes exists', () => {
    const used = [
      'didntCatch', 'unsupported', 'askValues', 'askValuesCount', 'tooMany', 'noArray', 'valueNotFound',
      'indexOut', 'colourTarget', 'askTarget', 'notSorted', 'askList', 'listTooLong', 'noList',
      'afterMissing', 'askSides', 'sideRange', 'bs.found', 'bs.notFound', 'ls.found', 'ls.notFound',
      'll.inserted', 'rt.hyp', 'rt.hypRoot', 'arr.range', 'arr.list', 'micBlocked', 'unsupportedBrowser',
      'network',
    ];
    expect(used.filter((k) => !(k in en))).toEqual([]);
  });
});

describe('t', () => {
  it('fills placeholders and follows the language', () => {
    expect(t('bs.found', { target: 12, index: 7, checks: 2, checksWord: 'steps' })).toBe(
      'Found 12 at index 7 in 2 steps',
    );
    expect(t('bs.found', { target: 12, index: 7, checks: 2, checksWord: 'steps' }, 'mixed')).toBe(
      '12 mila, index 7 par, 2 steps mein',
    );
  });
  it('falls back to English, then to the key', () => {
    expect(t('label.low', undefined, 'hi')).toBe('low');
    expect(t('no.such.key')).toBe('no.such.key');
  });
});

describe('speech wording', () => {
  it('turns symbols into words', () => {
    expect(speakable('mid = 4: 9 < 12 → go right')).toBe('mid equals 4: 9 is less than 12, go right');
    expect(speakable('3² + 4² = 25')).toBe('3 squared + 4 squared equals 25');
  });
  it('prefers the .say wording', () => {
    expect(tSay('bs.right', { mid: 4, value: 9, target: 12 })).toBe(
      'Mid is 9. 12 is bigger, so we drop the left half.',
    );
    expect(tSay('bs.right', { mid: 4, value: 9, target: 12 }, 'mixed')).toBe(
      'Mid 9 hai. 12 bada hai, toh left half hata do.',
    );
  });
  it('speaks a caption without a .say version', () => {
    expect(tSay('arr.changed', { from: 14, to: 40 })).toBe('Changed 14, 40');
  });
});
