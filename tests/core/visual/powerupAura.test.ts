import { describe, expect, it } from 'vitest';
import { powerupAuraOpacity } from '../../../components/World/powerupAura';

describe('power-up aura expiry feedback', () => {
  it('preserves the authored material opacity outside the warning window', () => {
    expect(powerupAuraOpacity(0.28, 2.01, 0)).toBeCloseTo(0.28);
    expect(powerupAuraOpacity(0.85, 5, 3)).toBeCloseTo(0.85);
    expect(powerupAuraOpacity(0.9, 0, 3)).toBeCloseTo(0.9);
  });

  it('pulses each aura relative to its own base opacity and expiry timer', () => {
    const pulse = 0.35 + (Math.sin(1.25 * 18) * 0.5 + 0.5) * 0.65;
    expect(powerupAuraOpacity(0.28, 10, 1.25)).toBeCloseTo(0.28);
    expect(powerupAuraOpacity(0.85, 1, 1.25)).toBeCloseTo(0.85 * pulse);
    expect(powerupAuraOpacity(0.9, 5, 1.25)).toBeCloseTo(0.9);
  });

  it('clamps invalid opacity and handles non-finite animation time', () => {
    expect(powerupAuraOpacity(2, 1, Number.NaN)).toBeCloseTo(0.675);
    expect(powerupAuraOpacity(-1, 1, 0)).toBe(0);
    expect(powerupAuraOpacity(Number.NaN, 1, 0)).toBe(0);
  });
});

describe('shield fresnel injection', () => {
  const basicVertex = 'void main() {\n#include <begin_vertex>\n}';
  const basicFragment = 'void main() {\n#include <opaque_fragment>\n}';

  it('adds matching varyings and rim alpha to a MeshBasicMaterial program', async () => {
    const { applyShieldFresnel } = await import('../../../components/World/powerupAura');
    const shader = { vertexShader: basicVertex, fragmentShader: basicFragment };
    applyShieldFresnel(shader);
    for (const source of [shader.vertexShader, shader.fragmentShader]) {
      expect(source).toContain('varying vec3 vShieldNormal;');
      expect(source).toContain('varying vec3 vShieldView;');
    }
    expect(shader.vertexShader).toContain('vShieldNormal = normalize(normalMatrix * normal);');
    expect(shader.fragmentShader).toContain('diffuseColor.a *=');
    expect(shader.fragmentShader.indexOf('diffuseColor.a *=')).toBeLessThan(shader.fragmentShader.indexOf('#include <opaque_fragment>'));
  });

  it('keeps the authored base opacity at the centre well below the rim', async () => {
    const { SHIELD_FRESNEL_CENTER, SHIELD_FRESNEL_EDGE_BOOST } = await import('../../../components/World/powerupAura');
    expect(0.2 * SHIELD_FRESNEL_CENTER).toBeLessThan(0.12);
    expect(0.2 * (SHIELD_FRESNEL_CENTER + SHIELD_FRESNEL_EDGE_BOOST)).toBeLessThan(0.7);
  });

  it('does not use alphaToCoverage on any aura material (it dithers once the composer has MSAA)', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const source = readFileSync(resolve(__dirname, '../../../components/player/PlayerController.tsx'), 'utf8');
    expect(source).not.toContain('alphaToCoverage');
  });

  it('gives the dome its own program key so CurvedWorldEffect cannot make it share a plain MeshBasic program', async () => {
    const { shieldFresnelProgramKey } = await import('../../../components/World/powerupAura');
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    expect(shieldFresnelProgramKey()).toContain('shield-fresnel');
    const source = readFileSync(resolve(__dirname, '../../../components/player/PlayerController.tsx'), 'utf8');
    expect(source).toContain('customProgramCacheKey={shieldFresnelProgramKey}');
  });
});
