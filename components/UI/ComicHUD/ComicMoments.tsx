import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../store';
import { eventBus } from '../../../utils/eventBus';
import { GameStatus } from '../../../types';

const CALLOUT_MS = 820;
const PERFECT_TOAST_COOLDOWN_SECONDS = 3.5;
type Kind = 'aside' | 'timing' | 'impact' | 'record';
const priority: Record<Kind, number> = { aside: 0, timing: 1, impact: 2, record: 3 };

const jokes = {
    dash: [
        'Турбо на одній мітохондрії.',
        'Де тут обмеження швидкості?',
        'Зараз буде біохімічний форсаж!',
        'Гальма? Не чув про такі.',
    ],
    graze: [
        'Це був поцілунок чи попередження?',
        'Вірус промахнувся. Не кажіть йому.',
        'На волосинку від катастрофи!',
        'Ще один такий маневр — і в титри.',
    ],
    shield: [
        'Антитіла оформили страховку.',
        'Броня. Стильна, між іншим.',
        'Імунітет сьогодні на зміні.',
        'Спробуйте пробити цей аргумент.',
    ],
    magnet: [
        'Гени, йдіть до тата.',
        'О, тяжіння взаємне.',
        'Колекція сама себе не збере.',
        'Магнітний характер — це сила.',
    ],
} as const;

const eventLines = {
    obstacle_wave: [
        'Хвиля перешкод!',
        'Зміни смугу!',
        'Увага: перешкоди!',
    ],
    perfect_zone: [
        'Ідеальна зона!',
        'Точність — це бонус!',
        'Чистий маршрут!',
    ],
    combo_multiplier: [
        'Комбо активне!',
        'Множник зростає!',
        'Тримай серію!',
    ],
    speed_boost: [
        'Нітро активовано!',
        'Швидкість зростає!',
        'Форсаж!',
    ],
    coin_rain: [
        'Генетичний дощ!',
        'Збирай усе!',
        'Ресурси на маршруті!',
    ],
} as const;

export function ComicMoments() {
    const sequence = useRef(0);
    const [item, setItem] = useState<{ key: number; kind: Kind; text: string } | null>(null);

    useEffect(() => {
        let lastAside = -Infinity;
        let lastPerfectToastAt = -Infinity;
        let current: Kind | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const nextLine = (lines: readonly string[]) => lines[sequence.current % lines.length] ?? lines[0] ?? '';
        const show = (kind: Kind, text: string) => {
            // Never render an empty speech bubble.
            if (!text.trim()) return false;
            if (current && priority[kind] <= priority[current]) return false;
            current = kind;
            setItem({ key: ++sequence.current, kind, text });
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => { current = null; setItem(null); }, CALLOUT_MS);
            return true;
        };
        const aside = (kind: keyof typeof jokes) => {
            const { gameClock, lives, showPopups } = useStore.getState();
            if (!showPopups || lives <= 0 || gameClock < 1 || gameClock - lastAside < 5) return;
            if (show('aside', nextLine(jokes[kind]))) lastAside = gameClock;
        };

        const unsub = [
            eventBus.on('player:dash', () => aside('dash')),
            eventBus.on('player:graze', () => aside('graze')),
            eventBus.on('player:collect', ({ type }) => {
                if (type === 'magnet' || type === 'shield') aside(type);
            }),
            eventBus.on('player:perfect', ({ bonus }) => {
                const { showPopups, gameClock } = useStore.getState();
                if (!showPopups || bonus <= 0 || gameClock - lastPerfectToastAt < PERFECT_TOAST_COOLDOWN_SECONDS) return;
                lastPerfectToastAt = gameClock;
                show('timing', `Вчасно! +${bonus}`);
            }),
            eventBus.on('game:dynamic-event', ({ type, intensity }) => {
                if (!useStore.getState().showPopups) return;
                const lines = eventLines[type as keyof typeof eventLines];
                if (!lines) return;
                const base = nextLine(lines);
                const suffix = type === 'perfect_zone'
                    ? ` · +${50 + Math.round(50 * intensity)} до бонусу`
                    : type === 'combo_multiplier'
                        ? ` · ×${Math.min(2.5, 1.5 + intensity).toFixed(1)}`
                        : '';
                show('timing', base + suffix);
            }),
            eventBus.on('player:slide-knockout', ({ points }) => {
                if (useStore.getState().showPopups) show('impact', `Шмяк! · Збито! +${points}`);
            }),
            eventBus.on('player:hit', ({ lives }) => {
                if (lives > 0 && useStore.getState().showPopups) show('impact', 'Бац! −1 життя');
            }),
            useStore.subscribe((s, prev) => {
                if (s.status === GameStatus.PLAYING && s.previousBestRunDistance > 0 &&
                    Math.floor(s.distance) > s.previousBestRunDistance &&
                    Math.floor(prev.distance) <= s.previousBestRunDistance) {
                    show('record', 'Новий рекорд!');
                }
            }),
        ];

        return () => {
            unsub.forEach(fn => fn());
            if (timer) clearTimeout(timer);
        };
    }, []);

    if (!item) return null;
    return (
        <div className="strip-callout-slot" role="status" aria-live="polite" aria-atomic="true"
            data-testid="comic-context-panel" style={{ pointerEvents: 'none' }}>
            <div key={item.key} className="strip-quip strip-paper"
                data-testid="comic-quip" data-kind={item.kind}>
                {item.text}
            </div>
        </div>
    );
}
