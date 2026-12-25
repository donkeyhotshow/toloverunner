/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { useIsGameActive } from '../../hooks/useIsPlaying';
import { UI_LAYERS } from '../../constants';

import { ComicTopBar, RunnerPauseButton } from './ComicHUD/ComicTopBar';
import { ComicLeftPanel } from './ComicHUD/ComicLeftPanel';

import { CountdownScreen } from './CountdownScreen';
import { PauseScreen } from './HUD/PauseScreen';
import { GameOverScreen } from './HUD/GameOverScreen';
import { VictoryScreen } from './HUD/VictoryScreen';
import { ShopScreen } from './HUD/ShopScreen';
import { MainMenuScreen } from './HUD/MainMenuScreen';
import { ComicMoments } from './ComicHUD/ComicMoments';
import { JumpPopup } from './HUD/JumpPopup';
import './ComicHUD/comic-strip.css';
import './ComicHUD/strip-score-meta.css';

const FinishCinematicControls: React.FC<{ onSkip: () => void }> = ({ onSkip }) => {
    const [canSkip, setCanSkip] = useState(false);
    useEffect(() => {
        let timer: number | undefined;
        const revealAfterReaction = () => {
            timer = window.setTimeout(() => setCanSkip(true), 1500);
        };
        window.addEventListener('tolove:egg-entry', revealAfterReaction, { once: true });
        return () => {
            window.removeEventListener('tolove:egg-entry', revealAfterReaction);
            if (timer !== undefined) window.clearTimeout(timer);
        };
    }, []);
    return (
        <div className="finish-caption" data-testid="finish-cinematic">
            <strong className="strip-paper">Фініш!</strong>
            {canSkip && <button type="button" className="strip-paper" onClick={onSkip}>До результату</button>}
        </div>
    );
};

const ScreenTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="w-full h-full flex items-center justify-center pointer-events-auto strip-screen-transition">
        {children}
    </div>
);

export const HUD: React.FC = React.memo(() => {
    const status = useStore(s => s.status);
    const zenMode = useStore(s => s.zenMode);
    const isGameActive = useIsGameActive();
    const skipFinish = () => {
        const game = useStore.getState();
        if (game.status === GameStatus.FINISHING) {
            performance.mark('tolove:finish-scene-skipped');
            game.setStatus(GameStatus.VICTORY);
        }
    };

    return (
        <>
            <div
                className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-300 ease-out"
                style={{
                    zIndex: UI_LAYERS.HUD,
                    opacity: (status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN) && !zenMode ? 1 : 0,
                    visibility: (status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN) && !zenMode ? 'visible' : 'hidden',
                    transition: 'opacity 0.25s ease-out',
                }}
                data-testid="hud"
                data-status={status}
                data-active={isGameActive ? 'true' : 'false'}
            >
                {!zenMode && <ComicTopBar />}
                {!zenMode && status === GameStatus.PLAYING && <ComicMoments />}
            </div>

            {status === GameStatus.PLAYING && !zenMode && <JumpPopup />}

            {status === GameStatus.PLAYING && (
                <div className="absolute inset-0 pointer-events-none" style={{ zIndex: UI_LAYERS.HUD }}>
                    {zenMode && <RunnerPauseButton minimal />}
                    <ComicLeftPanel />
                </div>
            )}

            <div
                className="absolute inset-0"
                style={{
                    zIndex: UI_LAYERS.MODAL,
                    pointerEvents: (status === GameStatus.MENU || status === GameStatus.GAME_OVER || status === GameStatus.VICTORY || status === GameStatus.PAUSED || status === GameStatus.SHOP) ? 'auto' : 'none',
                }}
            >
                {status === GameStatus.MENU && (
                    <ScreenTransition>
                        <MainMenuScreen />
                    </ScreenTransition>
                )}

                {status === GameStatus.SHOP && (
                    <ScreenTransition>
                        <ShopScreen />
                    </ScreenTransition>
                )}

                {status === GameStatus.GAME_OVER && (
                    <ScreenTransition>
                        <GameOverScreen />
                    </ScreenTransition>
                )}

                {status === GameStatus.FINISHING && (
                    <FinishCinematicControls onSkip={skipFinish} />
                )}

                {status === GameStatus.VICTORY && (
                    <ScreenTransition>
                        <VictoryScreen />
                    </ScreenTransition>
                )}

                {status === GameStatus.COUNTDOWN && (
                    <CountdownScreen />
                )}

                {status === GameStatus.PAUSED && (
                    <ScreenTransition>
                        <PauseScreen />
                    </ScreenTransition>
                )}
            </div>
        </>
    );
});

HUD.displayName = 'HUD';
