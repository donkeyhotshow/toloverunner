/**
 * Materials that install onBeforeCompile must also set customProgramCacheKey,
 * otherwise Three.js can reuse an unpatched program from the shared cache.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MeshToonMaterial } from 'three';
import { applyWorldBending } from '../../../components/World/WorldBendingShader';

const ROOT = path.resolve(__dirname, '../../..');

describe('shader program cache keys', () => {
  it('applyWorldBending(enabled) sets customProgramCacheKey', () => {
    const material = new MeshToonMaterial({ color: '#ffffff' });
    applyWorldBending(material, { enabled: true, curvature: 0.005, halftone: false });
    expect(typeof material.customProgramCacheKey).toBe('function');
    expect(String(material.customProgramCacheKey?.() ?? '')).toContain('world-bend');
  });

  it('source sites that assign onBeforeCompile also set customProgramCacheKey', () => {
    const roots = [path.join(ROOT, 'components'), path.join(ROOT, 'core')];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    roots.forEach(walk);

    const offenders: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      if (!source.includes('onBeforeCompile')) continue;
      if (/onBeforeCompile\s*=/.test(source) || /onBeforeCompile=\{/.test(source)) {
        if (!source.includes('customProgramCacheKey')) {
          offenders.push(path.relative(ROOT, file));
        }
      }
    }
    expect(offenders, `missing customProgramCacheKey in:\n${offenders.join('\n')}`).toEqual([]);
  });
});
