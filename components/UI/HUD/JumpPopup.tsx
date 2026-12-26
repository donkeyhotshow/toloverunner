import React, { useState, useEffect } from 'react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { eventBus } from '../../../utils/eventBus';

export const JumpPopup: React.FC = () => {
    const [show, setShow] = useState(false);
    const status = useStore(s => s.status);

    useEffect(() => {
        const unsub = eventBus.on('player:jump', () => {
            if (status === GameStatus.PLAYING) {
                setShow(true);
                setTimeout(() => setShow(false), 800);
            }
        });
        return () => unsub();
    }, [status]);

    const zenMode = useStore(s => s.zenMode);

    if (!show || zenMode) return null;

    return (
        <div className="absolute left-1/2 top-[15%] -translate-x-1/2 pointer-events-none z-[75] animate-fly-fast rounded-md border border-[#1B1020] bg-[#F7D44A]/95 px-3 py-1 font-comic text-sm font-black tracking-wide text-[#241426] shadow-[1px_2px_0_#1B1020] sm:text-base">
            СТРИБОК!
        </div>
    );
};
