import { expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
});

test('capture 390x844 visual remediation comparison frame', async ({ page }, info) => {
    await openRunner(page);
    await startRun(page);
    await expect(page.locator('canvas').first()).toBeVisible();
    await page.waitForTimeout(400);
    const prefix = process.env.E2E_SNAPSHOT_PREFIX === 'before' ? 'before' : 'after';
    await page.screenshot({
        path: info.outputPath(`visual-remediation-${prefix}-390x844.png`),
        fullPage: false,
    });
});
