/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StateCreator } from 'zustand';
import { GameState, PersistenceSlice } from './storeTypes';
import { PLAYER_COLORS, SHOP_BALANCE, WIN_DISTANCE } from '../constants';
import { GameMode, GameStatus } from '../types';
import { saveManager } from '../core/persistence/SaveManager';
import { debugLog, debugWarn } from '../utils/debug';
import { EMPTY_UPGRADE_LEVELS, endlessUpgradeStore, getUpgradeCost } from '../core/endless/UpgradeCatalog';

export const createPersistenceSlice: StateCreator<GameState, [], [], PersistenceSlice> = (set, get) => {
    let recorded: { id: number; score: number; duration: number; won: boolean } | undefined;
    return {
        endlessUpgrades: endlessUpgradeStore.read(),
        stats: {
            wins: 0,
            losses: 0,
            gamesPlayed: 0,
            bestScore: 0,
            bestRunDistance: 0,
            totalScore: 0,
            totalPlayTime: 0,
            classicBestScore: 0,
            classicBestRunDistance: 0,
            endlessBestScore: 0,
            endlessBestRunDistance: 0,
            classicBestCombo: 0,
            endlessBestCombo: 0
        },
        playerColor: PLAYER_COLORS[0] || 'default',

        loadData: () => {
            try {
                // Используем новый SaveManager с версионированием и миграцией
                const data = saveManager.load();

                set({
                    hasDoubleJump: data.upgrades.hasDoubleJump,
                    hasImmortality: data.upgrades.hasImmortality,
                    maxLives: data.upgrades.maxLives,
                    magnetLevel: data.upgrades.magnetLevel,
                    luckLevel: data.upgrades.luckLevel,
                    stats: {
                        wins: data.stats.wins,
                        losses: data.stats.losses,
                        gamesPlayed: data.stats.gamesPlayed,
                        bestScore: data.stats.bestScore,
                        bestRunDistance: Number.isSafeInteger(data.stats.bestRunDistance) && (data.stats.bestRunDistance ?? 0) > 0
                            ? Math.min(WIN_DISTANCE, data.stats.bestRunDistance ?? 0) : 0,
                        totalScore: data.stats.totalScore,
                        totalPlayTime: data.stats.totalPlayTime,
                        classicBestScore: data.stats.classicBestScore ?? data.stats.bestScore ?? 0,
                        classicBestRunDistance: data.stats.classicBestRunDistance ?? data.stats.bestRunDistance ?? 0,
                        endlessBestScore: data.stats.endlessBestScore ?? 0,
                        endlessBestRunDistance: data.stats.endlessBestRunDistance ?? 0,
                        classicBestCombo: data.stats.classicBestCombo ?? 0,
                        endlessBestCombo: data.stats.endlessBestCombo ?? 0
                    },
                    playerColor: data.preferences.playerColor || 'default',
                    ownedSkins: data.preferences.ownedSkins?.length ? data.preferences.ownedSkins : ['default'],
                    currentSkin: data.preferences.currentSkin && (data.preferences.ownedSkins ?? ['default']).includes(data.preferences.currentSkin)
                        ? data.preferences.currentSkin : 'default',
                    genesCollected: data.genesCollected,
                    gems: data.gems ?? data.genesCollected,
                    seed: data.seed,
                    characterType: data.preferences.characterType,
                    showPopups: data.preferences.showPopups ?? true
                });

                debugLog(`📦 Loaded save data v${data.version}`);
            } catch (e) {
                debugWarn('Failed to load save data', e);
            }
        },

        endGameSession: (finalScore: number, durationMs: number) => {
            const id = get().sessionStartTime;
            const previous = id !== 0 && recorded?.id === id ? recorded : undefined;
            const status = get().status;
            const won = status === GameStatus.FINISHING || status === GameStatus.VICTORY;
            const isEndless = get().gameMode === GameMode.ENDLESS;
            recorded = { id, score: finalScore, duration: durationMs, won };
            set(s => ({
                stats: {
                    ...s.stats,
                    gamesPlayed: s.stats.gamesPlayed + (previous ? 0 : 1),
                    wins: s.stats.wins + Number(won) - (previous ? Number(previous.won) : 0),
                    losses: s.stats.losses + Number(!won) - (previous ? Number(!previous.won) : 0),
                    totalScore:  s.stats.totalScore + finalScore - (previous?.score ?? 0),
                    totalPlayTime: s.stats.totalPlayTime + durationMs - (previous?.duration ?? 0),
                    // bestScore is always the maximum — no need to branch.
                    bestScore: Math.max(s.stats.bestScore, finalScore),
                    bestRunDistance: Math.max(s.stats.bestRunDistance, Math.floor(Math.max(0, Math.min(WIN_DISTANCE, s.distance)))),
                    ...(isEndless ? {
                        endlessBestScore: Math.max(s.stats.endlessBestScore ?? 0, finalScore),
                        endlessBestRunDistance: Math.max(s.stats.endlessBestRunDistance ?? 0, Math.floor(Math.max(0, s.distance))),
                        endlessBestCombo: Math.max(s.stats.endlessBestCombo ?? 0, s.maxCombo),
                    } : {
                        classicBestScore: Math.max(s.stats.classicBestScore ?? 0, finalScore),
                        classicBestRunDistance: Math.max(s.stats.classicBestRunDistance ?? 0, Math.floor(Math.max(0, Math.min(WIN_DISTANCE, s.distance)))),
                        classicBestCombo: Math.max(s.stats.classicBestCombo ?? 0, s.maxCombo),
                    })
                }
            }));
            get().saveData(true);
        },

        saveData: (force = false) => {
            const state = get();

            // Сохраняем через новый SaveManager с версионированием
            saveManager.save({
                stats: {
                    ...state.stats,
                    totalCoinsCollected: 0,
                    totalEnemiesAvoided: 0,
                    longestCombo: 0,
                    perfectTimings: 0,
                    classicBestScore: state.stats.classicBestScore ?? state.stats.bestScore,
                    classicBestRunDistance: state.stats.classicBestRunDistance ?? state.stats.bestRunDistance,
                    endlessBestScore: state.stats.endlessBestScore ?? 0,
                    endlessBestRunDistance: state.stats.endlessBestRunDistance ?? 0,
                    classicBestCombo: state.stats.classicBestCombo ?? 0,
                    endlessBestCombo: state.stats.endlessBestCombo ?? 0
                },
                upgrades: {
                    hasDoubleJump: state.hasDoubleJump,
                    hasImmortality: state.hasImmortality,
                    magnetLevel: state.magnetLevel,
                    luckLevel: state.luckLevel,
                    maxLives: state.maxLives
                },
                preferences: {
                    playerColor: state.playerColor,
                    characterType: state.characterType,
                    musicVolume: 0.5,
                    sfxVolume: 0.8,
                    hapticEnabled: true,
                    language: 'uk',
                    showPopups: state.showPopups,
                    ownedSkins: state.ownedSkins,
                    currentSkin: state.currentSkin
                },
                genesCollected: state.genesCollected,
                gems: state.gems,
                seed: state.seed
            }, force);
        },

        clearData: () => {
            endlessUpgradeStore.write({ ...EMPTY_UPGRADE_LEVELS });
            try {
                globalThis.localStorage?.removeItem('tlr_daily_challenge_progress_v1');
                globalThis.localStorage?.removeItem('tlr_achievements_v1');
                globalThis.localStorage?.removeItem('tlr_endless_diagnostics_v1');
                // Progression (level/XP) and the local leaderboard are game progress too.
                // Gesture and graphics-quality preferences are user settings and are intentionally kept.
                globalThis.localStorage?.removeItem('toloverunner_progression_v1');
                globalThis.localStorage?.removeItem('tlr_leaderboard_v1');
            } catch { /* Ignore unavailable storage during explicit reset. */ }
            saveManager.clear();
            window.location.reload();
        },

        setPlayerColor: (color) => {
            set({ playerColor: color });
            saveManager.updatePreferences({ playerColor: color });
        },

        buyEndlessUpgrade: (id) => {
            let bought = false;
            set(s => {
                const level = s.endlessUpgrades[id];
                const cost = getUpgradeCost(id, level);
                if (cost <= 0 || s.genesCollected < cost) return {};
                if (id === 'extraHeart' && s.maxLives >= 5) return {};
                const nextLevels = { ...s.endlessUpgrades, [id]: level + 1 };
                const updates: Partial<GameState> = {
                    genesCollected: s.genesCollected - cost,
                    endlessUpgrades: nextLevels,
                };
                if (id === 'extraHeart') {
                    const nextMaxLives = Math.min(5, s.maxLives + 1);
                    updates.maxLives = nextMaxLives;
                    updates.lives = Math.min(nextMaxLives, s.lives + 1);
                }
                bought = true;
                return updates;
            });
            if (!bought) return false;
            const updated = get();
            endlessUpgradeStore.write(updated.endlessUpgrades);
            updated.saveData(true);
            return true;
        },

        buyItem: (id, cost) => {
            // Early-exit optimisation — the actual gate is re-checked atomically inside
            // set(s => ...) to prevent a double-spend if two buyItem() calls race.
            if (!Number.isSafeInteger(cost) || cost < 0 || get().genesCollected < cost) return;
            if (id === 'MAX_LIFE' && cost !== SHOP_BALANCE.lifeCost) return;
            if (id === 'MAGNET_UP' && cost !== SHOP_BALANCE.magnetCost) return;

            let bought = false;
            set(s => {
                if (s.genesCollected < cost) return {};
                if (id === 'MAX_LIFE' && s.maxLives >= SHOP_BALANCE.maxLives) return {};
                if (id === 'MAGNET_UP' && s.magnetLevel >= SHOP_BALANCE.maxMagnetLevel) return {};
                if (!['MAX_LIFE', 'MAGNET_UP', 'DOUBLE_JUMP', 'LUCK_UP', 'HEAL'].includes(id)) return {};
                bought = true;
                const updates: Partial<GameState> = { genesCollected: s.genesCollected - cost };
                if (id === 'DOUBLE_JUMP') updates.hasDoubleJump = true;
                if (id === 'MAGNET_UP')  updates.magnetLevel = Math.min(5, s.magnetLevel + 1);
                if (id === 'LUCK_UP')    updates.luckLevel   = Math.min(3, s.luckLevel + 1);
                if (id === 'MAX_LIFE')   { updates.maxLives = s.maxLives + 1; updates.lives = s.lives + 1; }
                if (id === 'HEAL')       updates.lives = Math.min(s.maxLives, s.lives + 1);
                return updates;
            });

            if (!bought) return;

            // Zustand set is synchronous — get() now returns the post-purchase state.
            const updated = get();
            if (id === 'DOUBLE_JUMP') saveManager.updateUpgrades({ hasDoubleJump: true });
            if (id === 'MAGNET_UP')  saveManager.updateUpgrades({ magnetLevel: updated.magnetLevel });
            if (id === 'LUCK_UP')    saveManager.updateUpgrades({ luckLevel: updated.luckLevel });
            if (id === 'MAX_LIFE')   saveManager.updateUpgrades({ maxLives: updated.maxLives });
            updated.saveData(true);
        },
    };
};
