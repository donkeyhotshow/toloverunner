import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '../../../store';
import type { GameState } from '../../../store/storeTypes';
import { eventBus } from '../../../utils/eventBus';

// Selectors
const selectPerfectTimingBonus = (state: GameState) => state.perfectTimingBonus;

export const PerfectTimingIndicator: React.FC = () => {
    const perfectTimingBonus = useStore(selectPerfectTimingBonus);
    const [isVisible, setIsVisible] = useState(false);
    const prevBonus = useRef(0);

    const [displayBonus, setDisplayBonus] = useState(0);

    useEffect(() => {
        if (perfectTimingBonus > 0) {
            prevBonus.current = perfectTimingBonus;
            const id = setTimeout(() => {
                setDisplayBonus(perfectTimingBonus);
                setIsVisible(true);
            }, 0);
            eventBus.emit('particle:burst', {
                position: [-3, 3, 0],
                color: '#FFD700',
                type: 'powerup',
                count: 40
            });
            const t = setTimeout(() => setIsVisible(false), 2500);
            return () => {
                clearTimeout(id);
                clearTimeout(t);
            };
        }
        return undefined;
    }, [perfectTimingBonus]);

    const showPopups = useStore(s => s.showPopups);
    const zenMode = useStore(s => s.zenMode);

    if (!isVisible || !showPopups || zenMode) return null;


    return (
        <div className="absolute top-[8.15rem] left-2 sm:left-4 z-50 pointer-events-none animate-bounce-impulse">
            <div className="rounded-lg border-2 border-black bg-[#ffda74] px-2 py-1 text-center text-[#2b1730] shadow-[2px_3px_0_#120817]">
                <div className="text-[9px] font-black uppercase tracking-wide">Вчасно!</div>
                <div className="text-lg font-black leading-none">+{displayBonus}</div>
            </div>
        </div>
    );
};
