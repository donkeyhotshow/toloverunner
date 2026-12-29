import { describe, expect, it } from 'vitest';
import { BIOME_CONFIG } from '../../../constants/world';
import { BiomeType } from '../../../types';

describe('legacy runtime biome registry', () => {
  it('registers every BiomeType exactly once', () => {
    const registered = Object.keys(BIOME_CONFIG).sort();
    const declared = Object.values(BiomeType).sort();

    expect(registered).toEqual(declared);
  });

  it('provides valid rendering colors and fog density for every runtime biome', () => {
    const colorFields = [
      'color',
      'roadColor',
      'wallColor',
      'glowColor',
      'accentColor',
    ] as const;

    for (const [biome, config] of Object.entries(BIOME_CONFIG)) {
      for (const field of colorFields) {
        expect(config[field], `${biome}.${field}`).toMatch(/^#[0-9a-fA-F]{6}$/);
      }

      expect(Number.isFinite(config.fogDensity), `${biome}.fogDensity`).toBe(true);
      expect(config.fogDensity, `${biome}.fogDensity`).toBeGreaterThan(0);
    }
  });

  it('keeps the four new biome catalogue IDs separate from the legacy runtime enum', () => {
    const legacyIds = new Set(Object.values(BiomeType));
    const newCatalogueIds = [
      'fallopian_tube',
      'uterine_chamber',
      'ovarian_labyrinth',
      'bloodstream_rush',
    ];

    for (const id of newCatalogueIds) {
      expect(legacyIds.has(id as BiomeType), id).toBe(false);
    }
  });
});
