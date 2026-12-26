import { describe, expect, it } from 'vitest';
import { BiomeType } from '../../../types';
import { BIOME_COLOR_TARGETS, TUNNEL_HAZE_HEX, blendTowardTunnelHaze } from '../../../core/visual/legacyBiomePaletteBridge';
import {
  FALLOPIAN_TUBE_PALETTE,
  UTERINE_CHAMBER_PALETTE,
  OVARIAN_LABYRINTH_PALETTE,
  BLOODSTREAM_RUSH_PALETTE,
} from '../../../src/biomes/palette';

describe('legacy biome palette bridge', () => {
  it('maps restored palettes to existing live biomes without adding a second progression system', () => {
    expect(BIOME_COLOR_TARGETS[BiomeType.FALLOPIAN_TUBE].primary).toBe(FALLOPIAN_TUBE_PALETTE.primary);
    expect(BIOME_COLOR_TARGETS[BiomeType.VEIN_TUNNEL].primary).toBe(UTERINE_CHAMBER_PALETTE.primary);
    expect(BIOME_COLOR_TARGETS[BiomeType.OVARY_CORRIDOR].primary).toBe(OVARIAN_LABYRINTH_PALETTE.primary);
    expect(BIOME_COLOR_TARGETS[BiomeType.FALLOPIAN_EXPRESS].primary).toBe(BLOODSTREAM_RUSH_PALETTE.primary);
  });

  it('provides complete color targets for every live biome', () => {
    for (const target of Object.values(BIOME_COLOR_TARGETS)) {
      expect(target.primary).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.secondary).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.accent).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.fog).toMatch(/^#[0-9A-F]{6}$/i);
      expect(target.light).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('keeps scene fog close to the tunnel haze so the tunnel end never shows a red disc', () => {
    const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const haze = rgb(TUNNEL_HAZE_HEX);
    for (const [biome, target] of Object.entries(BIOME_COLOR_TARGETS)) {
      const fog = rgb(target.fog);
      expect(Math.max(...fog.map((c, i) => Math.abs(c - haze[i]!))), biome).toBeLessThanOrEqual(40);
    }
    expect(blendTowardTunnelHaze('#3D0000')).not.toBe('#3D0000');
  });
});
