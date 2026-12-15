import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('gameplay runtime: sample frame pacing and verify simulation remains responsive', async ({ page }, info) => {
  await openRunner(page);
  await startRun(page);
  const before = await state(page);
  const metrics = await page.evaluate(() => new Promise<{ fps: number; jsBytes: number }>(resolve => {
    const start = performance.now();
    let frames = 0;
    function tick(now: number) {
      frames++;
      if (now - start < 4000) requestAnimationFrame(tick);
      else {
        const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        resolve({ fps: frames * 1000 / (now - start), jsBytes: entries.filter(x => x.name.includes('.js')).reduce((a, x) => a + (x.transferSize || x.encodedBodySize), 0) });
      }
    }
    requestAnimationFrame(tick);
  }));
  await info.attach('runtime-metrics', { body: JSON.stringify(metrics), contentType: 'application/json' });
  expect(metrics.fps).toBeGreaterThan(0);
  expect((await state(page)).clock).toBeGreaterThan(before.clock);
});
