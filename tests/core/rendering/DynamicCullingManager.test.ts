import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDynamicCullingManager } from '../../../infrastructure/rendering/DynamicCullingManager';

describe('DynamicCullingManager telemetry validation', () => {
  const manager = getDynamicCullingManager();

  afterEach(() => {
    vi.restoreAllMocks();
    manager.reset();
    manager.forcePreset('MEDIUM');
  });

  it('ignores non-finite and negative FPS samples without changing quality settings', () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    manager.reset();
    manager.forcePreset('MEDIUM');
    const expected = manager.getSettings();

    for (const sample of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1]) {
      manager.update(sample);
    }

    expect(manager.getSettings()).toEqual(expected);
  });
});
