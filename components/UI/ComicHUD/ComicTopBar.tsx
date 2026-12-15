import React from 'react';
import { Flag, Heart, Pause, Timer } from 'lucide-react';
import { useStore } from '../../../store';
import { WIN_DISTANCE } from '../../../constants';
import { GameStatus } from '../../../types';

export const ComicTopBar: React.FC = () => {
    const score = useStore(s => s.score);
    const lives = useStore(s => s.lives);
    const maxLives = useStore(s => s.maxLives);
    const distance = useStore(s => Math.min(WIN_DISTANCE, Math.max(0, Math.floor(s.distance))));
    const elapsed = useStore(s => Math.floor(s.gameClock || 0));
    const elapsedLabel = [Math.floor(elapsed / 60), elapsed % 60].map(n => String(n).padStart(2, '0')).join(':');

    return (
        <header className="strip-hud" aria-label="Перебіг забігу">
            <div className="strip-score strip-paper">
                <small>Очки</small>
                <strong data-testid="score">{score.toLocaleString('uk-UA')}</strong>
            </div>
            <div className="strip-course strip-paper">
                <div className="strip-course-label">
                    <span data-testid="distance">{distance.toLocaleString('uk-UA')} м</span>
                    <span className="strip-goal"><Flag size={12} aria-hidden="true" /> {WIN_DISTANCE.toLocaleString('uk-UA')} м</span>
                </div>
                <div className="strip-progress" role="progressbar" aria-label="Дистанція до фінішу"
                    aria-valuemin={0} aria-valuemax={WIN_DISTANCE} aria-valuenow={distance}>
                    <span style={{ width: `${distance / WIN_DISTANCE * 100}%` }} />
                </div>
                <div data-testid="health" className="strip-hearts" aria-label={`Життя: ${lives} з ${maxLives}`}>
                    {Array.from({ length: Math.min(10, Math.max(1, maxLives)) }, (_, i) => (
                        <Heart key={i} size={14} fill={i < lives ? '#ef526d' : 'none'}
                            color={i < lives ? '#211020' : '#775d6a'} strokeWidth={2.3} aria-hidden="true" />
                    ))}
                </div>
            </div>
            <div className="strip-tools">
                <button type="button" data-testid="pause-button" className="strip-pause strip-paper"
                    aria-label="Пауза" onClick={() => {
                        const state = useStore.getState();
                        if (state.status === GameStatus.PLAYING) state.setStatus(GameStatus.PAUSED);
                    }}>
                    <Pause size={19} strokeWidth={3} aria-hidden="true" />
                </button>
                <span className="strip-time"><Timer size={12} aria-hidden="true" />{elapsedLabel}</span>
            </div>
        </header>
    );
};
