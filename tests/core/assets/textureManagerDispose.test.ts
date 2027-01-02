import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { TextureManager, TextureType } from '../../../core/assets/TextureLoader';

type LoadCb = (t: THREE.Texture) => void;

describe('TextureManager.dispose with in-flight loads', () => {
    let manager: TextureManager;
    let callbacks: LoadCb[];
    const type = Object.values(TextureType)[0] as TextureType;

    beforeEach(() => {
        manager = TextureManager.getInstance();
        manager.dispose();
        callbacks = [];
        (manager as unknown as { loader: { load: unknown } }).loader.load = vi.fn((_path: string, ok: LoadCb) => { callbacks.push(ok); });
    });

    it('does not repopulate the cache when a load finishes after dispose()', async () => {
        const pending = manager.loadTexture(type);
        manager.dispose();
        const late = new THREE.Texture();
        callbacks[0]!(late);
        await expect(pending).resolves.toBe(late);
        expect(manager.getStats().loaded).toBe(0);
    });

    it('a stale callback does not drop the newer in-flight promise for the same type', async () => {
        const stale = manager.loadTexture(type);
        manager.dispose();
        const fresh = manager.loadTexture(type);
        expect(manager.getStats().loading).toBe(1);
        callbacks[0]!(new THREE.Texture());
        await stale;
        expect(manager.getStats().loading).toBe(1);
        const t = new THREE.Texture();
        callbacks[1]!(t);
        await expect(fresh).resolves.toBe(t);
        expect(manager.getStats()).toMatchObject({ loaded: 1, loading: 0 });
    });
});
