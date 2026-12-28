import { describe, expect, it } from 'vitest';
import { BiomeType } from '../../../types';
import { BIOME_COLOR_TARGETS, LEGACY_BIOME_PALETTE_MAP, TUNNEL_HAZE_HEX, blendTowardTunnelHaze } from '../../../core/visual/legacyBiomePaletteBridge';
import { BIOME_CONFIG } from '../../../constants';
import {
  FALLOPIAN_TUBE_PALETTE,
  UTERINE_CHAMBER_PALETTE,
  OVARIAN_LABYRINTH_PALETTE,
  BLOODSTREAM_RUSH_PALETTE,
} from '../../../src/biomes/palette';

describe('legacy biome palette bridge', () => {
  it('keeps the four intentional visual mappings explicit', () => {
    expect(LEGACY_BIOME_PALETTE_MAP).toEqual({
      [BiomeType.FALLOPIAN_TUBE]: FALLOPIAN_TUBE_PALETTE,
      [BiomeType.VEIN_TUNNEL]: UTERINE_CHAMBER_PALETTE,
      [BiomeType.OVARY_CORRIDOR]: OVARIAN_LABYRINTH_PALETTE,
      [BiomeType.FALLOPIAN_EXPRESS]: BLOODSTREAM_RUSH_PALETTE,
    });
  });

  it('retains legacy colors for live biomes without a catalogue palette mapping', () => {
    const unmapped = [
      BiomeType.BIO_JUNGLE,
      BiomeType.EGG_ZONE,
      BiomeType.SPERM_DUCT,
      BiomeType.IMMUNE_SYSTEM,
    ];
    for (const biome of unmapped) {
      const legacy = BIOME_CONFIG[biome];
      const target = BIOME_COLOR_TARGETS[biome];
      expect(LEGACY_BIOME_PALETTE_MAP[biome]).toBeUndefined();
      expect(target.primary).toBe(legacy.color);
      expect(target.secondary).toBe(legacy.roadColor);
      expect(target.accent).toBe(legacy.accentColor);
      expect(target.fog).toBe(legacy.fogColor ?? legacy.color);
    }
  });

  it('provides complete color targets for every live biome', () => {
    expect(Object.keys(BIOME_COLOR_TARGETS).sort()).toEqual(Object.values(BiomeType).sort());
    for (const target of Object.values(BIOME_COLOR_TARGETS)) {
      expect(target.primary).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.secondary).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.accent).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.fog).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.light).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('preserves catalogue fog colors and blends only the tunnel haze', () => {
    expect(BIOME_COLOR_TARGETS[BiomeType.FALLOPIAN_TUBE].fog).toBe(FALLOPIAN_TUBE_PALETTE.fog);
    expect(BIOME_COLOR_TARGETS[BiomeType.VEIN_TUNNEL].fog).toBe(UTERINE_CHAMBER_PALETTE.fog);
    expect(BIOME_COLOR_TARGETS[BiomeType.OVARY_CORRIDOR].fog).toBe(OVARIAN_LABYRINTH_PALETTE.fog);
    expect(BIOME_COLOR_TARGETS[BiomeType.FALLOPIAN_EXPRESS].fog).toBe(BLOODSTREAM_RUSH_PALETTE.fog);

    const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const haze = rgb(TUNNEL_HAZE_HEX);
    const blendedHaze = rgb(blendTowardTunnelHaze('#3D0000'));
    expect(blendedHaze).not.toEqual(rgb('#3D0000'));
    expect(Math.max(...blendedHaze.map((c, i) => Math.abs(c - haze[i]!)))).toBeLessThanOrEqual(40);
  });
});

describe('tunnel end background', () => {
  it('Environment paints the scene background with the tunnel-haze blend of the biome fog', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/World/Environment.tsx', 'utf8');
    expect(src).toContain("blendTowardTunnelHaze('#' + colors.fog.getHexString())");
    expect(src).not.toMatch(/<color attach="background" args=\{\[colors\.fog\]\}/);
  });
});
