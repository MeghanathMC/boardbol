import { describe, expect, it } from 'vitest';
import { toPcm16 } from './sarvam';

describe('Sarvam audio', () => {
  it('turns float samples into 16-bit PCM, clipping out-of-range values', () => {
    expect(Array.from(toPcm16(new Float32Array([0, 0.5, -0.5, 1, -1, 2, -2])))).toEqual([0, 16383, -16384, 32767, -32768, 32767, -32768]);
  });
});
