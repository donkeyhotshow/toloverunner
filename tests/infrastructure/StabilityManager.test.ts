import { afterEach, describe, expect, it, vi } from 'vitest';
import { StabilityManager } from '../../infrastructure/stability/StabilityManager';

describe('StabilityManager renderer-ready cleanup', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('removes renderer-ready listener on stop and ignores later events', () => {
        const canvas = document.createElement('canvas');
        document.body.appendChild(canvas);

        const addWindowListener = vi.spyOn(window, 'addEventListener');
        const removeWindowListener = vi.spyOn(window, 'removeEventListener');
        const addCanvasListener = vi.spyOn(canvas, 'addEventListener');

        const manager = new StabilityManager();
        expect(addWindowListener).toHaveBeenCalledWith(
            'tolove:renderer-ready',
            expect.any(Function)
        );

        manager.stop();
        expect(removeWindowListener).toHaveBeenCalledWith(
            'tolove:renderer-ready',
            expect.any(Function)
        );

        addCanvasListener.mockClear();
        window.dispatchEvent(new Event('tolove:renderer-ready'));
        expect(addCanvasListener).not.toHaveBeenCalled();

        // stop() is safe to call more than once.
        expect(() => manager.stop()).not.toThrow();
    });
});
