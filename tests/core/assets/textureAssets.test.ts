import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEXTURE_PATHS } from '../../../core/assets/TextureLoader';
import { CRITICAL_TEXTURES } from '../../../components/System/TexturePreloader';

const root = resolve(__dirname, '../../..');

describe('texture assets', () => {
  it('every registered texture path exists in public/ (no latent 404s)', () => {
    const missing = Object.entries(TEXTURE_PATHS)
      .filter(([, path]) => !existsSync(resolve(root, 'public', path.replace(/^\//, ''))))
      .map(([type, path]) => `${type} → ${path}`);
    expect(missing).toEqual([]);
  });

  it('only preloads textures that have a live consumer', () => {
    // ParticleSystem is the only runtime sampler of the PNG atlas; enemies are procedural.
    expect(CRITICAL_TEXTURES).toEqual(['fx_particle']);
    const particles = readFileSync(resolve(root, 'components/World/ParticleSystem.tsx'), 'utf8');
    expect(particles).toContain('TextureType.FX_PARTICLE');
  });

  it('does not precache unreferenced public/textures in the PWA manifest', () => {
    const vite = readFileSync(resolve(root, 'vite.config.ts'), 'utf8');
    expect(vite).not.toMatch(/globPatterns:[^\]]*textures\//);
  });
});
