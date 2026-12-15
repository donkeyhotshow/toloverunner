import React from 'react';
import { Zap } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';

export const ComicLeftPanel: React.FC = () => {
    const playing = useStore(s => s.status === GameStatus.PLAYING && s.lives > 0);
    const tenths = useStore(s => Math.ceil(s.dashCooldown * 10));
    if (!playing) return null;
    const ready = tenths <= 0;

    return (
        <button type="button" aria-label="Ривок (Shift)" aria-disabled={!ready}
            data-testid="dash-button" className="strip-dash strip-paper" data-ready={ready}
            onClick={() => { if (ready) useStore.getState().dash(); }}>
            <Zap size={18} fill={ready ? 'currentColor' : 'none'} aria-hidden="true" />
            <span>{ready ? 'Ривок' : `${(tenths / 10).toFixed(1)} с`}</span>
        </button>
    );
};
