/**
 * Copy texture assets into public/ (used by local tooling).
 * Particle critical path uses WebP; other FX remain PNG placeholders.
 */
const path = require('path');
const fs = require('fs');

const assets = {
  fonts: path.join(__dirname, '../public/assets/fonts'),
  fx: path.join(__dirname, '../public/assets/fx'),
  enemies: path.join(__dirname, '../public/assets/enemies'),
};

const copies = [
  { source: 'font_comic.png', target: 'font_comic.png' },
  { source: 'font_bold.png', target: 'font_bold.png' },
  { source: 'font_digital.png', target: 'font_digital.png' },
  { source: 'font_title.png', target: 'font_title.png' },
  { source: 'font_score.png', target: 'font_score.png' },
  { source: 'fx_particle.webp', target: 'fx_particle.webp' },
  { source: 'fx_glow.png', target: 'fx_glow.png' },
  { source: 'fx_sparkle.png', target: 'fx_sparkle.png' },
  { source: 'fx_explosion.png', target: 'fx_explosion.png' },
  { source: 'fx_lightning.png', target: 'fx_lightning.png' },
  { source: 'fx_shield.png', target: 'fx_shield.png' },
  { source: 'fx_speed.png', target: 'fx_speed.png' },
];

console.log('copy-textures: reference list only', copies.length, 'entries');
