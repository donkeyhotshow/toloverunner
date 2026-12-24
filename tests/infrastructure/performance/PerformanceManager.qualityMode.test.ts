import { afterEach, describe, expect, it } from 'vitest';
import { getPerformanceManager, QualityLevel } from '../../../infrastructure/performance/PerformanceManager';

describe('PerformanceManager quality mode', () => {
  afterEach(() => {
    getPerformanceManager().setAutomaticQuality();
  });

  it('keeps a manually selected profile out of automatic adaptation', () => {
    const manager = getPerformanceManager();
    manager.setManualQuality(QualityLevel.ULTRA);

    expect(manager.getQualityMode()).toBe('manual');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.ULTRA);
  });

  it('can return to automatic quality adaptation', () => {
    const manager = getPerformanceManager();
    manager.setManualQuality(QualityLevel.LOW);
    manager.setAutomaticQuality();

    expect(manager.getQualityMode()).toBe('auto');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.LOW);
  });
});
