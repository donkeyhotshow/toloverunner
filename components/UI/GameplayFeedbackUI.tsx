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
    const seconds = { shield, magnet, speed };
    return (
        <div className="strip-powerups" data-testid="powerup-stack" role="group" aria-label="Активні бонуси">
            {bonuses.map(({ id, name, Icon, tone }) => seconds[id] > 0 && (
                <span key={id} className="strip-powerup strip-paper" data-tone={tone} data-testid={`powerup-${id}`}
                    role="img" aria-label={`${name}: ${seconds[id]} с`}>
                    <Icon size={15} strokeWidth={2.5} aria-hidden="true" />
                    <span>{seconds[id]} с</span>
                </span>
            ))}
        </div>
    );
}
