/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { useStore } from '../store';
import { GameStatus } from '../types';

export const usePauseSystem = () => {
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing ||
                (event.target instanceof HTMLElement &&
                    (event.target.isContentEditable || event.target.closest('input, textarea, select')))) return;
            if (event.code !== 'KeyP' && event.code !== 'Escape') return;
            const { status, setStatus } = useStore.getState();
            if (status !== GameStatus.PLAYING && status !== GameStatus.PAUSED) return;
            event.preventDefault();
            if (event.repeat) return;
            setStatus(status === GameStatus.PLAYING ? GameStatus.PAUSED : GameStatus.PLAYING);
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
};
