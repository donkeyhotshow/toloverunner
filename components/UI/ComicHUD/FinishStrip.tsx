import React from 'react';

const paperColors = ['#ffc86b', '#91efd0', '#f98087', '#decaff'];

export const FinishStrip: React.FC = () => (
    <div className="strip-finish-frame" aria-hidden="true" data-testid="finish-strip">
        <div className="strip-finish-tape" />
        <div className="strip-finish-tape" />
        {Array.from({ length: 14 }, (_, i) => {
            const angle = Math.PI * 2 * i / 14;
            const radius = 90 + i % 4 * 23;
            return <i className="strip-confetti" key={i} style={{
                background: paperColors[i % paperColors.length],
                '--confetti-x': `${Math.cos(angle) * radius}px`,
                '--confetti-y': `${Math.sin(angle) * radius - 22}px`,
                '--confetti-turn': `${(i % 2 ? -1 : 1) * (110 + i * 28)}deg`,
            } as React.CSSProperties} />;
        })}
    </div>
);
