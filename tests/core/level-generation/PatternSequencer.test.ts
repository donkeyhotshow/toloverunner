import { describe, it, expect } from 'vitest';
import { PatternSequencer } from '../../../core/level-generation/PatternSequencer';
import { SeededRNG } from '../../../core/level-generation/LevelSeedSystem';
import { ALL_LEVEL_PATTERNS } from '../../../core/level-generation/PatternCatalog';

describe('PatternSequencer recovery rules', () => {
  it('does not emit consecutive recovery corridors', () => {
    const sequencer = new PatternSequencer(new SeededRNG('recovery-no-streak'));
    let previousId = '';
    for (let index = 0; index < 240; index++) {
      const pattern = sequencer.getNextPattern(240);
      expect(
        !(previousId === 'SEG-E04' && pattern.id === 'SEG-E04'),
        `Consecutive recovery corridors at segment ${index}`
      ).toBe(true);
      previousId = pattern.id;
    }
  });

  it('inserts a recovery corridor by the fourth segment in a deterministic easy run', () => {
    const rng = {
      chance: () => false,
      pick: <T,>(items: readonly T[]) => items[0]!,
    } as unknown as SeededRNG;
    const sequencer = new PatternSequencer(rng);
    const sequence = Array.from({ length: 4 }, () => sequencer.getNextPattern(0));
    expect(sequence[3]?.id).toBe('SEG-E04');
    expect(ALL_LEVEL_PATTERNS.some(pattern => pattern.id === sequence[3]?.id)).toBe(true);
  });

  it('normalizes invalid time to the opening difficulty', () => {
    const sequencer = new PatternSequencer(new SeededRNG('invalid-time'));
    const pattern = sequencer.getNextPattern(Number.NaN);
    expect(pattern.difficulty).toBe('EASY');
  });
});

describe('authored pattern chains', () => {
  it('selects only registered patterns across a long seeded run', () => {
    const sequencer = new PatternSequencer(new SeededRNG('chain-continuation'));
    const known = new Set(ALL_LEVEL_PATTERNS.map(pattern => pattern.id));
    for (let index = 0; index < 180; index++) expect(known.has(sequencer.getNextPattern(150).id)).toBe(true);
  });
});
