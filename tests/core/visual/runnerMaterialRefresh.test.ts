import { describe, expect, it } from 'vitest';
import { shouldRefreshRunnerMaterials } from '../../../core/performance/runnerMaterialRefresh';

describe('shouldRefreshRunnerMaterials', () => {
  it('keeps searching until the asynchronously mounted runner meshes are ready', () => {
    expect(shouldRefreshRunnerMaterials('0', '0', false)).toBe(true);
  });

  it('skips unchanged material states after the runner meshes are cached', () => {
    expect(shouldRefreshRunnerMaterials('0', '0', true)).toBe(false);
  });

  it('refreshes only when invincibility material state changes', () => {
    expect(shouldRefreshRunnerMaterials('0', '1:0', true)).toBe(true);
    expect(shouldRefreshRunnerMaterials('1:0', '1:1', true)).toBe(true);
  });
});
