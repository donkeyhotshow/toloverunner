import type { BrowserContext, Page } from '@playwright/test';

export async function setupTouches(page: Page, context: BrowserContext) {
    const cdp = await context.newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
        cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: x !== undefined && y !== undefined ? [{ x, y, id: 0 }] : [],
        });
    const begin = (x: number, y: number) => send('touchStart', x, y);
    const move = (x: number, y: number) => send('touchMove', x, y);
    const end = () => send('touchEnd');

    async function swipe(x1: number, y1: number, x2: number, y2: number) {
        await begin(x1, y1);
        await move(x2, y2);
        await end();
    }
    return { begin, move, end, swipe };
}
