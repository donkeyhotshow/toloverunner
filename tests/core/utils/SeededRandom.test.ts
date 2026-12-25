import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../../../core/utils/SeededRandom';

describe('SeededRandom', () => {
  it('produces the same sequence for the same seed', () => {
    const first = new SeededRandom('chunk-1200');
    const second = new SeededRandom('chunk-1200');

    expect(Array.from({ length: 32 }, () => first.nextUint32()))
      .toEqual(Array.from({ length: 32 }, () => second.nextUint32()));
  });

  it('produces a different sequence for a different seed', () => {
    const first = new SeededRandom('chunk-1200');
    const second = new SeededRandom('chunk-1201');

    expect(Array.from({ length: 8 }, () => first.nextUint32()))
      .not.toEqual(Array.from({ length: 8 }, () => second.nextUint32()));
  });

  it('returns bounded integers and rejects invalid bounds', () => {
    const random = new SeededRandom(42);
    for (let index = 0; index < 100; index++) {
      expect(random.integer(7)).toBeGreaterThanOrEqual(0);
      expect(random.integer(7)).toBeLessThan(7);
    }

    expect(() => random.integer(0)).toThrow(RangeError);
    expect(() => random.integer(1.5)).toThrow(RangeError);
  });
});
