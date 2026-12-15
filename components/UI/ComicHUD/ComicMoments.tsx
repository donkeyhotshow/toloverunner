import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../store';
import { eventBus } from '../../../utils/eventBus';
import { GameStatus } from '../../../types';

const jokes = {
    dash: ['Турбо на одній мітохондрії.', 'Де тут обмеження швидкості?'],
    boost: ['Мам, я на хвилинку!', 'Трохи швидше, ніж планувалось.'],
    graze: ['Це був поцілунок чи попередження?', 'Вірус промахнувся. Не кажіть йому.'],
    shield: ['Антитіла оформили страховку.', 'Броня. Стильна, між іншим.'],
    magnet: ['Гени, йдіть до тата.', 'О, тяжіння взаємне.'],
    chain: ['І це все без коліс!', 'Мікробіом, розступись!'],
} as const;

const impactLines = ['Вірус не вибачився.', 'Імунітет не оцінив маневр.', 'Контакт встановлено. На жаль.'] as const;

export const ComicMoments: React.FC = () => {
    const popups = useStore(s => s.showPopups);
    const playing = useStore(s => s.status === GameStatus.PLAYING);
    const run = useStore(s => s.sessionStartTime);
    const [line, setLine] = useState<{ text: string, key: number } | null>(null);
    const [hit, setHit] = useState<{ text: string, key: number, fatal: boolean } | null>(null);
    const sequence = useRef(0);

    useEffect(() => {
        let lastLineAt = -Infinity;
        let lineTimer: ReturnType<typeof setTimeout> | undefined;
        let hitTimer: ReturnType<typeof setTimeout> | undefined;
        let hitCount = 0;
        let lastComboBand = 0;
        let announcedRecord = false;
        setLine(null);
        setHit(null);
        const show = (kind: keyof typeof jokes) => {
            const s = useStore.getState();
            if (!popups || s.status !== GameStatus.PLAYING || s.lives <= 0 || s.gameClock < 1 ||
                s.gameClock - lastLineAt < 5) return;
            lastLineAt = s.gameClock;
            const options = jokes[kind];
            const key = ++sequence.current;
            setLine({ key, text: options[key % options.length] ?? options[0] });
            clearTimeout(lineTimer);
            lineTimer = setTimeout(() => setLine(null), 1900);
        };
        const unsub = [
            eventBus.on('player:dash', () => show('dash')),
            eventBus.on('player:boost', () => show('boost')),
            eventBus.on('player:slide-knockout', ({ points }) => {
                if (!popups) return;
                const key = ++sequence.current;
                lastLineAt = useStore.getState().gameClock;
                setLine({ key, text: `ШМЯК! · Збито! +${points}` });
                clearTimeout(lineTimer);
                lineTimer = setTimeout(() => setLine(null), 1900);
            }),
            eventBus.on('player:graze', () => show('graze')),
            eventBus.on('player:collect', ({ type }) => {
                if (type === 'shield' || type === 'magnet') show(type);
            }),
            eventBus.on('player:hit', ({ lives }) => {
                const key = ++sequence.current;
                lastLineAt = useStore.getState().gameClock;
                setLine(null);
                clearTimeout(hitTimer);
                setHit({ key, fatal: lives === 0, text: impactLines[hitCount++ % impactLines.length] ?? impactLines[0] });
                hitTimer = setTimeout(() => setHit(null), lives === 0 ? 950 : 760);
            }),
            useStore.subscribe((s, p) => {
                if (s.status !== GameStatus.PLAYING) {
                    if (p.status === GameStatus.PLAYING) { setLine(null); setHit(null); }
                    return;
                }
                if (!announcedRecord && s.previousBestRunDistance > 0 &&
                    Math.floor(s.distance) > s.previousBestRunDistance &&
                    Math.floor(p.distance) <= s.previousBestRunDistance) {
                    announcedRecord = true;
                    lastLineAt = s.gameClock;
                    setLine({ key: ++sequence.current, text: 'Новий рекорд!' });
                    clearTimeout(lineTimer);
                    lineTimer = setTimeout(() => setLine(null), 2200);
                }
                const band = Math.floor(s.combo / 5);
                if (band > lastComboBand) show('chain');
                lastComboBand = band;
            }),
        ];
        return () => { unsub.forEach(fn => fn()); clearTimeout(lineTimer); clearTimeout(hitTimer); };
    }, [popups, run]);

    if (!playing) return null;
    return (
        <>
            {line && <div key={line.key} className="strip-quip strip-paper" data-testid="comic-quip">{line.text}</div>}
            {hit && (
                <div key={hit.key} className="strip-impact" data-testid="comic-impact" data-fatal={hit.fatal}>
                    <svg viewBox="0 0 260 140" aria-hidden="true">
                        <path d="M8 48 51 46 34 10 83 30 101 2 125 24 158 8 174 34 227 15 218 49 255 58 231 83 247 115 193 103 175 138 143 115 109 136 85 110 34 126 42 93 4 82 24 64Z"/>
                    </svg>
                    <strong>БАЦ!</strong>
                    {popups && <span>{hit.text}</span>}
                </div>
            )}
        </>
    );
};
