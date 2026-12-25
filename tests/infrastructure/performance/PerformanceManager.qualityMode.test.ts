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
  const key = 'toloverunner_v2_quality';

  it('restores a saved manual profile on construction', () => {
    window.localStorage.setItem(key, JSON.stringify({ mode: 'manual', quality: QualityLevel.LOW }));

    const manager = new PerformanceManager(QualityLevel.HIGH);

    expect(manager.getQualityMode()).toBe('manual');
    expect(manager.getCurrentQuality()).toBe(QualityLevel.LOW);
  });

  it('persists a manually selected profile', () => {
    window.localStorage.removeItem(key);
    const manager = new PerformanceManager(QualityLevel.MEDIUM);

    manager.setManualQuality(QualityLevel.ULTRA);

    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual({
      mode: 'manual',
      quality: QualityLevel.ULTRA,
    });
  });

  it('persists the current profile when automatic mode is re-enabled', () => {
    window.localStorage.removeItem(key);
    const manager = new PerformanceManager(QualityLevel.MEDIUM);
    manager.setManualQuality(QualityLevel.HIGH);

    manager.setAutomaticQuality();

    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual({
      mode: 'auto',
      quality: QualityLevel.HIGH,
    });
  });

  it('persists automatic quality changes', () => {
    window.localStorage.removeItem(key);
    const manager = new PerformanceManager(QualityLevel.MEDIUM);

    manager.setQuality(QualityLevel.ULTRA);

    expect(JSON.parse(window.localStorage.getItem(key)!)).toEqual({
      mode: 'auto',
      quality: QualityLevel.ULTRA,
    });
  });
});
