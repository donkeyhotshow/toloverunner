import { describe, it, expect } from 'vitest';
import { LEVEL_PATTERNS, PatternDifficulty } from '../../../core/level-generation/LevelPatternLibrary';
import { ALL_LEVEL_PATTERNS } from '../../../core/level-generation/PatternCatalog';
import { listUnsafePatterns, segmentHasSafeRoute } from '../../../core/level-generation/patternReachability';

describe('patternReachability', () => {
  it('marks open rest corridor as safe', () => {
    const rest = LEVEL_PATTERNS.find(pattern => pattern.id === 'SEG-E04');
    expect(rest).toBeTruthy();
    expect(segmentHasSafeRoute(rest!)).toBe(true);
  });

  it('keeps every authored library pattern safe', () => {
    const unsafe = listUnsafePatterns(ALL_LEVEL_PATTERNS);
    expect(unsafe, `Unsafe patterns: ${unsafe.join(', ')}`).toEqual([]);
  });

  it('detects a three-lane lock even across a rounding boundary', () => {
    const locked = {
      id: 'TEST-LOCK',
      difficulty: PatternDifficulty.HARD,
      name: 'lock',
      idea: 'test',
      length: 20,
      elements: [
        { type: 'BACTERIA_BLOCKER' as never, lane: -1, z: 0.9 },
        { type: 'BACTERIA_BLOCKER' as never, lane: 0, z: 1.1 },
        { type: 'BACTERIA_BLOCKER' as never, lane: 1, z: 1.0 },
      ],
    };
    expect(segmentHasSafeRoute(locked)).toBe(false);
  });

  it('rejects invalid collision-window tolerances', () => {
    const rest = LEVEL_PATTERNS.find(pattern => pattern.id === 'SEG-E04')!;
    expect(segmentHasSafeRoute(rest, 0)).toBe(false);
    expect(segmentHasSafeRoute(rest, Number.NaN)).toBe(false);
  });
});
