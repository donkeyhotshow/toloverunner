/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Save Manager - Система сохранений с версионированием и миграцией
 * Решает проблемы:
 * - Отсутствиеионирования сохранений
 * - Отсутствие миграции при обновлении структуры
 * - Отсутствие валидации данных
 */

import { CharacterType } from '../../types';
import { STORAGE_KEY, PLAYER_COLORS } from '../../constants';
import { logger } from '../../utils/logger';

// Текущая версия схемы сохранений
export const CURRENT_SAVE_VERSION = 5;

// Типы данных для сохранения
export interface PlayerStats {
    wins: number;
    losses: number;
    gamesPlayed: number;
    bestScore: number;
    /** Missing on existing v3 saves. */
    bestRunDistance?: number;
    totalScore: number;
    totalPlayTime: number;
    totalCoinsCollected: number;
    totalEnemiesAvoided: number;
    longestCombo: number;
    perfectTimings: number;
    classicBestScore?: number;
    classicBestRunDistance?: number;
    endlessBestScore?: number;
    endlessBestRunDistance?: number;
    classicBestCombo?: number;
    endlessBestCombo?: number;
}

export interface PlayerUpgrades {
    hasDoubleJump: boolean;
    hasImmortality: boolean;
    magnetLevel: number;
    luckLevel: number;
    maxLives: number;
}

export interface PlayerPreferences {
    playerColor: string;
    characterType: CharacterType;
    musicVolume: number;
    sfxVolume: number;
    hapticEnabled: boolean;
    language: string;
    showPopups: boolean;
    ownedSkins: string[];
    currentSkin: string;
}

export interface SaveData {
    version: number;
    timestamp: number;
    checksum: string;
    stats: PlayerStats;
    upgrades: PlayerUpgrades;
    preferences: PlayerPreferences;
    genesCollected: number;
    gems?: number;
    seed: string;
    achievements: string[];
}

// Значения по умолчанию
const DEFAULT_STATS: PlayerStats = {
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    bestScore: 0,
    bestRunDistance: 0,
    totalScore: 0,
    totalPlayTime: 0,
    totalCoinsCollected: 0,
    totalEnemiesAvoided: 0,
    longestCombo: 0,
    perfectTimings: 0,
    classicBestScore: 0,
    classicBestRunDistance: 0,
    endlessBestScore: 0,
    endlessBestRunDistance: 0,
    classicBestCombo: 0,
    endlessBestCombo: 0
};

const DEFAULT_UPGRADES: PlayerUpgrades = {
    hasDoubleJump: false,
    hasImmortality: false,
    magnetLevel: 0,
    luckLevel: 0,
    maxLives: 3
};

const DEFAULT_PREFERENCES: PlayerPreferences = {
    playerColor: PLAYER_COLORS[0] ?? '#ffffff',
    characterType: CharacterType.X,
    musicVolume: 0.5,
    sfxVolume: 0.8,
    hapticEnabled: true,
    language: 'en',
    showPopups: true,
    ownedSkins: ['default'],
    currentSkin: 'default'
};

// Миграции между версиями (вход — произвольные старые данные, выход — объект для следующей миграции или ensureDefaults)
type MigrationFn = (data: unknown) => Record<string, unknown>;

const MIGRATIONS: Record<number, MigrationFn> = {
    // Миграция с версии 1 на 2
    1: (data: unknown) => {
        const d = data as Record<string, unknown>;
        return {
            ...d,
            version: 2,
            stats: {
                ...(d.stats as Record<string, unknown>),
                totalCoinsCollected: (d.stats as Record<string, unknown>)?.totalCoinsCollected ?? 0,
                totalEnemiesAvoided: (d.stats as Record<string, unknown>)?.totalEnemiesAvoided ?? 0
            }
        } as Record<string, unknown>;
    },
    // Миграция с версии 2 на 3
    2: (data: unknown) => {
        const d = data as Record<string, unknown> & { stats?: Record<string, unknown>; preferences?: Record<string, unknown>; version?: number; playerColor?: string; characterType?: string; hasDoubleJump?: boolean; hasImmortality?: boolean; magnetLevel?: number; luckLevel?: number; maxLives?: number; achievements?: string[] };
        return {
            ...d,
            version: 3,
            stats: {
                ...d.stats,
                longestCombo: (d.stats?.longestCombo as number | undefined) ?? (d.maxCombo as number | undefined) ?? 0,
                perfectTimings: (d.stats?.perfectTimings as number | undefined) ?? 0
            },
            preferences: {
                playerColor: (d.playerColor as string | undefined) ?? DEFAULT_PREFERENCES.playerColor,
                characterType: (d.characterType as CharacterType | undefined) ?? DEFAULT_PREFERENCES.characterType,
                musicVolume: (d.preferences?.musicVolume as number | undefined) ?? 0.5,
                sfxVolume: (d.preferences?.sfxVolume as number | undefined) ?? 0.8,
                hapticEnabled: (d.preferences?.hapticEnabled as boolean | undefined) ?? true,
                language: (d.preferences?.language as string | undefined) ?? 'en'
            },
            upgrades: {
                hasDoubleJump: (d.hasDoubleJump as boolean | undefined) ?? false,
                hasImmortality: (d.hasImmortality as boolean | undefined) ?? false,
                magnetLevel: (d.magnetLevel as number | undefined) ?? 0,
                luckLevel: (d.luckLevel as number | undefined) ?? 0,
                maxLives: (d.maxLives as number | undefined) ?? 3
            },
            achievements: (d.achievements as string[] | undefined) ?? [],
            timestamp: Date.now(),
            checksum: ''
        } as Record<string, unknown>;
    },
    // Миграция с версии 3 на 4: старый рекорд считается Classic.
    3: (data: unknown) => {
        const d = data as Record<string, unknown> & { stats?: Record<string, unknown> };
        const stats = d.stats ?? {};
        return {
            ...d,
            version: 4,
            stats: {
                ...stats,
                classicBestScore: stats.classicBestScore ?? stats.bestScore ?? 0,
                classicBestRunDistance: stats.classicBestRunDistance ?? stats.bestRunDistance ?? 0,
                endlessBestScore: stats.endlessBestScore ?? 0,
                endlessBestRunDistance: stats.endlessBestRunDistance ?? 0,
                classicBestCombo: stats.classicBestCombo ?? 0,
                endlessBestCombo: stats.endlessBestCombo ?? 0,
            }
        } as Record<string, unknown>;
    },
    // Migration v4 -> v5 adds persistent cosmetic ownership and equipment.
    4: (data: unknown) => {
        const d = data as Record<string, unknown> & { preferences?: Record<string, unknown> };
        const preferences = d.preferences ?? {};
        const owned = Array.isArray(preferences.ownedSkins)
            ? preferences.ownedSkins.filter((skin): skin is string => typeof skin === 'string')
            : ['default'];
        const current = typeof preferences.currentSkin === 'string' && owned.includes(preferences.currentSkin)
            ? preferences.currentSkin
            : 'default';
        return {
            ...d,
            version: 5,
            preferences: { ...preferences, ownedSkins: owned.includes('default') ? owned : ['default', ...owned], currentSkin: current }
        } as Record<string, unknown>;
    }
};

class SaveManager {
    private static instance: SaveManager;
    private saveTimer: ReturnType<typeof setTimeout> | null = null;
    private pendingSave: SaveData | null = null;
    private isLoaded = false;
    private currentData: SaveData | null = null;
    /** Prevent an older app build from overwriting a save created by a newer schema. */
    private persistenceBlocked = false;

    private constructor() {}

    public static getInstance(): SaveManager {
        if (!SaveManager.instance) {
            SaveManager.instance = new SaveManager();
        }
        return SaveManager.instance;
    }

    /**
     * Генерация контрольной суммы для валидации данных
     */
    private generateChecksum(data: Omit<SaveData, 'checksum'>): string {
        const str = JSON.stringify({
            version: data.version,
            stats: data.stats,
            upgrades: data.upgrades,
            preferences: data.preferences,
            genesCollected: data.genesCollected,
            ...(data.gems === undefined ? {} : { gems: data.gems })
        });

        // Простой хеш для валидации
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36);
    }

    private isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    private isNonNegativeNumber(value: unknown): value is number {
        return typeof value === 'number' && Number.isFinite(value) && value >= 0;
    }

    private isNonNegativeInteger(value: unknown): value is number {
        return this.isNonNegativeNumber(value) && Number.isSafeInteger(value);
    }

    /**
     * Validate the complete persisted shape after defaults and migrations.
     * Unknown properties remain forward-compatible, but known fields must be safe.
     */
    private validateSaveData(data: unknown): data is SaveData {
        if (!this.isRecord(data)) return false;
        const o = data;
        if (o.version !== CURRENT_SAVE_VERSION) return false;
        if (!this.isNonNegativeNumber(o.timestamp)) return false;
        if (typeof o.checksum !== 'string' || o.checksum.length > 64) return false;
        if (!this.isRecord(o.stats) || !this.isRecord(o.upgrades) || !this.isRecord(o.preferences)) return false;

        const stats = o.stats;
        const requiredStats = [
            'wins', 'losses', 'gamesPlayed', 'bestScore', 'totalScore', 'totalPlayTime',
            'totalCoinsCollected', 'totalEnemiesAvoided', 'longestCombo', 'perfectTimings'
        ];
        if (!requiredStats.every(key => this.isNonNegativeNumber(stats[key]))) return false;
        const optionalStats = [
            'bestRunDistance', 'classicBestScore', 'classicBestRunDistance',
            'endlessBestScore', 'endlessBestRunDistance', 'classicBestCombo', 'endlessBestCombo'
        ];
        if (!optionalStats.every(key => stats[key] === undefined || this.isNonNegativeNumber(stats[key]))) return false;
        if (!['wins', 'losses', 'gamesPlayed', 'totalCoinsCollected', 'totalEnemiesAvoided', 'longestCombo', 'perfectTimings']
            .every(key => Number.isSafeInteger(stats[key]))) return false;

        const upgrades = o.upgrades;
        if (typeof upgrades.hasDoubleJump !== 'boolean' || typeof upgrades.hasImmortality !== 'boolean') return false;
        if (!this.isNonNegativeInteger(upgrades.magnetLevel) || upgrades.magnetLevel > 5) return false;
        if (!this.isNonNegativeInteger(upgrades.luckLevel) || upgrades.luckLevel > 3) return false;
        if (!this.isNonNegativeInteger(upgrades.maxLives) || upgrades.maxLives < 1 || upgrades.maxLives > 5) return false;

        const preferences = o.preferences;
        if (typeof preferences.playerColor !== 'string' || preferences.playerColor.length === 0 || preferences.playerColor.length > 32) return false;
        if (!Object.values(CharacterType).includes(preferences.characterType as CharacterType)) return false;
        if (!this.isNonNegativeNumber(preferences.musicVolume) || preferences.musicVolume > 1) return false;
        if (!this.isNonNegativeNumber(preferences.sfxVolume) || preferences.sfxVolume > 1) return false;
        if (typeof preferences.hapticEnabled !== 'boolean' || typeof preferences.showPopups !== 'boolean') return false;
        if (typeof preferences.language !== 'string' || preferences.language.length < 2 || preferences.language.length > 16) return false;
        if (!Array.isArray(preferences.ownedSkins) || preferences.ownedSkins.length > 100) return false;
        if (!preferences.ownedSkins.every((skin): skin is string => typeof skin === 'string' && skin.length > 0 && skin.length <= 64)) return false;
        if (new Set(preferences.ownedSkins).size !== preferences.ownedSkins.length) return false;
        if (typeof preferences.currentSkin !== 'string' || !preferences.ownedSkins.includes(preferences.currentSkin)) return false;

        if (!this.isNonNegativeInteger(o.genesCollected)) return false;
        if (o.gems !== undefined && !this.isNonNegativeInteger(o.gems)) return false;
        if (typeof o.seed !== 'string' || o.seed.length === 0 || o.seed.length > 128) return false;
        if (!Array.isArray(o.achievements) || o.achievements.length > 1000) return false;
        if (!o.achievements.every((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128)) return false;
        if (new Set(o.achievements).size !== o.achievements.length) return false;

        return true;
    }

    /**
     * Применение миграций для обновления данных до текущей версии
     */
    private migrateData(data: unknown): SaveData {
        if (!this.isRecord(data)) throw new Error('Save data must be a JSON object');
        const d = data;
        let currentData: Record<string, unknown> = { ...d };
        const rawVersion = d.version ?? d.schemaVersion ?? 1;
        if (!this.isNonNegativeInteger(rawVersion) || rawVersion < 1 || rawVersion > CURRENT_SAVE_VERSION) {
            throw new Error(`Unsupported save schema version: ${String(rawVersion)}`);
        }
        let currentVersion = rawVersion;

        // Применяем миграции последовательно
        while (currentVersion < CURRENT_SAVE_VERSION) {
            const migration = MIGRATIONS[currentVersion];
            if (migration) {
                if (import.meta.env.DEV) {
                    logger.log(`📦 Migrating save data from v${currentVersion} to v${currentVersion + 1}`);
                }
                currentData = migration(currentData) as Record<string, unknown>;
                currentVersion++;
            } else {
                logger.warn(`No migration found for version ${currentVersion}`);
                break;
            }
        }

        // Убеждаемся, что все поля присутствуют
        return this.ensureDefaults(currentData);
    }

    /**
     * Заполнение отсутствующих полей значениями по умолчанию
     */
    private ensureDefaults(data: unknown): SaveData {
        const o = this.isRecord(data) ? data : {};
        const rawPreferences = this.isRecord(o.preferences) ? o.preferences : {};
        const ownedSkins = Array.isArray(rawPreferences.ownedSkins)
            ? Array.from(new Set(rawPreferences.ownedSkins.filter(
                (skin): skin is string => typeof skin === 'string' && skin.length > 0 && skin.length <= 64
            )))
            : ['default'];
        if (!ownedSkins.includes('default')) ownedSkins.unshift('default');
        const currentSkin = typeof rawPreferences.currentSkin === 'string' && ownedSkins.includes(rawPreferences.currentSkin)
            ? rawPreferences.currentSkin : 'default';
        return {
            version: CURRENT_SAVE_VERSION,
            timestamp: (o.timestamp as number | undefined) ?? Date.now(),
            checksum: (o.checksum as string | undefined) ?? '',
            stats: {
                ...DEFAULT_STATS,
                ...(o.stats as Record<string, unknown>)
            },
            upgrades: {
                ...DEFAULT_UPGRADES,
                ...(o.upgrades as Record<string, unknown>)
            },
            preferences: {
                ...DEFAULT_PREFERENCES,
                ...rawPreferences,
                ownedSkins,
                currentSkin
            },
            genesCollected: (o.genesCollected as number | undefined) ?? 0,
            seed: (o.seed as string | undefined) ?? Math.random().toString(36).substring(2, 15),
            achievements: Array.isArray(o.achievements)
                ? Array.from(new Set(o.achievements.filter(
                    (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 128
                )))
                : []
        };
    }

    /**
     * Создание нового сохранения с значениями по умолчанию
     */
    private createDefaultSave(): SaveData {
        const data: Omit<SaveData, 'checksum'> = {
            version: CURRENT_SAVE_VERSION,
            timestamp: Date.now(),
            stats: { ...DEFAULT_STATS },
            upgrades: { ...DEFAULT_UPGRADES },
            preferences: { ...DEFAULT_PREFERENCES },
            genesCollected: 0,
            seed: Math.random().toString(36).substring(2, 15),
            achievements: []
        };

        return {
            ...data,
            checksum: this.generateChecksum(data)
        };
    }

    /**
     * Загрузка данных из localStorage
     */
    public load(): SaveData {
        if (this.isLoaded && this.currentData) {
            return this.currentData;
        }

        try {
            let stored = localStorage.getItem(STORAGE_KEY);

            // Fallback: migrate from old storage keys (pre-rebrand)
            if (!stored) {
                const OLD_KEYS = ['sperm_runner_v2', 'sperm_runner'];
                for (const oldKey of OLD_KEYS) {
                    const oldData = localStorage.getItem(oldKey);
                    if (oldData) {
                        stored = oldData;
                        try {
                            localStorage.setItem(STORAGE_KEY, oldData);
                            localStorage.removeItem(oldKey);
                        } catch { /* Preserve readable legacy data even when writes fail. */ }
                        if (import.meta.env.DEV) {
                            logger.log(`📦 Migrated save data from old key "${oldKey}" to "${STORAGE_KEY}"`);
                        }
                        break;
                    }
                }
            }

            if (!stored) {
                if (import.meta.env.DEV) {
                    logger.log('📦 No save data found, creating new save');
                }
                this.currentData = this.createDefaultSave();
                this.isLoaded = true;
                return this.currentData;
            }

            const parsed: unknown = JSON.parse(stored);
            if (!this.isRecord(parsed)) throw new Error('Stored save data must be a JSON object');

            const rawVersion = parsed.version ?? parsed.schemaVersion ?? 1;
            if (this.isNonNegativeInteger(rawVersion) && rawVersion > CURRENT_SAVE_VERSION) {
                this.persistenceBlocked = true;
                logger.error(`📦 Save schema v${rawVersion} is newer than this app supports; persistence is read-only to protect existing progress`);
                this.currentData = this.createDefaultSave();
                this.isLoaded = true;
                return this.currentData;
            }
            if (!this.isNonNegativeInteger(rawVersion) || rawVersion < 1) {
                throw new Error(`Unsupported save schema version: ${String(rawVersion)}`);
            }

            let data = rawVersion < CURRENT_SAVE_VERSION
                ? this.migrateData(parsed)
                : this.ensureDefaults(parsed);

            if (!this.validateSaveData(data)) {
                logger.warn('📦 Invalid save data, creating a new in-memory save');
                this.currentData = this.createDefaultSave();
            } else {
                const expectedChecksum = this.generateChecksum(data);
                if (data.checksum && data.checksum !== expectedChecksum) {
                    logger.warn('📦 Save data checksum mismatch; validated fields will be retained');
                }
                this.currentData = data;
                // Persist migrations only after the migrated payload passes validation.
                if (rawVersion < CURRENT_SAVE_VERSION) this.saveImmediate(data);
            }

            this.isLoaded = true;
            if (import.meta.env.DEV) {
                logger.log('📦 Save data loaded successfully');
            }
            return this.currentData;

        } catch (error) {
            logger.error('📦 Failed to load save data:', error);
            this.currentData = this.createDefaultSave();
            this.isLoaded = true;
            return this.currentData;
        }
    }

    /**
     * Немедленное сохранение данных
     */
    private saveImmediate(data: SaveData): void {
        try {
            // Обновляем timestamp и checksum
            data.timestamp = Date.now();
            data.checksum = this.generateChecksum(data);

            // Keep the session authoritative even when storage is blocked or full.
            this.currentData = data;
            if (this.persistenceBlocked) {
                logger.warn('📦 Save not persisted because a newer save schema was detected');
                return;
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            if (import.meta.env.DEV) {
                logger.log('📦 Save data saved successfully');
            }
        } catch (error) {
            logger.error('📦 Failed to save data:', error);
        }
    }

    /**
     * Отложенное сохранение (debounced)
     */
    public save(data: Partial<SaveData>, force = false): void {
        if (!this.currentData) {
            this.load();
        }

        // Объединяем с текущими данными
        const base = this.pendingSave ?? this.currentData!;
        this.pendingSave = {
            ...base,
            ...data,
            stats: { ...base.stats, ...data.stats },
            upgrades: { ...base.upgrades, ...data.upgrades },
            preferences: { ...base.preferences, ...data.preferences }
        };

        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }

        if (force) {
            this.saveImmediate(this.pendingSave);
            this.pendingSave = null;
        } else {
            this.saveTimer = setTimeout(() => {
                if (this.pendingSave) {
                    this.saveImmediate(this.pendingSave);
                    this.pendingSave = null;
                }
            }, 2000);
        }
    }

    /**
     * Обновление статистики
     */
    public updateStats(stats: Partial<PlayerStats>): void {
        if (!this.currentData) this.load();

        this.save({
            stats: { ...(this.pendingSave ?? this.currentData!).stats, ...stats }
        });
    }

    /**
     * Обновление апгрейдов
     */
    public updateUpgrades(upgrades: Partial<PlayerUpgrades>): void {
        if (!this.currentData) this.load();

        this.save({
            upgrades: { ...(this.pendingSave ?? this.currentData!).upgrades, ...upgrades }
        }, true);
    }

    /**
     * Обновление настроек
     */
    public updatePreferences(preferences: Partial<PlayerPreferences>): void {
        if (!this.currentData) this.load();

        this.save({
            preferences: { ...(this.pendingSave ?? this.currentData!).preferences, ...preferences }
        }, true);
    }

    /**
     * Добавление достижения
     */
    public addAchievement(achievementId: string): boolean {
        if (!this.currentData) this.load();

        if (this.currentData!.achievements.includes(achievementId)) {
            return false;
        }

        this.save({
            achievements: [...this.currentData!.achievements, achievementId]
        }, true);

        return true;
    }

    /**
     * Получение текущих данных
     */
    public getData(): SaveData {
        if (!this.currentData) {
            return this.load();
        }
        return { ...this.currentData };
    }

    /**
     * Очистка всех данных
     */
    public clear(): void {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
        }

        try { localStorage.removeItem(STORAGE_KEY); }
        catch { /* Private/restricted storage: reset the in-memory session anyway. */ }
        this.currentData = null;
        this.pendingSave = null;
        this.isLoaded = false;
        this.persistenceBlocked = false;

        if (import.meta.env.DEV) {
            logger.log('📦 Save data cleared');
        }
    }

    /**
     * Экспорт данных для бэкапа
     */
    public export(): string {
        if (!this.currentData) this.load();
        return JSON.stringify(this.currentData, null, 2);
    }

    /**
     * Импорт данных из бэкапа
     * Ограничение размера входа для защиты от DoS через большой JSON.
     */
    private static readonly MAX_IMPORT_SIZE = 500_000; // 500 KB

    public import(jsonString: string): boolean {
        if (typeof jsonString !== 'string' || jsonString.length > SaveManager.MAX_IMPORT_SIZE) {
            logger.error('📦 Import data too large or invalid');
            return false;
        }
        try {
            const data: unknown = JSON.parse(jsonString);

            // Reject unsupported future versions instead of silently downgrading them.
            const migratedData = this.migrateData(data);
            if (!this.validateSaveData(migratedData)) {
                logger.error('📦 Invalid import data');
                return false;
            }

            this.saveImmediate(migratedData);
            return true;
        } catch (error) {
            logger.error('📦 Failed to import data:', error);
            return false;
        }
    }

    /**
     * Проверка наличия сохранения
     */
    public hasSaveData(): boolean {
        try { return localStorage.getItem(STORAGE_KEY) !== null; }
        catch { return false; }
    }

    /**
     * Получение информации о сохранении
     */
    public getSaveInfo(): { version: number; timestamp: number; gamesPlayed: number } | null {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (!stored) return null;

            const data = JSON.parse(stored);
            return {
                version: data.version ?? 1,
                timestamp: data.timestamp ?? 0,
                gamesPlayed: data.stats?.gamesPlayed ?? 0
            };
        } catch {
            return null;
        }
    }
}

// Экспорт синглтона
export const saveManager = SaveManager.getInstance();
