import { describe, expect, it } from 'vitest';
import { DynamicAudioCache } from '../../../core/audio/DynamicAudioCache';

const audioBuffer = (length: number): AudioBuffer => ({
  length,
  numberOfChannels: 1,
  sampleRate: 44100,
} as AudioBuffer);

describe('DynamicAudioCache lifecycle', () => {
  it('does not repopulate the cache from a load invalidated by clear()', async () => {
    const cache = new DynamicAudioCache();
    let resolveOld!: (buffer: AudioBuffer) => void;
    const oldBuffer = audioBuffer(128);
    const oldLoad = cache.load('effect', () => new Promise(resolve => {
      resolveOld = resolve;
    }));

    await Promise.resolve();
    cache.clear();
    const freshBuffer = audioBuffer(256);
    await cache.load('effect', async () => freshBuffer);

    resolveOld(oldBuffer);
    await oldLoad;

    expect(cache.get('effect')).toBe(freshBuffer);
    expect(cache.getStats().itemCount).toBe(1);
  });

  it('does not retain an asset larger than the configured cache budget', async () => {
    const cache = new DynamicAudioCache({ maxCacheSizeMB: 0.0001 });
    const oversized = audioBuffer(1024);

    await cache.load('large-effect', async () => oversized);

    expect(cache.get('large-effect')).toBeNull();
    expect(cache.getStats().itemCount).toBe(0);
  });

  it('rejects invalid cache size limits', () => {
    const cache = new DynamicAudioCache();
    expect(() => cache.setMaxSize(Number.NaN)).toThrow(RangeError);
    expect(() => cache.setMaxSize(0)).toThrow(RangeError);
    expect(() => cache.setMaxSize(-1)).toThrow(RangeError);
  });

  it('keeps a newer in-flight load registered when an older load settles', async () => {
    const cache = new DynamicAudioCache();
    let resolveOld!: (buffer: AudioBuffer) => void;
    let resolveFresh!: (buffer: AudioBuffer) => void;
    const oldLoad = cache.load('effect', () => new Promise(resolve => {
      resolveOld = resolve;
    }));

    await Promise.resolve();
    cache.clear();
    const freshLoad = cache.load('effect', () => new Promise(resolve => {
      resolveFresh = resolve;
    }));
    await Promise.resolve();

    resolveOld(audioBuffer(64));
    await oldLoad;

    expect(cache.getLoadingPromise('effect')).not.toBeNull();

    const freshBuffer = audioBuffer(192);
    resolveFresh(freshBuffer);
    await freshLoad;

    expect(cache.get('effect')).toBe(freshBuffer);
    expect(cache.getLoadingPromise('effect')).toBeNull();
  });
  it('keeps the cache within budget when multiple assets finish loading concurrently', async () => {
    const cache = new DynamicAudioCache({ maxCacheSizeMB: 32 });
    const first = audioBuffer(5 * 1024 * 1024); // 20 MiB
    const second = audioBuffer(5 * 1024 * 1024); // 20 MiB

    const [firstResult, secondResult] = await Promise.all([
      cache.load('first', async () => first),
      cache.load('second', async () => second),
    ]);

    expect(firstResult).toBe(first);
    expect(secondResult).toBe(second);
    expect(cache.getStats().currentSizeMB).toBeLessThanOrEqual(32);
    expect(cache.getStats().itemCount).toBe(1);
  });
});
