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

describe('PerformanceManager quality persistence', () => {
  const KEY = 'toloverunner_v2_quality';

  it('restores a manual quality profile from localStorage', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ mode: 'manual', quality: QualityLevel.LOW }));
    const manager = new PerformanceManager(QualityLevel.HIGH);
    expect(manager.getQualityMode()).toBe('manual');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.LOW);
  });

  it('writes the preference when locking a manual profile', () => {
    window.localStorage.removeItem(KEY);
    const manager = new PerformanceManager(QualityLevel.MEDIUM);
    manager.setManualQuality(QualityLevel.ULTRA);
    const stored = JSON.parse(window.localStorage.getItem(KEY)!);
    expect(stored).toEqual({ mode: 'manual', quality: QualityLevel.ULTRA });
  });

  it('writes auto mode when adaptation is re-enabled', () => {
    const manager = new PerformanceManager(QualityLevel.MEDIUM);
    manager.setManualQuality(QualityLevel.HIGH);
    manager.setAutomaticQuality();
    const stored = JSON.parse(window.localStorage.getItem(KEY)!);
    expect(stored.mode).toBe('auto');
    expect(stored.quality).toBe(QualityLevel.HIGH);
  });
});
