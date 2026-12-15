import React from 'react';
import { Zap } from 'lucide-react';
import { useStore } from '../../../store';
import { DASH_RECHARGE_SECONDS } from '../../../constants';
import { GameStatus } from '../../../types';

export const ComicLeftPanel: React.FC = () => {
    const playing = useStore(s => s.status === GameStatus.PLAYING && s.lives > 0);
    const tenths = useStore(s => Math.ceil(s.dashCooldown * 10));
    if (!playing) return null;
    const ready = tenths <= 0;
    const charge = Math.max(0, 1 - tenths / (DASH_RECHARGE_SECONDS * 10));

    return (
        <button type="button" aria-label={ready ? "Ривок: готовий" : `Ривок: перезарядка ${(tenths / 10).toLocaleString('uk-UA')} с`} aria-disabled={!ready}
            data-testid="dash-button" className="strip-dash strip-paper" data-ready={ready}
            onClick={() => { if (ready) useStore.getState().dash(); }}>
            <span className="strip-dash-progress" aria-hidden="true"><i style={{ width: `${charge * 100}%` }} /></span>
            <Zap size={18} fill={ready ? 'currentColor' : 'none'} aria-hidden="true" />
            <span className={ready ? 'strip-dash-label' : undefined}>{ready ? 'Ривок' : `${(tenths / 10).toLocaleString('uk-UA')} с`}</span>
        </button>
    );
};
