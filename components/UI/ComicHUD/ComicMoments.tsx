import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../store';
import { eventBus } from '../../../utils/eventBus';
import { GameStatus } from '../../../types';

const CALLOUT_MS = 1200;
type Kind = 'aside' | 'timing' | 'impact' | 'record';
const priority: Record<Kind, number> = { aside: 0, timing: 1, impact: 2, record: 3 };
const jokes = {
    dash: ['Турбо на одній мітохондрії.', 'Де тут обмеження швидкості?'],
    graze: ['Це був поцілунок чи попередження?', 'Вірус промахнувся. Не кажіть йому.'],
    shield: ['Антитіла оформили страховку.', 'Броня. Стильна, між іншим.'],
    magnet: ['Гени, йдіть до тата.', 'О, тяжіння взаємне.'],
} as const;

export function ComicMoments() {
    const sequence = useRef(0);
    const [item, setItem] = useState<{ key: number; kind: Kind; text: string } | null>(null);

    useEffect(() => {
        let lastAside = -Infinity;
        let current: Kind | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const show = (kind: Kind, text: string) => {
            if (current && priority[kind] <= priority[current]) return false;
            current = kind;
            setItem({ key: ++sequence.current, kind, text });
            clearTimeout(timer);
            timer = setTimeout(() => { current = null; setItem(null); }, CALLOUT_MS);
            return true;
        };
        const aside = (kind: keyof typeof jokes) => {
            const { gameClock, lives, showPopups } = useStore.getState();
            if (!showPopups || lives <= 0 || gameClock < 1 || gameClock - lastAside < 5) return;
            const lines = jokes[kind];
            if (show('aside', lines[sequence.current % lines.length] ?? lines[0])) lastAside = gameClock;
        };
        const unsub = [
            eventBus.on('player:dash', () => aside('dash')),
            eventBus.on('player:graze', () => aside('graze')),
            eventBus.on('player:collect', ({ type }) => {
                if (type === 'magnet' || type === 'shield') aside(type);
            }),
            eventBus.on('player:perfect', ({ bonus }) => {
                if (useStore.getState().showPopups && bonus > 0) show('timing', `Вчасно! +${bonus}`);
            }),
            eventBus.on('game:dynamic-event', ({ type, intensity }) => {
                if (!useStore.getState().showPopups) return;
                const messages: Partial<Record<typeof type, string>> = {
                    obstacle_wave: 'Хвиля перешкод! Тримай смугу!',
                    perfect_zone: `Зона ідеального збору! +${50 + Math.round(50 * intensity)} до бонусу`,
                    combo_multiplier: `Комбо-бонус активний! ×${Math.min(2.5, 1.5 + intensity).toFixed(1)}`,
                };
                const message = messages[type];
                if (message) show('timing', message);
            }),
            eventBus.on('player:slide-knockout', ({ points }) => {
                if (useStore.getState().showPopups) show('impact', `Шмяк! · Збито! +${points}`);
            }),
            eventBus.on('player:hit', ({ lives }) => {
                if (lives > 0) show('impact', 'Бац! −1 життя');
            }),
            useStore.subscribe((s, prev) => {
                if (s.status === GameStatus.PLAYING && s.previousBestRunDistance > 0 &&
                    Math.floor(s.distance) > s.previousBestRunDistance &&
                    Math.floor(prev.distance) <= s.previousBestRunDistance) {
                    show('record', 'Новий рекорд!');
                }
            }),
        ];
        return () => { unsub.forEach(fn => fn()); clearTimeout(timer); };
    }, []);

    if (!item) return null;
    return (
        <div className="strip-callout-slot">
            <div key={item.key} className="strip-quip strip-paper"
                data-testid="comic-quip" data-kind={item.kind}>
                {item.text}
            </div>
        </div>
    );
}
