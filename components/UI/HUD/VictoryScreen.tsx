import { useEffect, useRef } from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { useStore } from '../../../store';
import { eventBus } from '../../../utils/eventBus';
import { BestDistance } from './BestDistance';
import { FinishStrip } from '../ComicHUD/FinishStrip';
import { RunMenuPanel, RunMenuStats } from './RunMenuPanel';

export function VictoryScreen() {
    const resetGame = useStore(s => s.resetGame);
    const restartGame = useStore(s => s.restartGame);
    const score = useStore(s => s.score ?? 0);
    const distance = useStore(s => s.distance ?? 0);
    const genes = useStore(s => s.runGenes ?? 0);
    const played = useRef(false);
    useEffect(() => {
        if (played.current) return;
        played.current = true;
        eventBus.emit('system:play-sound', { sound: 'win', volume: .7 });
    }, []);
    return <RunMenuPanel testId="victory-screen" title="Перемога!" kicker="Фініш" accent="gold"
        subtitle="Яйцеклітина: «О. Це ти?»" decoration={<FinishStrip />}>
        <RunMenuStats items={[['Підсумковий рахунок', score], ['Дистанція', distance, ' м'], ['Гени', genes]]} />
        <BestDistance />
        <div className="run-menu-actions">
            <button type="button" className="run-menu-button" data-tone="primary" onClick={restartGame}>
                <RotateCcw size={18} aria-hidden="true" /> Ще один забіг
            </button>
            <button type="button" className="run-menu-button" onClick={resetGame}>
                <Home size={18} aria-hidden="true" /> До меню
            </button>
        </div>
    </RunMenuPanel>;
}
