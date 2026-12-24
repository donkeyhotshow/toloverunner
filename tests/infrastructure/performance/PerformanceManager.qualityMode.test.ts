import { describe, expect, it } from 'vitest';
import { PerformanceManager, QualityLevel } from '../../../infrastructure/performance/PerformanceManager';

describe('PerformanceManager quality mode', () => {
  it('keeps a manually selected profile out of automatic adaptation', () => {
    const manager = new PerformanceManager(QualityLevel.MEDIUM);
    manager.setManualQuality(QualityLevel.ULTRA);

    expect(manager.getQualityMode()).toBe('manual');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.ULTRA);
  });

  it('can return to automatic quality adaptation', () => {
    const manager = new PerformanceManager(QualityLevel.MEDIUM);
    manager.setManualQuality(QualityLevel.LOW);
    manager.setAutomaticQuality();

    expect(manager.getQualityMode()).toBe('auto');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.LOW);
  });
});
