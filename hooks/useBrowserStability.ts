/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { useStore } from '../store';
import { GameStatus } from '../types';

export const useBrowserStability = () => {
    useEffect(() => {
        // Returning to the tab must not resume the run before the player is ready.
        const pause = () => {
            const { status, setStatus } = useStore.getState();
            if (status === GameStatus.PLAYING) setStatus(GameStatus.PAUSED);
        };
        const onVisibility = () => { if (document.hidden) pause(); };

        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('blur', pause);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('blur', pause);
        };
    }, []);
};
