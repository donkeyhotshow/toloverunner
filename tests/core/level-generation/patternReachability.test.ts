import { describe, it, expect } from 'vitest';
import { LEVEL_PATTERNS } from '../../../core/level-generation/LevelPatternLibrary';
import { listUnsafePatterns, segmentHasSafeRoute } from '../../../core/level-generation/patternReachability';

describe('patternReachability', () => {
  it('marks open rest corridor as safe', () => {
    const rest = LEVEL_PATTERNS.find(p => p.id === 'SEG-E04');
    expect(rest).toBeTruthy();
    expect(segmentHasSafeRoute(rest!)).toBe(true);
  });

  it('every library pattern has a safe route', () => {
    const unsafe = listUnsafePatterns(LEVEL_PATTERNS);
    expect(unsafe, `Unsafe patterns: ${unsafe.join(', ')}`).toEqual([]);
  });

  it('detects simultaneous 3-lane lock without vertical escape', () => {
    const bad = {
      id: 'TEST-LOCK',
      difficulty: LEVEL_PATTERNS[0].difficulty,
      name: 'lock',
      idea: 'test',
      length: 20,
      elements: [
        { type: 'BACTERIA_BLOCKER' as never, lane: -1, z: 10 },
        { type: 'BACTERIA_BLOCKER' as never, lane: 0, z: 10 },
        { type: 'BACTERIA_BLOCKER' as never, lane: 1, z: 10 },
      ],
    };
    expect(segmentHasSafeRoute(bad)).toBe(false);
  });
});
