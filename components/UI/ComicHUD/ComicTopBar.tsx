import React, { useEffect, useRef, useState } from 'react';
import { CircleDollarSign, Heart, Pause } from 'lucide-react';
import { useStore } from '../../../store';
import { WIN_DISTANCE } from '../../../constants';
import { GameMode, GameStatus } from '../../../types';
import { GameplayFeedbackUI } from '../GameplayFeedbackUI';
import { eventBus } from '../../../utils/eventBus';

function CoinCollectionFeedback() {
    const sequence = useRef(0);
    const [pulse, setPulse] = useState<{ key: number; points: number } | null>(null);

    useEffect(() => {
        return eventBus.on('player:collect', ({ type, points }) => {
            if (type !== 'coin') return;
            setPulse({ key: ++sequence.current, points });
        });
    }, []);

    // Remove the inline feedback after its visual lifetime so it cannot reserve
    // horizontal space after becoming transparent.
    useEffect(() => {
        if (!pulse) return undefined;
        const timeout = window.setTimeout(() => {
            setPulse(current => current?.key === pulse.key ? null : current);
        }, 720);
        return () => window.clearTimeout(timeout);
    }, [pulse]);

    if (!pulse) return null;
    return <span key={pulse.key} data-testid="coin-feedback" className="strip-coin-feedback" aria-live="polite">+{pulse.points}</span>;
}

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
    const multiplier = useStore(s => s.multiplier);
    const combo = useStore(s => s.combo);
    const genes = useStore(s => s.genesCollected);
    const lives = useStore(s => s.lives);
    const maxLives = useStore(s => s.maxLives);
    const mode = useStore(s => s.gameMode);
    const distance = useStore(s => Math.max(0, Math.floor(s.distance)));
    const isEndless = mode === GameMode.ENDLESS;
    const remaining = Math.max(0, WIN_DISTANCE - distance);
    const progressGoal = isEndless ? 1000 : WIN_DISTANCE;
    const progressDistance = isEndless ? distance % progressGoal : Math.min(distance, progressGoal);
    const previousLives = useRef(lives);
    const [lostHeartIndex, setLostHeartIndex] = useState(-1);
    useEffect(() => {
        const lostHeart = lives < previousLives.current;
        previousLives.current = lives;
        if (!lostHeart) return undefined;
        const reveal = window.setTimeout(() => setLostHeartIndex(lives), 0);
        const clear = window.setTimeout(() => setLostHeartIndex(-1), 320);
        return () => {
            window.clearTimeout(reveal);
            window.clearTimeout(clear);
        };
    }, [lives]);

    return (
        <header className="strip-hud" aria-label="Перебіг забігу">
            <div className="strip-score strip-paper" data-testid="score-panel">
                <span className="strip-eyebrow">ЗАБІГ</span>
                <small>Рахунок</small>
                <strong className="strip-score-value" data-testid="score" aria-label={readableScore.format(score)} title={readableScore.format(score)}>
                    {(score >= 100000 ? compactScore : readableScore).format(score)}
                </strong>
                <div className="strip-score-meta">
                    {multiplier > 1 && <small className="strip-multiplier" data-testid="score-multiplier">×{multiplier}</small>}
                    {combo >= 2 && (
                        <small className="strip-combo-inline" data-testid="comic-combo">
                            {combo.toLocaleString('uk-UA')} комбо
                        </small>
                    )}
                </div>
                <div className="strip-coin-count" data-testid="coin-count" aria-label={`Гени: ${genes.toLocaleString('uk-UA')}`}>
                    <CircleDollarSign size={14} strokeWidth={2.5} aria-hidden="true" />
                    <span>{genes.toLocaleString('uk-UA')}</span>
                    <CoinCollectionFeedback />
                </div>
            </div>
            <div className="strip-course strip-paper">
                <div className="strip-course-label">
                    <span>{isEndless ? 'Дистанція' : 'До фінішу'}</span>
                    <span data-testid="distance">{(isEndless ? distance : remaining).toLocaleString('uk-UA')} м</span>
                </div>
                <div className="strip-progress" role="progressbar" aria-label={isEndless ? 'Пройдена дистанція' : 'Дистанція до фінішу'}
                    aria-valuetext={isEndless ? `Пройдено ${distance} м; поточний кілометр ${progressDistance} з ${progressGoal} м` : `Залишилося ${remaining} м`} aria-valuemin={0} aria-valuemax={progressGoal} aria-valuenow={progressDistance}>
                    <span style={{ width: isEndless ? `${progressDistance / progressGoal * 100}%` : `${distance / WIN_DISTANCE * 100}%` }} />
                </div>
                <div data-testid="health" className="strip-hearts" role="img" aria-label={`Життя: ${lives} з ${maxLives}`}>
                    {Array.from({ length: Math.min(10, Math.max(1, maxLives)) }, (_, i) => (
                        <Heart key={i} className={i === lostHeartIndex ? 'strip-heart-hit' : undefined} size={14} fill={i < lives ? '#ef526d' : 'none'}
                            color={i < lives ? '#211020' : '#775d6a'} strokeWidth={2.3} aria-hidden="true" />
                    ))}
                </div>
            </div>
            <div className="strip-tools">
                <RunnerPauseButton />
            </div>
            <GameplayFeedbackUI />
        </header>
    );
};
