import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType, ObjectType, WormTypes } from '../../../types';

const root = resolve(__dirname, '../../..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

/** Wire ids that the generator can emit as hazards (everything from OBSTACLE_JUMP on). */
const HAZARD_KEYS = Object.keys(TYPE_MAP_KEYS).filter(
  key => TYPE_MAP_KEYS[key as keyof typeof TYPE_MAP_KEYS] >= TYPE_MAP_KEYS.OBSTACLE_JUMP,
);

/** Parses `id: ObjectType.NAME` pairs out of useChunkSystem's ID_TO_TYPE_MAP. */
function readIdMap(): Map<number, string> {
  const source = read('components/World/hooks/useChunkSystem.ts');
  const block = source.match(/const ID_TO_TYPE_MAP[^{]*\{([\s\S]*?)\n\};/);
  if (!block?.[1]) throw new Error('ID_TO_TYPE_MAP not found');
  const map = new Map<number, string>();
  for (const m of block[1].matchAll(/(\d+):\s*ObjectType\.([A-Z_]+)/g)) map.set(Number(m[1]), m[2] ?? '');
  return map;
}

describe('live hazard coverage (generator → chunk system → renderer)', () => {
  it('ID_TO_TYPE_MAP resolves every generator wire id to the same-named ObjectType', () => {
    const idMap = readIdMap();
    for (const [key, id] of Object.entries(TYPE_MAP_KEYS)) {
      const resolved = idMap.get(id);
      expect(resolved, `wire id ${id} (${key}) missing in ID_TO_TYPE_MAP`).toBeDefined();
      if (id >= TYPE_MAP_KEYS.OBSTACLE_JUMP) expect(resolved).toBe(key);
      expect(ObjectType[resolved as keyof typeof ObjectType], `${resolved} is not an ObjectType`).toBeDefined();
    }
  });

  it('every emitted record has a known wire id and finite, positive hazard dimensions', () => {
    const known = new Set<number>(Object.values(TYPE_MAP_KEYS));
    const hazardIds = new Set<number>(HAZARD_KEYS.map(key => TYPE_MAP_KEYS[key as keyof typeof TYPE_MAP_KEYS]));
    const emittedHazards = new Set<number>();

    for (const seed of Array.from({ length: 12 }, (_, i) => `coverage-${i}`)) {
      const generator = new ProceduralSystem(seed);
      generator.setCallback(buffer => {
        expect(buffer.length % 7).toBe(0);
        for (let o = 0; o < buffer.length; o += 7) {
          const type = buffer[o] ?? -1;
          expect(known.has(type), `unknown wire id ${type}`).toBe(true);
          for (let k = 0; k < 7; k += 1) expect(Number.isFinite(buffer[o + k] ?? Number.NaN)).toBe(true);
          if (hazardIds.has(type)) {
            emittedHazards.add(type);
            expect(buffer[o + 5] ?? 0, 'hazard height').toBeGreaterThan(0);
            expect(buffer[o + 6] ?? 0, 'hazard width').toBeGreaterThan(0);
          }
        }
      });
      for (let chunk = 0; chunk < 16; chunk += 1) {
        generator.requestChunk(-chunk * 160, 8, 3, BiomeType.FALLOPIAN_TUBE);
      }
    }

    // The four main-course hazards must always show up; worms are covered by ProceduralWormEncounters.
    for (const key of ['OBSTACLE_JUMP', 'OBSTACLE_SLIDE', 'OBSTACLE_DODGE', 'BACTERIA_HAPPY'] as const) {
      expect(emittedHazards.has(TYPE_MAP_KEYS[key]), `${key} never emitted`).toBe(true);
    }
  });

  it('each hazard family has a renderer and a collision profile', () => {
    const obstacles = read('components/World/NewObstaclesRenderer.tsx');
    const biologic = read('components/World/BiologicEnemiesRenderer.tsx');
    const collision = read('core/physics/CollisionSystem.ts');

    for (const key of ['OBSTACLE_JUMP', 'OBSTACLE_SLIDE', 'OBSTACLE_DODGE']) {
      expect(obstacles, `${key} not drawn by NewObstaclesRenderer`).toContain(`ObjectType.${key}`);
      expect(collision, `${key} has no collision branch`).toContain(`ObjectType.${key}`);
    }
    expect(biologic).toContain('ObjectType.BACTERIA_HAPPY');
    expect(collision).toContain('ObjectType.BACTERIA_HAPPY');

    for (const key of ['GLOBUS_VULGARIS', 'GLOBUS_IRRITATUS', 'VERMIS_ELECTRICUS', 'VERMIS_OSCILLANS'] as const) {
      expect(WormTypes, `${key} missing from WormTypes (renderer + collision both key off it)`).toContain(ObjectType[key]);
    }
    expect(biologic).toContain('WormTypes');
    expect(collision).toContain('WormTypes');
  });
});
