import { describe, expect, it } from 'vitest';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

const HAZARD_TYPES = new Set<number>([
  TYPE_MAP_KEYS.OBSTACLE_JUMP,
  TYPE_MAP_KEYS.OBSTACLE_SLIDE,
  TYPE_MAP_KEYS.OBSTACLE_DODGE,
  TYPE_MAP_KEYS.BACTERIA_HAPPY,
  TYPE_MAP_KEYS.GLOBUS_VULGARIS,
  TYPE_MAP_KEYS.GLOBUS_IRRITATUS,
  TYPE_MAP_KEYS.VERMIS_ELECTRICUS,
  TYPE_MAP_KEYS.VERMIS_OSCILLANS,
]);

/**
 * Deterministic generator stress test. Every simultaneous three-lane block
 * must be a uniform jump or slide wave; mixed actions across all lanes leave
 * no legal response. The seeded loop makes failures reproducible.
 */
describe('procedural generation stress', () => {
  it('keeps every generated simultaneous three-lane wave actionable across 10,000 seeds', () => {
    const biome = BiomeType.FALLOPIAN_TUBE;

    for (let index = 0; index < 10_000; index += 1) {
      const seed = `balance-stress-${index}`;
      const world = new ProceduralSystem(seed);
      const rows: number[][] = [];

      world.setCallback(buffer => {
        for (let offset = 0; offset < buffer.length; offset += 7) {
          rows.push(Array.from(buffer.slice(offset, offset + 7)));
        }
      });

      world.requestChunk(0, 45, 3, biome);

      const waves = new Map<string, Array<{ type: number; x: number }>>();
      for (const row of rows) {
        const type = row[0] ?? -1;
        if (!HAZARD_TYPES.has(type)) continue;

        const z = row[3] ?? 0;
        const key = z.toFixed(2);
        const wave = waves.get(key) ?? [];
        wave.push({ type, x: row[1] ?? 0 });
        waves.set(key, wave);
      }

      for (const [z, hazards] of waves) {
        // The shared road-curve offset shifts every lane equally, so compare
        // exact lateral positions rather than rounding x to a lane index.
        const occupiedLanes = new Set(hazards.map(({ x }) => x.toFixed(2)));
        if (occupiedLanes.size < 3) continue;

        const actions = new Set(hazards.map(({ type }) => type));
        const actionableUniformWave =
          actions.size === 1 &&
          (actions.has(TYPE_MAP_KEYS.OBSTACLE_JUMP) ||
            actions.has(TYPE_MAP_KEYS.OBSTACLE_SLIDE));

        expect(
          actionableUniformWave,
          `Seed ${seed} generated a mixed or non-actionable full-width wave at z=${z}: ${JSON.stringify(hazards)}`,
        ).toBe(true);
      }
    }
  }, 120_000);
});
