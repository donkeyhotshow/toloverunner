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
            <div className="rounded-md border-[3px] border-[#211329] bg-[#FFE08A] px-3 py-2 text-center text-[#28152F] shadow-[4px_4px_0_#120817]">
                <div className="font-comic text-[10px] font-black uppercase tracking-[0.12em]">Вчасно!</div>
                <div className="font-comic text-xl font-black leading-none tabular-nums">+{displayBonus}</div>
            </div>
        </div>
    );
};
