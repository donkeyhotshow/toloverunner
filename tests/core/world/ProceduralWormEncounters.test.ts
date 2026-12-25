import { describe, expect, it } from 'vitest';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

const WORM_TYPE_IDS = [
  TYPE_MAP_KEYS.GLOBUS_VULGARIS,
  TYPE_MAP_KEYS.GLOBUS_IRRITATUS,
  TYPE_MAP_KEYS.VERMIS_ELECTRICUS,
  TYPE_MAP_KEYS.VERMIS_OSCILLANS,
] as const;

describe('procedural worm encounters', () => {
  it('emits every authored worm archetype outside the protected intro', () => {
    const seen = new Set<number>();

    // GLOBUS_IRRITATUS is a rare archetype (~6 hits per 40 seeds); a wide seed sweep keeps this robust to RNG-stream shifts.
    for (const seed of Array.from({ length: 40 }, (_, index) => `worm-${index}`)) {
      const generator = new ProceduralSystem(seed);
      generator.setCallback(buffer => {
        for (let offset = 0; offset < buffer.length; offset += 7) {
          const type = buffer[offset];
          const distance = -(buffer[offset + 3] ?? 0);
          if (type !== undefined && distance >= 180 && WORM_TYPE_IDS.includes(type as typeof WORM_TYPE_IDS[number])) {
            seen.add(type);
          }
        }
      });

      for (let chunk = 0; chunk < 24; chunk += 1) {
        generator.requestChunk(-chunk * 160, 8, 3, BiomeType.FALLOPIAN_TUBE);
      }
    }

    expect([...seen].sort((a, b) => a - b)).toEqual([...WORM_TYPE_IDS].sort((a, b) => a - b));
  });
});
