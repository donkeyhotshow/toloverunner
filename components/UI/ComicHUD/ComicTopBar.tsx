import React from 'react';
import { Heart, Pause } from 'lucide-react';
import { useStore } from '../../../store';
import { WIN_DISTANCE } from '../../../constants';
import { GameStatus } from '../../../types';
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
    const distance = useStore(s => Math.min(WIN_DISTANCE, Math.max(0, Math.floor(s.distance))));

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
                    <span>До фінішу</span>
                    <span data-testid="distance">{(WIN_DISTANCE - distance).toLocaleString('uk-UA')} м</span>
                </div>
                <div className="strip-progress" role="progressbar" aria-label="Дистанція до фінішу"
                    aria-valuetext={`Залишилося ${WIN_DISTANCE - distance} м`} aria-valuemin={0} aria-valuemax={WIN_DISTANCE} aria-valuenow={distance}>
                    <span style={{ width: `${distance / WIN_DISTANCE * 100}%` }} />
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
