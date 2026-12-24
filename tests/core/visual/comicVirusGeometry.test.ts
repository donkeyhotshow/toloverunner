import { afterEach, describe, expect, it } from 'vitest';
import { createComicVirus } from '../../../components/World/comicVirusGeometry';
import type { VirusStyle } from '../../../components/World/organicCourse';

const kinds: VirusStyle[] = ['jump', 'slide', 'dodge', 'weak'];
const geometries: ReturnType<typeof createComicVirus>[] = [];

afterEach(() => {
  geometries.splice(0).forEach((geometry) => geometry.dispose());
});

describe('comic organic enemy geometry', () => {
  it.each(kinds)('builds a finite, normalized %s model', (kind) => {
    const geometry = createComicVirus(kind);
    geometries.push(geometry);

    const position = geometry.getAttribute('position');
    const bounds = geometry.boundingBox;

    expect(position).toBeDefined();
    expect(position.count).toBeGreaterThan(0);
    expect(bounds).not.toBeNull();
    expect(bounds!.min.x).toBeCloseTo(-0.5, 5);
    expect(bounds!.max.x).toBeCloseTo(0.5, 5);
    expect(bounds!.min.y).toBeCloseTo(0, 5);
    expect(bounds!.max.y).toBeCloseTo(1, 5);
    expect(bounds!.min.z).toBeCloseTo(-0.5, 5);
    expect(bounds!.max.z).toBeCloseTo(0.5, 5);

    for (let index = 0; index < position.count; index += 1) {
      expect(Number.isFinite(position.getX(index))).toBe(true);
      expect(Number.isFinite(position.getY(index))).toBe(true);
      expect(Number.isFinite(position.getZ(index))).toBe(true);
    }
  });

  it('keeps the blue slide model as a valid merged geometry', () => {
    const geometry = createComicVirus('slide');
    geometries.push(geometry);

    expect(geometry.getAttribute('position').count).toBeGreaterThan(500);
  });

  it('keeps the blue central underpass clear above the road-contact legs', () => {
    const geometry = createComicVirus('slide');
    geometries.push(geometry);
    const position = geometry.getAttribute('position');
    let lowestCentralBodyY = Number.POSITIVE_INFINITY;

    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      if (Math.abs(x) <= 0.12 && Math.abs(z) <= 0.12) {
        lowestCentralBodyY = Math.min(lowestCentralBodyY, position.getY(index));
      }
    }

    // The legs may touch the road at the sides, but the central torso must
    // remain elevated; the renderer applies additional art-only vertical scale.
    expect(lowestCentralBodyY).toBeGreaterThan(0.48);
  });
});
