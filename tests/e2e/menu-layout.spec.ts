import { expect, test } from '@playwright/test';
import { openRunner } from './support';

for (const width of [320, 390]) {
    test(`menu secondary actions leave no empty grid cell at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openRunner(page);
        const play = (await page.getByTestId('start-button').boundingBox())!;
        const zen = (await page.getByRole('button', { name: /Без інтерфейсу|З інтерфейсом/ }).boundingBox())!;
        const shop = (await page.getByTestId('shop-button').boundingBox())!;
        const endless = (await page.getByTestId('endless-button').boundingBox())!;
        // The odd third action spans the full row, matching the primary button.
        expect(Math.abs(zen.width - play.width)).toBeLessThan(2);
        expect(Math.abs(zen.x - play.x)).toBeLessThan(2);
        expect(zen.y).toBeGreaterThan(Math.max(shop.y + shop.height, endless.y + endless.height) - 1);
        expect(zen.height).toBeGreaterThanOrEqual(40);
    });
}
