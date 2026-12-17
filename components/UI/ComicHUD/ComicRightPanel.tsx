import React from 'react';
import { useStore } from '../../../store';

export const ComicRightPanel: React.FC = () => {
    const combo = useStore(s => s.combo);
    if (combo < 2) return null;
    return <div className="strip-combo strip-paper" data-testid="comic-combo">
        <strong key={combo}>{combo.toLocaleString('uk-UA')} комбо</strong>
    </div>;
};
