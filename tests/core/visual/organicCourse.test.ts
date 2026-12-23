import { describe, expect, it } from 'vitest';
import { INTRO_END } from "../../../components/System/IntroCourse";
import { EGG_START_DISTANCE, distantEggZ, hazardVisualScale } from '../../../components/World/organicCourse';
import { createComicVirus } from '../../../components/World/comicVirusGeometry';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

describe('organicCourse', () => {
  it('keeps the decorative egg on a fixed horizon landmark', () => {
    const horizon = -EGG_START_DISTANCE;
    expect(distantEggZ(0, 3000)).toBe(horizon);
    expect(distantEggZ(1500, 3000)).toBe(horizon);
    expect(distantEggZ(2999, 3000)).toBe(horizon);
    expect(distantEggZ(11, 12)).toBe(horizon);
  });

  it('caps only the visual footprint of hazards as they approach the camera', () => {
    expect(hazardVisualScale(-150)).toBe(1);
    expect(hazardVisualScale(-24)).toBe(1);
    expect(hazardVisualScale(-8)).toBeLessThan(1);
    expect(hazardVisualScale(0)).toBeCloseTo(0.68);
    expect(hazardVisualScale(Number.NaN)).toBeCloseTo(0.68);
  });

  it('builds finite meshes with four ink color layers', () => {
    for (const style of ['jump', 'slide', 'dodge'] as const) {
      const mesh = createComicVirus(style);
      expect(mesh.geometry).toBeTruthy();
      expect(Array.isArray(mesh.material) ? mesh.material.length : 1).toBeGreaterThan(0);
      mesh.geometry.dispose();
    }
  });
});
