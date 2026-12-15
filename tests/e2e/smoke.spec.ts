import { test, expect } from '@playwright/test';
import { openRunner, startRun, gameCanvas, state } from './support';

test('WebGL run advances without uncaught runtime or shader errors', async ({page}) => {
  const logs: string[] = [];
  page.on('pageerror', err => logs.push(err.message));
  page.on('console', m => { if (m.type() === 'error' && /shader|webgl|invalid hook/i.test(m.text())) logs.push(m.text()); });
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance, { timeout: 30000 }).toBeGreaterThan(8);
  await expect(gameCanvas(page)).toBeVisible();
  expect(logs).toEqual([]);
});
