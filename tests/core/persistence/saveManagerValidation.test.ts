import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, saveManager } from '../../../core/persistence/SaveManager';

describe('SaveManager import validation', () => {
    beforeEach(() => {
        saveManager.clear();
    });

    afterEach(() => {
        saveManager.clear();
    });

    it('rejects malformed statistics without replacing the current session', () => {
        const baseline = saveManager.getData();
        const malformed = {
            ...baseline,
            stats: { ...baseline.stats, wins: 'many' }
        };

        expect(saveManager.import(JSON.stringify(malformed))).toBe(false);
        expect(saveManager.getData().stats.wins).toBe(0);
    });

    it('rejects out-of-range upgrades and preferences', () => {
        const baseline = saveManager.getData();

        expect(saveManager.import(JSON.stringify({
            ...baseline,
            upgrades: { ...baseline.upgrades, magnetLevel: 99 }
        }))).toBe(false);

        expect(saveManager.import(JSON.stringify({
            ...baseline,
            preferences: { ...baseline.preferences, musicVolume: 1.5 }
        }))).toBe(false);
    });

    it('rejects duplicate cosmetic ownership and invalid equipped skins', () => {
        const baseline = saveManager.getData();
        const duplicateSkins = {
            ...baseline,
            preferences: {
                ...baseline.preferences,
                ownedSkins: ['default', 'default'],
                currentSkin: 'default'
            }
        };

        expect(saveManager.import(JSON.stringify(duplicateSkins))).toBe(false);
    });

    it('rejects unsupported future save versions instead of downgrading them', () => {
        const baseline = saveManager.getData();

        expect(saveManager.import(JSON.stringify({
            ...baseline,
            version: CURRENT_SAVE_VERSION + 1
        }))).toBe(false);
    });

    it('continues to accept valid version 4 saves through migration', () => {
        const baseline = saveManager.getData();
        const versionFour = {
            ...baseline,
            version: 4,
            preferences: {
                ...baseline.preferences,
                ownedSkins: undefined,
                currentSkin: undefined
            }
        };

        expect(saveManager.import(JSON.stringify(versionFour))).toBe(true);
        expect(saveManager.getData()).toMatchObject({
            version: CURRENT_SAVE_VERSION,
            preferences: {
                ownedSkins: ['default'],
                currentSkin: 'default'
            }
        });
    });
});
