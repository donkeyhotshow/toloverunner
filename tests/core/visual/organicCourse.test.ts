import { describe, expect, it } from 'vitest';
import { INTRO_END } from "../../../components/System/IntroCourse";
import { EGG_MIN_DISTANCE, EGG_START_DISTANCE, eggApproach, distantEggZ } from '../../../components/World/organicCourse';
import { createComicVirus } from '../../../components/World/comicVirusGeometry';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

describe('organic comic course', () => {
  it('shows the egg only over the final 200m and keeps it ahead of the runner', () => {
    expect(eggApproach(0)).toBe(0);
    expect(eggApproach(2800)).toBe(0);
    expect(eggApproach(2801)).toBeGreaterThan(0);
    expect(distantEggZ(0)).toBe(-EGG_START_DISTANCE);
    expect(distantEggZ(2900)).toBeGreaterThan(distantEggZ(2801));
    expect(distantEggZ(3000)).toBe(-EGG_MIN_DISTANCE);
    expect(distantEggZ(100_000)).toBe(-EGG_MIN_DISTANCE);
    expect(distantEggZ(NaN)).toBe(-EGG_START_DISTANCE);
    expect(eggApproach(6, 12)).toBe(0);
    expect(eggApproach(11, 12)).toBeGreaterThan(0);
  });

  it('builds finite meshes with four ink color layers', () => {
    for (const style of ['jump', 'slide', 'dodge'] as const) {
      const mesh = createComicVirus(style);
      expect(mesh.groups).toHaveLength(4);
      expect(mesh.boundingSphere?.radius).toBeGreaterThan(0.4);
      expect(Array.from(mesh.getAttribute('position').array).every(Number.isFinite)).toBe(true);
      mesh.dispose();
    }
  });

  it('provides jump, slide and weak-cell lessons without an opening hit on the center line', () => {
    for (const seed of ['pink', 'mint', 'plum', 'shell']) {
      const generator = new ProceduralSystem(seed);
      const found: number[] = [];
      generator.setCallback(data => {
        for (let i = 0; i < data.length; i += 7) {
          const type = data[i]!;
          const distance = -data[i + 3]!;
          if (type < TYPE_MAP_KEYS.OBSTACLE_JUMP || type > TYPE_MAP_KEYS.BACTERIA_HAPPY || distance >= INTRO_END) continue;
          expect(data[i + 1]).not.toBe(0);
          expect(data[i + 2]).toBe(0);
          found.push(type);
        }
      });
      generator.requestChunk(0, 8, 3, BiomeType.FALLOPIAN_TUBE);
      generator.requestChunk(-160, 8, 3, BiomeType.FALLOPIAN_TUBE);
      expect(found.sort((a, b) => a - b)).toEqual([8, 9, 11]);
    }
  });
});
