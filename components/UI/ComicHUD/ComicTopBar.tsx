import React from 'react';
import { Heart, Pause } from 'lucide-react';
import { useStore } from '../../../store';
import { WIN_DISTANCE } from '../../../constants';
import { GameMode, GameStatus } from '../../../types';
import { GameplayFeedbackUI } from '../GameplayFeedbackUI';
import { ComicRightPanel } from './ComicRightPanel';

export function RunnerPauseButton({ minimal = false }: { minimal?: boolean }) {
    const active = useStore(s => s.status === GameStatus.PLAYING && s.lives > 0);
    if (!active && minimal) return null;
    return <button type="button" data-testid="pause-button" className={`strip-pause strip-paper${minimal ? ' strip-pause-minimal' : ''}`}
        aria-label="Пауза" disabled={!active} onClick={() => {
            const state = useStore.getState();
            if (state.status === GameStatus.PLAYING && state.lives > 0) state.setStatus(GameStatus.PAUSED);
        }}><Pause size={19} strokeWidth={3} aria-hidden="true" /></button>;
}

const readableScore = new Intl.NumberFormat('uk-UA');
const compactScore = new Intl.NumberFormat('uk-UA', { notation: 'compact', maximumFractionDigits: 1 });

export const ComicTopBar: React.FC = () => {
    const score = useStore(s => s.score);
    const lives = useStore(s => s.lives);
    const maxLives = useStore(s => s.maxLives);
    const gameMode = useStore(s => s.gameMode);
    const distance = useStore(s => Math.max(0, Math.floor(s.distance)));
    const progressGoal = gameMode === GameMode.CLASSIC_3KM ? WIN_DISTANCE : 1000;
    const progressDistance = gameMode === GameMode.CLASSIC_3KM ? Math.min(distance, WIN_DISTANCE) : distance % progressGoal;
    const remaining = gameMode === GameMode.CLASSIC_3KM
        ? Math.max(0, WIN_DISTANCE - distance)
        : (progressGoal - (distance % progressGoal)) % progressGoal || progressGoal;

    return (
        <header className="strip-hud" aria-label="Перебіг забігу">
            <div className="strip-score strip-paper">
                <small>Рахунок</small>
                <strong data-testid="score" aria-label={readableScore.format(score)} title={readableScore.format(score)}>
                    {(score >= 100000 ? compactScore : readableScore).format(score)}
                </strong>
            </div>
            <div className="strip-course strip-paper">
                <div className="strip-course-label">
                    <span>{gameMode === GameMode.CLASSIC_3KM ? 'До фінішу' : 'До рубежу'}</span>
                    <span data-testid="distance">{remaining.toLocaleString('uk-UA')} м</span>
                </div>
                <div className="strip-progress" role="progressbar" aria-label={gameMode === GameMode.CLASSIC_3KM ? "Дистанція до фінішу" : "Дистанція до наступного рубежу"}
                    aria-valuetext={`Залишилося ${remaining} м`} aria-valuemin={0} aria-valuemax={progressGoal} aria-valuenow={progressDistance}>
                    <span style={{ width: `${progressDistance / progressGoal * 100}%` }} />
                </div>
                <div data-testid="health" className="strip-hearts" role="img" aria-label={`Життя: ${lives} з ${maxLives}`}>
                    {Array.from({ length: Math.min(10, Math.max(1, maxLives)) }, (_, i) => (
                        <Heart key={i} size={14} fill={i < lives ? '#ef526d' : 'none'}
                            color={i < lives ? '#211020' : '#775d6a'} strokeWidth={2.3} aria-hidden="true" />
                    ))}
                </div>
            </div>
            <div className="strip-tools">
                <RunnerPauseButton />
            </div>
            <GameplayFeedbackUI />
            <ComicRightPanel />
        </header>
    );
};
