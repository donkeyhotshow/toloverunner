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

  it('preserves biome fog for the whole scene and blends only the tunnel haze', () => {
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
