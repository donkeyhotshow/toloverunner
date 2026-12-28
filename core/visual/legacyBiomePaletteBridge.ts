/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Adapts the restored v2.5 palettes to the live BiomeType catalogue.
 * This is a visual-only mapping: spawn rules and biome progression stay owned by the live game.
 */
import { BiomeType } from '../../types';
import { BIOME_CONFIG } from '../../constants';
import type { BiomePalette } from '../../src/biomes/interfaces';
import {
  FALLOPIAN_TUBE_PALETTE,
  UTERINE_CHAMBER_PALETTE,
  OVARIAN_LABYRINTH_PALETTE,
  BLOODSTREAM_RUSH_PALETTE,
} from '../../src/biomes/palette';

/** Tunnel wall far-haze colour (ParallaxTunnel `uColorGroove`). Scene fog/background must converge to it,
 * otherwise the tunnel mouth shows a hard dark-red disc against the purple walls. */
export const TUNNEL_HAZE_HEX = '#29152B';
const HAZE_PULL = 0.78;

export function blendTowardTunnelHaze(hex: string, amount = HAZE_PULL): string {
  const parse = (value: string) => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
  const from = parse(hex);
  const to = parse(TUNNEL_HAZE_HEX);
  return '#' + from.map((c, i) => Math.round(c + (to[i]! - c) * amount).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export interface BiomeColorTarget {
  primary: string;
  secondary: string;
  accent: string;
  fog: string;
  light: string;
}

/**
 * Deliberate visual-only bridge from the four restored catalogue palettes to the
 * existing eight-biome runtime. Unlisted legacy biomes retain their legacy colors.
 *
 * Do not extend this map as part of a gameplay migration: spawn rules, progression,
 * and object-density semantics require separate compatibility work and tests.
 */
export const LEGACY_BIOME_PALETTE_MAP: Partial<Record<BiomeType, BiomePalette>> = {
  [BiomeType.FALLOPIAN_TUBE]: FALLOPIAN_TUBE_PALETTE,
  [BiomeType.VEIN_TUNNEL]: UTERINE_CHAMBER_PALETTE,
  [BiomeType.OVARY_CORRIDOR]: OVARIAN_LABYRINTH_PALETTE,
  [BiomeType.FALLOPIAN_EXPRESS]: BLOODSTREAM_RUSH_PALETTE,
};

export const BIOME_COLOR_TARGETS = Object.fromEntries(
  Object.entries(BIOME_CONFIG).map(([key, config]) => {
    const palette = LEGACY_BIOME_PALETTE_MAP[key as BiomeType];
    return [key, palette ? {
      primary: palette.primary,
      secondary: palette.background,
      accent: palette.accent,
      fog: palette.fog,
      light: palette.emissive,
    } : {
      primary: config.color,
      secondary: config.roadColor,
      accent: config.accentColor,
      fog: config.fogColor ?? config.color,
      light: config.light ?? config.ambientColor ?? '#ffffff',
    }];
  })
) as Record<BiomeType, BiomeColorTarget>;
