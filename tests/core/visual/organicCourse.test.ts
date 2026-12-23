import { describe, expect, it } from 'vitest';
import { INTRO_END } from "../../../components/System/IntroCourse";
import { RUNNER_HAZARDS } from '../../../core/physics/runnerHazards';
import { EGG_START_DISTANCE, distantEggZ, hazardVisualHeight, hazardVisualScale } from '../../../components/World/organicCourse';
import { createComicVirus } from '../../../components/World/comicVirusGeometry';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

describe('organic comic course', () => {
  it('keeps the egg visible at a fixed horizon distance until the finish choreography', () => {
    const horizon = -EGG_START_DISTANCE;
    expect(distantEggZ(0)).toBe(horizon);
    expect(distantEggZ(2800)).toBe(horizon);
    expect(distantEggZ(2999)).toBe(horizon);
    expect(distantEggZ(3000)).toBe(horizon);
    expect(distantEggZ(100_000)).toBe(horizon);
    expect(distantEggZ(NaN)).toBe(horizon);
    expect(distantEggZ(0, 12)).toBe(horizon);
    expect(distantEggZ(11, 12)).toBe(horizon);
  });

  it('caps only the visual footprint of hazards as they approach the camera', () => {
    expect(hazardVisualScale(-150)).toBe(1);
    expect(hazardVisualScale(-24)).toBe(1);
    expect(hazardVisualScale(-8)).toBeLessThan(1);
    expect(hazardVisualScale(0)).toBeCloseTo(0.68);
    expect(hazardVisualScale(Number.NaN)).toBeCloseTo(0.68);
  });

  it('restores vertical volume in low-profile hazard art without changing physics dimensions', () => {
    const slideArtHeight = hazardVisualHeight('slide', RUNNER_HAZARDS.slide.height);
    const jumpArtHeight = hazardVisualHeight('jump', RUNNER_HAZARDS.jump.height);
    expect(slideArtHeight).toBeGreaterThan(RUNNER_HAZARDS.slide.height);
    expect(jumpArtHeight).toBeGreaterThan(RUNNER_HAZARDS.jump.height);
    expect(hazardVisualHeight('dodge', RUNNER_HAZARDS.dodge.height)).toBe(RUNNER_HAZARDS.dodge.height);
    expect(RUNNER_HAZARDS.slide.height).toBe(0.78);
    expect(RUNNER_HAZARDS.jump.height).toBe(0.92);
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
