/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PatternSequencer - Управління чергуванням сегментів рівня
 */

import { LEVEL_PATTERNS, LevelSegment, PatternDifficulty } from './LevelPatternLibrary';
import { SeededRNG } from './LevelSeedSystem';

const REST_PATTERN_ID = 'SEG-E04';
const REST_INTERVAL = 4;
const EXTREME_REST_CHANCE = 0.42;

export class PatternSequencer {
    private rng: SeededRNG;
    private lastPatternId: string | null = null;
    private patternsCount = 0;
    private history: string[] = [];

    constructor(rng: SeededRNG) {
        this.rng = rng;
    }

    setRNG(rng: SeededRNG): void {
        this.rng = rng;
    }

    /**
     * Selects a pattern using run time, recent history and recovery rules.
     * Recovery segments may not be consecutive: a rest must be followed by
     * an actual gameplay segment so the run never falls into a passive loop.
     */
    getNextPattern(timeSeconds: number): LevelSegment {
        const safeTime = Number.isFinite(timeSeconds) ? Math.max(0, timeSeconds) : 0;
        const difficulty = this.getDifficultyForTime(safeTime);
        let possiblePatterns = LEVEL_PATTERNS.filter(p => p.difficulty === difficulty);

        const restPattern = LEVEL_PATTERNS.find(p => p.id === REST_PATTERN_ID);
        const previousWasRest = this.lastPatternId === REST_PATTERN_ID;

        // Two consecutive hard segments always earn a recovery segment,
        // except when the previous segment was already a recovery segment.
        if (!previousWasRest && this.shouldProvideRest() && restPattern) {
            return this.finalizeSelection(restPattern);
        }

        // Avoid repeating the same pattern when alternatives exist.
        possiblePatterns = possiblePatterns.filter(p => p.id !== this.lastPatternId);

        // Extreme difficulty gets occasional recovery, but never two rests in a row.
        if (!previousWasRest && difficulty === PatternDifficulty.EXTREME &&
            this.rng.chance(EXTREME_REST_CHANCE) && restPattern) {
            return this.finalizeSelection(restPattern);
        }

        // Guarantee a recovery window at least every fourth segment.
        if (!previousWasRest && this.patternsCount > 0 &&
            this.patternsCount % REST_INTERVAL === REST_INTERVAL - 1 && restPattern) {
            return this.finalizeSelection(restPattern);
        }

        // If the normal difficulty pool is empty, fall back to the easiest
        // non-rest pattern rather than accidentally selecting a recovery loop.
        const fallbackPool = LEVEL_PATTERNS.filter(p => p.id !== REST_PATTERN_ID);
        const selected = this.rng.pick(possiblePatterns.length > 0 ? possiblePatterns : fallbackPool);
        return this.finalizeSelection(selected);
    }

    private finalizeSelection(pattern: LevelSegment): LevelSegment {
        this.lastPatternId = pattern.id;
        this.patternsCount++;
        this.history.push(pattern.id);
        if (this.history.length > 5) this.history.shift();
        return pattern;
    }

    private shouldProvideRest(): boolean {
        if (this.history.length < 2) return false;

        const lastTwo = this.history.slice(-2);
        const patterns = lastTwo.map(id => LEVEL_PATTERNS.find(p => p.id === id));
        return patterns.every(p =>
            p && (p.difficulty === PatternDifficulty.HARD || p.difficulty === PatternDifficulty.EXTREME)
        );
    }

    private getDifficultyForTime(time: number): PatternDifficulty {
        if (time < 30) return PatternDifficulty.EASY;
        if (time < 60) return this.rng.chance(0.33) ? PatternDifficulty.MEDIUM : PatternDifficulty.EASY;
        if (time < 120) return this.rng.chance(0.5) ? PatternDifficulty.HARD : PatternDifficulty.MEDIUM;
        if (time < 180) return this.rng.chance(0.33) ? PatternDifficulty.EXTREME : PatternDifficulty.HARD;
        return this.rng.chance(0.8) ? PatternDifficulty.EXTREME : PatternDifficulty.HARD;
    }

    reset(): void {
        this.lastPatternId = null;
        this.patternsCount = 0;
        this.history = [];
    }
}
