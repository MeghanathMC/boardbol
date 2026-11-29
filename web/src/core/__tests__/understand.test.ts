import { describe, expect, it } from 'vitest';
import { looksLikeRequest } from '../understand';

describe('looksLikeRequest (rules-first mode filter)', () => {
  it.each([
    'could you put up ten empty boxes',
    'show me how the ball flies at 30 degrees',
    'what does chlorine look like as an atom',
    'find the cheapest route from A to F',
    'ek array banao',
  ])('%s → sent to the model', (t) => expect(looksLikeRequest(t)).toBe(true));

  it.each(['okay everyone settle down', 'good morning class', 'any doubts so far?'])(
    '%s → stays local',
    (t) => expect(looksLikeRequest(t)).toBe(false),
  );
});
