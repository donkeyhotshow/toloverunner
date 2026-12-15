/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { useIsGameActive } from '../../hooks/useIsPlaying';
import { UI_LAYERS } from '../../constants';

import { ComicTopBar } from './ComicHUD/ComicTopBar';
import { ComicLeftPanel } from './ComicHUD/ComicLeftPanel';
import { ComicRightPanel } from './ComicHUD/ComicRightPanel';

import { PerfectTimingIndicator } from './HUD/PerfectTimingIndicator';
import { MobileControls } from './HUD/MobileControls';
import { CountdownScreen } from './CountdownScreen';
import { PauseScreen } from './HUD/PauseScreen';
import { GameOverScreen } from './HUD/GameOverScreen';
import { VictoryScreen } from './HUD/VictoryScreen';
import { ShopScreen } from './HUD/ShopScreen';
import { MainMenuScreen } from './HUD/MainMenuScreen';
import { GrazeFeedback } from './GrazeFeedback';
import { ComicMoments } from './ComicHUD/ComicMoments';
import './ComicHUD/comic-strip.css';
import { TutorialHint } from './HUD/TutorialHint';

const ScreenTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="w-full h-full flex items-center justify-center pointer-events-auto animate-fade-in">
        {children}
    </div>
);

export const HUD: React.FC = React.memo(() => {
    const status = useStore(s => s.status);
    const zenMode = useStore(s => s.zenMode);
    const showPopups = useStore(s => s.showPopups);
    const isGameActive = useIsGameActive();
    const skipFinish = () => {
        const game = useStore.getState();
        if (game.status === GameStatus.FINISHING) game.setStatus(GameStatus.VICTORY);
    };
    const startGameplay = useStore(s => s.startGameplay);

    return (
        <>
            <div
                className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-300 ease-out"
                style={{
                    zIndex: UI_LAYERS.HUD,
                    opacity: (isGameActive || status === GameStatus.COUNTDOWN) && !zenMode ? 1 : 0,
                    visibility: (isGameActive || status === GameStatus.COUNTDOWN) && !zenMode ? 'visible' : 'hidden',
                    transition: 'opacity 0.25s ease-out',
                }}
                data-testid="hud"
                data-status={status}
                data-active={isGameActive ? 'true' : 'false'}
            >
                <ComicTopBar />
                <ComicRightPanel />
                <ComicMoments />

                {showPopups && (
                    <>
                        <PerfectTimingIndicator />
                        <GrazeFeedback />
                    </>
                )}

                <TutorialHint />

            </div>

            {status === GameStatus.PLAYING && (
                <div className="absolute inset-0 pointer-events-none" style={{ zIndex: UI_LAYERS.HUD }}>
                    <ComicLeftPanel />
                    <MobileControls />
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
                    <div className="finish-caption" data-testid="finish-cinematic">
                        <strong>ФІНІШ!</strong>
                        <button type="button" className="strip-paper" onClick={skipFinish}>До результату</button>
                    </div>
                )}

                {status === GameStatus.VICTORY && (
                    <ScreenTransition>
                        <VictoryScreen />
                    </ScreenTransition>
                )}

                {status === GameStatus.COUNTDOWN && (
                    <CountdownScreen onComplete={startGameplay} />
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
