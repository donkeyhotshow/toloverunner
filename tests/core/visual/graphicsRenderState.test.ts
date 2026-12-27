import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8').replace(/\/\/.*$/gm, '');

describe('graphics render state regressions', () => {
  it('keeps the opaque parallax tunnel in the depth buffer (fragment alpha is always 1.0)', () => {
    const src = read('components/World/ParallaxTunnel.tsx');
    expect(src).toMatch(/depthWrite:\s*true/);
    expect(src).not.toMatch(/depthWrite:\s*false/);
  });

  it('does not call toNonIndexed() on already non-indexed enemy geometry', () => {
    const src = read('components/World/BiologicEnemiesRenderer.tsx');
    expect(src).toContain('if (!source.index) return source;');
  });
});
