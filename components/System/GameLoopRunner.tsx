/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GameLoopRunner - Main Game Loop Driver
 * Executes the Registered Callbacks via useFrame
 */

import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { flushUpdates, markFrameFlush } from './InstanceUpdateScheduler';
import { callbacks, getTimeScale } from './GameLoopRegistry';
import { hitStopManager } from '../../core/HitStopManager';
import { visualDelta } from '../../utils/visualTime';
import { getPhysicsStabilizer } from '../../core/physics/PhysicsStabilizer';
import { SAFETY_CONFIG } from '../../constants';
import type { RootState } from '@react-three/fiber';
import type { GameLoopCallback } from './GameLoopRegistry';
import { logger } from '../../utils/logger';

/** Prevent a broken callback from flooding production logs while retaining diagnostics. */
const callbackErrorLogAt = new WeakMap<GameLoopCallback, number>();
const CALLBACK_ERROR_LOG_INTERVAL_MS = 5000;

/** Safe callback executor: isolates errors so one bad callback cannot break the loop. */
function runCallbacks(
    set: Set<GameLoopCallback>,
    delta: number,
    time: number,
    state: RootState,
    phase: string
) {
    set.forEach(cb => {
        try {
            cb(delta, time, state);
        } catch (error) {
            const now = Date.now();
            const lastLoggedAt = callbackErrorLogAt.get(cb) ?? 0;
            if (now - lastLoggedAt >= CALLBACK_ERROR_LOG_INTERVAL_MS) {
                callbackErrorLogAt.set(cb, now);
                logger.error(`[GameLoop] ${phase} callback "${cb.name || 'anonymous'}" failed:`, error);
            }
        }
    });
}

/**
 * GameLoopRunner - Drives the game loop by calling registered callbacks
 * Replaces the old CentralGameLoop component.
 */
export const GameLoopRunner: React.FC = () => {
    const status = useStore(s => s.status);
    const animationClock = useRef(0);

    useEffect(() => {
        if (status === GameStatus.PAUSED || status === GameStatus.PLAYING) {
            getPhysicsStabilizer().resetAccumulator();
        }
    }, [status]);

    useFrame((state, delta) => {
        const store = useStore.getState();
        const currentStatus = store.status;
        // iOS may deliver a frame before the visibilitychange listener.
        // Never advance simulation or consume delayed inputs while hidden.
        if (document.hidden) return;
        if (!Number.isFinite(delta) || delta <= 0) return;

        const isPaused = currentStatus === GameStatus.PAUSED;
        const isMenu = currentStatus === GameStatus.MENU;
        const isPlaying = currentStatus === GameStatus.PLAYING;
        const isCountdown = currentStatus === GameStatus.COUNTDOWN;
        const isGameOver = currentStatus === GameStatus.GAME_OVER;
        const isVictory = currentStatus === GameStatus.VICTORY;

        if (!isPlaying && !isCountdown && !isMenu && !isPaused && !isGameOver && !isVictory) return;

        const hitStopScale = hitStopManager.update(Math.min(delta, SAFETY_CONFIG.MAX_DELTA_TIME));
        const registryScale = getTimeScale();
        let finalDelta = delta * hitStopScale * registryScale;
        finalDelta = Math.max(SAFETY_CONFIG.MIN_DELTA_TIME, Math.min(SAFETY_CONFIG.MAX_DELTA_TIME, finalDelta));

        const time = state.clock.elapsedTime;

        // Strict priority order. Each phase isolated: error in one callback does NOT break the rest.

        // 1. World Update (Physics, Collisions) - must run before player
        if (isPlaying) {
            runCallbacks(callbacks.worldUpdate, finalDelta, time, state, 'worldUpdate');
        }

        // 2. Player Update (Input, Movement) - reads world state written above
        if (isPlaying || isMenu) {
            runCallbacks(callbacks.playerUpdate, finalDelta, time, state, 'playerUpdate');
        }

        // 3. Render Update (Animations, Effects) - reads final simulation state
        if (!isPaused) {
            animationClock.current += visualDelta(delta);
            runCallbacks(callbacks.renderUpdate, finalDelta, animationClock.current, state, 'renderUpdate');
            // 4. Late Update - camera follow, post-process (always last)
            runCallbacks(callbacks.lateUpdate, finalDelta, animationClock.current, state, 'lateUpdate');
        }

        markFrameFlush();
        flushUpdates();
    }, -1); // Physics state is ready before character and other visual frame callbacks.

    return null;
};
