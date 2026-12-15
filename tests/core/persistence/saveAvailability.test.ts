import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveManager } from '../../../core/persistence/SaveManager';

describe('SaveManager with unavailable browser storage', () => {
    beforeEach(() => { saveManager.clear(); });
    afterEach(() => { vi.restoreAllMocks(); saveManager.clear(); });

    it('keeps consecutive forced saves in memory when storage is full', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('No space', 'QuotaExceededError');
        });
        saveManager.save({ genesCollected: 24 }, true);
        saveManager.save({ gems: 3 }, true);
        expect(saveManager.getData()).toMatchObject({ genesCollected: 24, gems: 3 });
    });

    it('merges a debounced partial change with a later forced save', () => {
        saveManager.updateStats({ wins: 4 });
        saveManager.updateStats({ losses: 2 });
        saveManager.updatePreferences({ showPopups: false });
        expect(saveManager.getData()).toMatchObject({ stats: { wins: 4, losses: 2 }, preferences: { showPopups: false } });
    });

    it('opens and clears safely when all storage methods are blocked', () => {
        const forbidden = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(forbidden);
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(forbidden);
        expect(saveManager.load().genesCollected).toBe(0);
        expect(saveManager.hasSaveData()).toBe(false);
        expect(() => saveManager.clear()).not.toThrow();
    });
});
