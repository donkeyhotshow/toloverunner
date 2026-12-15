/** @license SPDX-License-Identifier: Apache-2.0 */
import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Zap } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { introLessonAt, INTRO_END } from '../../System/IntroCourse';

const STORAGE_KEY = 'tolove_tutorial_seen_v3';
const icons = { jump: ArrowUp, slide: ArrowDown, dodge: ArrowLeftRight, knockout: Zap };

function hasSeen() {
    try { return localStorage.getItem(STORAGE_KEY) === '1'; }
    catch { return false; }
}

export const TutorialHint: React.FC = () => {
    const playing = useStore(s => s.status === GameStatus.PLAYING);
    const proc = useStore(s => s.procGen);
    const run = useStore(s => s.sessionStartTime);
    const distance = useStore(s => Math.floor(s.distance));
    const [seen, setSeen] = useState(hasSeen);

    useEffect(() => {
        if (distance < INTRO_END || seen || !playing) return;
        const done = window.setTimeout(() => {
            try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* private browsing */ }
            setSeen(true);
        }, 0);
        return () => window.clearTimeout(done);
    }, [distance, playing, seen]);

    if (!playing || seen || run === 0) return null;
    const lesson = introLessonAt(distance);
    const Icon = lesson ? icons[lesson.kind] : ArrowLeftRight;
    const side = lesson ? proc.introLessonLane(lesson.at, lesson.lane) : 0;
    if (!lesson && distance >= 8) return null;

    return (
        <div className="course-hint strip-paper" data-testid="course-hint" data-lesson={lesson?.kind ?? 'move'}
            style={{ '--lesson-color': lesson?.color ?? '#ffe3b7' } as React.CSSProperties}>
            <span className="course-hint-icon"><Icon size={20} strokeWidth={2.6} aria-hidden="true" /></span>
            <div>
                <strong>{lesson?.title ?? 'Тримай смугу'}</strong>
                {side !== 0 && <span className="course-hint-side">{side < 0 ? 'Перешкода ліворуч' : 'Перешкода праворуч'}</span>}
                <small className="course-hint-touch">{lesson?.touch ?? 'Свайп або кнопки ← →'}</small>
                <small className="course-hint-keys">{lesson?.keys ?? '← → або A / D'}</small>
            </div>
        </div>
    );
};
