import { describe, expect, it } from 'vitest';
import { EMPTY_UPGRADE_LEVELS, UPGRADE_CATALOG, getUpgradeCost, normalizeUpgradeLevels } from '../../../core/endless/UpgradeCatalog';

describe('endless upgrade catalog', () => {
    it('contains at least ten bounded, multi-level upgrades', () => {
        expect(UPGRADE_CATALOG.length).toBeGreaterThanOrEqual(10);
        expect(UPGRADE_CATALOG.every(item => item.maxLevel >= 2)).toBe(true);
    });

    it('increases prices with each level and blocks maxed upgrades', () => {
        for (const item of UPGRADE_CATALOG) {
            expect(getUpgradeCost(item.id, 1)).toBeGreaterThan(getUpgradeCost(item.id, 0));
            expect(getUpgradeCost(item.id, item.maxLevel)).toBe(0);
        }
    });

    it('clamps corrupt save values to supported level ranges', () => {
        const normalized = normalizeUpgradeLevels({ shieldDuration: 999, magnetDuration: -2, nitroPower: '5' });
        expect(normalized.shieldDuration).toBe(5);
        expect(normalized.magnetDuration).toBe(0);
        expect(normalized.nitroPower).toBe(0);
        expect(normalized.geneMagnet).toBe(EMPTY_UPGRADE_LEVELS.geneMagnet);
    });
});
