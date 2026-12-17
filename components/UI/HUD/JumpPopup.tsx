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
        <>
            <div className="absolute left-[15%] top-[40%] pointer-events-none z-[75] animate-fly-fast rounded-md border-[3px] border-[#1B1020] bg-[#F7D44A] px-2 py-1 font-comic text-3xl font-black tracking-wide text-[#241426] shadow-[4px_4px_0_#1B1020] sm:text-5xl md:text-6xl">
                СТРИБОК!
            </div>
            <div className="absolute right-[15%] top-[40%] pointer-events-none z-[75] animate-fly-fast rounded-md border-[3px] border-[#1B1020] bg-[#F7D44A] px-2 py-1 font-comic text-3xl font-black tracking-wide text-[#241426] shadow-[4px_4px_0_#1B1020] sm:text-5xl md:text-6xl">
                СТРИБОК!
            </div>
        </>
    );
};
