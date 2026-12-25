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

export interface BiomeColorTarget {
  primary: string;
  secondary: string;
  accent: string;
  fog: string;
  light: string;
}

const LEGACY_PALETTE_BY_BIOME: Partial<Record<BiomeType, BiomePalette>> = {
  [BiomeType.FALLOPIAN_TUBE]: FALLOPIAN_TUBE_PALETTE,
  [BiomeType.VEIN_TUNNEL]: UTERINE_CHAMBER_PALETTE,
  [BiomeType.OVARY_CORRIDOR]: OVARIAN_LABYRINTH_PALETTE,
  [BiomeType.FALLOPIAN_EXPRESS]: BLOODSTREAM_RUSH_PALETTE,
} as const;

export const BIOME_COLOR_TARGETS = Object.fromEntries(
  Object.entries(BIOME_CONFIG).map(([key, config]) => {
    const palette = LEGACY_PALETTE_BY_BIOME[key as BiomeType];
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
