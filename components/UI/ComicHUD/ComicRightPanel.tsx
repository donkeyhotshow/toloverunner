import React from 'react';
import { useStore } from '../../../store';

export const ComicRightPanel: React.FC = () => {
    const combo = useStore(s => s.combo);
    const multiplier = useStore(s => s.multiplier);
    if (combo < 2) return null;
    return <div className="strip-combo strip-paper" data-testid="comic-combo">
        <strong>{combo.toLocaleString('uk-UA')} комбо</strong>{multiplier > 1 && <small>×{multiplier} до рахунку</small>}
    </div>;
};
