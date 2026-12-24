/** @license SPDX-License-Identifier: Apache-2.0 */
import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, Flag, FlaskConical, Play } from 'lucide-react';
import { useStore } from '../../../store';
import { GameMode, GameStatus } from '../../../types';
import { getPerformanceManager, QualityLevel } from '../../../infrastructure/performance/PerformanceManager';
import './comic-cover.css';

function CoverArt() {
    const ink = useId();
    const shade = useId();
    return (
        <svg viewBox="0 0 620 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
            <defs>
                <pattern id={ink} width="6" height="6" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r=".8" fill="#241222" opacity=".48" />
                </pattern>
                <radialGradient id={shade} cx="62%" cy="42%" r="64%">
                    <stop offset="0%" stopColor="#633953" /><stop offset="100%" stopColor="#211121" />
                </radialGradient>
            </defs>
            <path fill={`url(#${shade})`} d="M0 0h620v450H0z" />
            <g fill="none" strokeLinecap="round">
                {Array.from({ length: 11 }, (_, i) => (
                    <ellipse key={i} cx={382 - i * 8.4} cy={185 + i * 1.7} rx={44 + i * 28} ry={36 + i * 25} transform="rotate(-12 382 185)"
                        stroke={i % 2 ? '#8c425e' : '#ad536a'} strokeWidth={4 + i * 1.3} opacity={.95 - i * .032} />
                ))}
            </g>
            <path d="M312 199h116l168 251H20z" fill="#964d68" stroke="#211121" strokeWidth="7" />
            <path d="M350 206 228 450m174-244 37 244" stroke="#e2a586" strokeWidth="4" opacity=".85" strokeDasharray="17 19"/>
            <path d="M0 0h620v450H0z" fill={`url(#${ink})`} opacity=".63" />
            <g transform="translate(384 155) rotate(9)" stroke="#241222" strokeWidth="4" strokeLinejoin="round">
                <path d="M0-48c14-3 38 16 43 44 5 24-15 43-42 41-25 1-45-14-41-38 3-23 22-46 40-47z" fill="#ffcf87" />
                <ellipse cx="-12" cy="-5" rx="10" ry="12" fill="#fff3dc" strokeWidth="2.2"/>
                <ellipse cx="14" cy="-8" rx="10" ry="12" fill="#fff3dc" strokeWidth="2.2"/>
                <circle cx="-9" cy="-2" r="3.5" fill="#241222" stroke="none"/><circle cx="11" cy="-11" r="3.5" fill="#241222" stroke="none"/>
                <ellipse cx="3" cy="15" rx="11" ry="8" fill="#502638" stroke="none"/>
                <path d="M-2 9h5v5h-5z" fill="#fff3dc" stroke="none" />
            </g>
            <path d="M81 371c32-15 45-30 72-38m-46 57 37-16M55 398l49-17m378-95 36 26" fill="none" stroke="#f7b38c" strokeWidth="4" strokeLinecap="round" opacity=".9" />
            <g transform="translate(232 314) rotate(25)" stroke="#211121" strokeWidth="6" strokeLinejoin="round">
                <path d="M-30 20c-20 22-13 41 5 53 22 16 52 8 53 32 4 17-18 23-38 19 13 14 48 9 55-16 7-38-26-41-47-50-13-6-16-19-8-29z" fill="#a6e5df" />
                <ellipse rx="41" ry="48" fill="#e9fbdf" />
                <path d="M-35 11c13 25 49 27 66-1-6 24-32 34-52 25-9-5-14-13-14-24z" fill="#96cabf" stroke="none"/>
                <path d="M-22-19c2-11 11-17 19-17" fill="none" stroke="#fff8e9" strokeWidth="6" strokeLinecap="round"/>
            </g>
        </svg>
    );
}

export const MainMenuScreen: React.FC = () => {
    const startGame = useStore(s => s.startGame);
    const setStatus = useStore(s => s.setStatus);
    const setShowPopups = useStore(s => s.setShowPopups);
    const zenMode = useStore(s => s.zenMode);
    const setZenMode = useStore(s => s.setZenMode);
    const [qualitySelection, setQualitySelection] = useState('auto');

    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
    useEffect(() => {
        const performanceManager = getPerformanceManager();
        const syncSelection = () => {
            setQualitySelection(performanceManager.getQualityMode() === 'manual'
                ? String(performanceManager.getCurrentQuality())
                : 'auto');
        };
        syncSelection();
        window.addEventListener('tolove:quality-changed', syncSelection);
        return () => window.removeEventListener('tolove:quality-changed', syncSelection);
    }, []);

    const handleQualityChange = (value: string) => {
        const performanceManager = getPerformanceManager();
        if (value === 'auto') {
            performanceManager.setAutomaticQuality();
            setQualitySelection('auto');
            return;
        }
        const quality = Number(value) as QualityLevel;
        performanceManager.setManualQuality(quality);
        setQualitySelection(value);
    };

    return (
        <main className="comic-cover-shell" data-testid="comic-cover">
            <div className="comic-cover" aria-labelledby="comic-cover-title">
                <div className="comic-cover-art">
                    <CoverArt />
                    <span className="comic-cover-issue">АРКАДА · № 01</span>
                    <h1 id="comic-cover-title" tabIndex={-1} ref={heading} aria-label="ToLOVERunner"><span>ToLOVE</span><span>Runner</span></h1>
                    <div className="comic-cover-tag"><Flag size={15} aria-hidden="true" /> КЛАСИКА · 3 КМ / ENDLESS</div>
                </div>
                <div className="comic-cover-deck">
                    <p className="comic-cover-logline">Класика на 3 км або нескінченний забіг.<br />Один дуже дивний фініш.</p>
                    <p className="comic-cover-swipe"><span className="comic-cover-touch">Свайпи: смуга, стрибок і підкат.</span><span className="comic-cover-keys">Стрілки: рух · Shift: ривок · Esc: пауза</span></p>
                    <button type="button" data-testid="start-button" className="comic-cover-play" onClick={() => startGame(GameMode.CLASSIC_3KM)}>
                        <Play size={20} fill="currentColor" aria-hidden="true" /> Почати забіг
                    </button>
                    <div className="comic-cover-secondary">
                        <button type="button" data-testid="endless-button" onClick={() => startGame(GameMode.ENDLESS)}>
                            <Play size={16} fill="currentColor" aria-hidden="true" /> Нескінченний забіг
                        </button>
                        <button type="button" data-testid="shop-button" onClick={() => setStatus(GameStatus.SHOP)}>
                            <FlaskConical size={16} aria-hidden="true" /> Лабораторія
                        </button>
                        <button type="button" aria-label="Без інтерфейсу" aria-pressed={zenMode}
                            title="Приховує рахунок і репліки. Пауза й ривок залишаються."
                            onClick={() => { setZenMode(!zenMode); setShowPopups(zenMode); }}>
                            <Eye size={17} aria-hidden="true" /> {zenMode ? 'З інтерфейсом' : 'Без інтерфейсу'}
                        </button>
                    </div>
                    <label className="comic-cover-quality">
                        <span>Якість графіки</span>
                        <select
                            data-testid="graphics-quality-select"
                            aria-label="Якість графіки"
                            value={qualitySelection}
                            onChange={event => handleQualityChange(event.currentTarget.value)}
                        >
                            <option value="auto">Автоматично</option>
                            <option value={String(QualityLevel.LOW)}>Низька</option>
                            <option value={String(QualityLevel.MEDIUM)}>Середня</option>
                            <option value={String(QualityLevel.HIGH)}>Висока</option>
                            <option value={String(QualityLevel.ULTRA)}>Ультра</option>
                        </select>
                    </label>
                </div>
            </div>
        </main>
    );
};
