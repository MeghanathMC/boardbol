/**
 * Real transcripts from Sarvam saaras:v4 (translit mode), recorded on
 * 2026-11-29 by speaking each sentence with Sarvam's own text-to-speech and
 * streaming it through BoardBol's relay. Sarvam writes numbers as words
 * ("Baarah", "Ek se paanch", "forty five") and ends with a full stop; the
 * built-in rules must understand them as they arrive, with no AI model.
 */
import { describe, expect, it } from 'vitest';
import { parse } from '../../core/parser';
import { ALL_RULES } from '../../scenes/registry';

const intentOf = (t: string) => {
  const r = parse([{ transcript: t, confidence: 0.9 }], ALL_RULES);
  if (r.kind !== 'intent') throw new Error(`"${t}" gave ${r.kind}`);
  return r.intent;
};

describe('what Sarvam hears, the rules understand', () => {
  it.each([
    ['Baarah ko search karo.', { action: 'run', params: { target: 12 } }],
    ['Sodium ka structure dikhao.', { action: 'create', scene: 'atom', params: { element: 'sodium' } }],
    ['Ek se paanch tak for loop chalao.', { action: 'create', scene: 'code', params: { template: 'count', from: 1, to: 5 } }],
    ['A se F tak shortest path.', { action: 'run', scene: 'graph', params: { algorithm: 'dijkstra' } }],
    ['Find the shortest path from A to F.', { action: 'run', scene: 'graph', params: { algorithm: 'dijkstra' } }],
    ['Throw a ball at forty five degrees at twenty meters per second.', { action: 'create', scene: 'projectile', params: { speed: 20, angle: 45 } }],
  ])('%s', (heard, expected) => expect(intentOf(heard)).toMatchObject(expected));
});
