/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Система загрузки и управления текстурами
 */

import * as THREE from 'three';
import { TextureLoader as ThreeTextureLoader } from 'three';

/**
 * Типы текстур в игре
 */
export enum TextureType {
  // Шрифты и UI
  FONT_COMIC = 'font_comic',
  FONT_BOLD = 'font_bold',
  FONT_DIGITAL = 'font_digital',

  // Эффекты
  FX_PARTICLE = 'fx_particle',
  FX_GLOW = 'fx_glow',
  FX_SPARKLE = 'fx_sparkle',
  FX_EXPLOSION = 'fx_explosion',
  FX_LIGHTNING = 'fx_lightning',
  FX_SHIELD = 'fx_shield',
  FX_SPEED = 'fx_speed',

  // Враги
  ENEMY_VIRUS_PURPLE = 'enemy_virus_purple',
  ENEMY_VIRUS_GREEN = 'enemy_virus_green',
  ENEMY_VIRUS_YELLOW = 'enemy_virus_yellow',
  ENEMY_VIRUS_RED = 'enemy_virus_red',
  ENEMY_BACTERIA = 'enemy_bacteria',
}

/**
 * Маппинг типов текстур на пути к файлам
 */
export const TEXTURE_PATHS: Record<TextureType, string> = {
  // Шрифты
  [TextureType.FONT_COMIC]: '/assets/fonts/font_comic.png',
  [TextureType.FONT_BOLD]: '/assets/fonts/font_bold.png',
  [TextureType.FONT_DIGITAL]: '/assets/fonts/font_digital.png',

  // Эффекты — particle is the only critical startup texture (see TexturePreloader)
  [TextureType.FX_PARTICLE]: '/assets/fx/fx_particle.webp',
  [TextureType.FX_GLOW]: '/assets/fx/fx_glow.png',
  [TextureType.FX_SPARKLE]: '/assets/fx/fx_sparkle.png',
  [TextureType.FX_EXPLOSION]: '/assets/fx/fx_explosion.png',
  [TextureType.FX_LIGHTNING]: '/assets/fx/fx_lightning.png',
  [TextureType.FX_SHIELD]: '/assets/fx/fx_shield.png',
  [TextureType.FX_SPEED]: '/assets/fx/fx_speed.png',

  // Враги
  [TextureType.ENEMY_VIRUS_PURPLE]: '/assets/enemies/virus_purple.png',
  [TextureType.ENEMY_VIRUS_GREEN]: '/assets/enemies/virus_green.png',
  [TextureType.ENEMY_VIRUS_YELLOW]: '/assets/enemies/virus_yellow.png',
  [TextureType.ENEMY_VIRUS_RED]: '/assets/enemies/virus_red.png',
  [TextureType.ENEMY_BACTERIA]: '/assets/enemies/bacteria_1.png',
};
