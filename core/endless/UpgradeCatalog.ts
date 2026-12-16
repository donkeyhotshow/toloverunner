export const UPGRADE_CATALOG = [
    { id: 'shieldDuration', title: 'Тривалість Щита', description: 'Збільшує час захисту.', maxLevel: 5, baseCost: 18, growth: 1.55 },
    { id: 'magnetDuration', title: 'Тривалість Магніту', description: 'Довше притягує бонуси.', maxLevel: 5, baseCost: 16, growth: 1.55 },
    { id: 'nitroDuration', title: 'Тривалість Нітро', description: 'Збільшує час прискорення до 6 секунд.', maxLevel: 2, baseCost: 28, growth: 1.8 },
    { id: 'nitroPower', title: 'Потужність Нітро', description: 'Невеликий бонус до швидкості під час ривка.', maxLevel: 5, baseCost: 30, growth: 1.7 },
    { id: 'scoreMultiplier', title: 'Множник рахунку', description: 'Підвищує очки за пройдену дистанцію.', maxLevel: 5, baseCost: 35, growth: 1.75 },
    { id: 'powerupSpawn', title: 'Частота паверапів', description: 'Трохи підвищує шанс появи бонусів.', maxLevel: 5, baseCost: 24, growth: 1.65 },
    { id: 'geneBonus', title: 'Бонус Генів', description: 'Додаткові Гени за спеціальні колекційні предмети.', maxLevel: 5, baseCost: 32, growth: 1.7 },
    { id: 'perfectWindow', title: 'Вікно «Вчасно!»', description: 'Розширює вікно ідеального збору.', maxLevel: 5, baseCost: 26, growth: 1.6 },
    { id: 'extraHeart', title: 'Додаткове серце', description: 'Збільшує кількість життів на старті.', maxLevel: 2, baseCost: 55, growth: 2.1 },
    { id: 'geneMagnet', title: 'Магніт Генів', description: 'Збільшує радіус притягання колекційних предметів.', maxLevel: 5, baseCost: 38, growth: 1.75 },
] as const;

export type UpgradeId = typeof UPGRADE_CATALOG[number]['id'];
export type UpgradeLevels = Record<UpgradeId, number>;

export const EMPTY_UPGRADE_LEVELS: UpgradeLevels = {
    shieldDuration: 0, magnetDuration: 0, nitroDuration: 0, nitroPower: 0,
    scoreMultiplier: 0, powerupSpawn: 0, geneBonus: 0, perfectWindow: 0,
    extraHeart: 0, geneMagnet: 0,
};

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
    const item = UPGRADE_CATALOG.find(entry => entry.id === id);
    if (!item || currentLevel >= item.maxLevel || currentLevel < 0) return 0;
    return Math.floor(item.baseCost * Math.pow(item.growth, currentLevel));
}

export function normalizeUpgradeLevels(value: unknown): UpgradeLevels {
    const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const normalized = { ...EMPTY_UPGRADE_LEVELS };
    for (const item of UPGRADE_CATALOG) {
        const raw = source[item.id];
        normalized[item.id] = Number.isSafeInteger(raw)
            ? Math.max(0, Math.min(item.maxLevel, raw as number))
            : 0;
    }
    return normalized;
}

const STORAGE_KEY = 'tlr_endless_upgrades_v1';
export class EndlessUpgradeStore {
    read(): UpgradeLevels {
        try {
            return normalizeUpgradeLevels(JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null'));
        } catch {
            return { ...EMPTY_UPGRADE_LEVELS };
        }
    }

    write(levels: UpgradeLevels): void {
        try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(normalizeUpgradeLevels(levels))); } catch {
            // Storage restrictions must not interrupt purchases or gameplay.
        }
    }
}
export const endlessUpgradeStore = new EndlessUpgradeStore();
