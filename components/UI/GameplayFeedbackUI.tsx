import { FastForward, Magnet, Shield } from 'lucide-react';
import { useStore } from '../../store';

const bonuses = [
    { id: 'shield', name: 'Щит', Icon: Shield, tone: 'blue' },
    { id: 'magnet', name: 'Магніт', Icon: Magnet, tone: 'rose' },
    { id: 'speed', name: 'Прискорення', Icon: FastForward, tone: 'mint' },
] as const;

export function GameplayFeedbackUI() {
    const shield = useStore(s => s.shieldActive ? Math.max(0, Math.ceil(s.shieldTimer)) : 0);
    const magnet = useStore(s => s.magnetActive ? Math.max(0, Math.ceil(s.magnetTimer)) : 0);
    const speed = useStore(s => s.speedBoostActive ? Math.max(0, Math.ceil(s.speedBoostTimer)) : 0);
    const shieldMax = useStore(s => 10 + s.endlessUpgrades.shieldDuration * 1.5);
    const magnetMax = useStore(s => 10 + s.endlessUpgrades.magnetDuration * 1.5);
    const speedMax = useStore(s => Math.min(6, 5 + s.endlessUpgrades.nitroDuration * 0.5));
    const seconds = { shield: Math.ceil(shield), magnet: Math.ceil(magnet), speed: Math.ceil(speed) };
    const progress = { shield: Math.min(1, shield / Math.max(1, shieldMax)), magnet: Math.min(1, magnet / Math.max(1, magnetMax)), speed: Math.min(1, speed / Math.max(1, speedMax)) };
    return (
        <>
        {speed > 0 && <div className="strip-speed-lines" aria-hidden="true" />}
        <div className="strip-powerups" data-testid="powerup-stack" role="group" aria-label="Активні бонуси">
            {bonuses.map(({ id, name, Icon, tone }) => seconds[id] > 0 && (
                <span key={id} className="strip-powerup strip-paper" data-tone={tone} data-testid={`powerup-${id}`}
                    role="img" aria-label={`${name}: ${seconds[id]} с`}>
                    <span className="strip-powerup-glyph" style={{ background: `conic-gradient(currentColor ${progress[id] * 360}deg, rgba(36,19,34,.16) 0deg)` }}>
                        <Icon size={13} strokeWidth={2.6} aria-hidden="true" />
                    </span>
                    <span>{seconds[id]} с</span>
                </span>
            ))}
        </div>
        </>
    );
}
