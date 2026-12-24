import { describe, expect, it } from 'vitest';
import { ASSET_CATALOG, clampInspectorPhase } from '../components/Debug/assetInspectorCatalog';

describe('3D asset inspector catalog', () => {
  it('contains the hero, enemies, obstacles and all four pickup assets', () => {
    expect(ASSET_CATALOG.map(asset => asset.id)).toEqual([
      'hero', 'virus', 'phage', 'worm', 'spore', 'side-barrier', 'coin', 'dna', 'magnet', 'nitro',
    ]);
    expect(new Set(ASSET_CATALOG.map(asset => asset.category))).toEqual(new Set(['hero', 'enemy', 'obstacle', 'pickup']));
  });

  it('clamps the animation scrubber to its normalized range', () => {
    expect(clampInspectorPhase(-10)).toBe(0);
    expect(clampInspectorPhase(42.5)).toBe(42.5);
    expect(clampInspectorPhase(120)).toBe(100);
    expect(clampInspectorPhase(Number.NaN)).toBe(0);
    expect(clampInspectorPhase(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('defines positive dimensions and a finite floor pivot for every asset', () => {
    for (const asset of ASSET_CATALOG) {
      expect(asset.dimensions.every(value => Number.isFinite(value) && value > 0)).toBe(true);
      expect(Number.isFinite(asset.pivotHeight)).toBe(true);
    }
  });
});
