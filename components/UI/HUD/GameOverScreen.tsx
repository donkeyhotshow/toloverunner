import { useEffect, useRef } from 'react';
import { RotateCcw, Home, Gem } from 'lucide-react';
import { useStore } from '../../../store';
import { BestDistance } from './BestDistance';
import { LocalLeaderboardPanel } from './LocalLeaderboardPanel';
import { RunMenuPanel, RunMenuStats } from './RunMenuPanel';

export function GameOverScreen() {
    const restartGame = useStore(s => s.restartGame);
    const resetGame = useStore(s => s.resetGame);
    const distance = useStore(s => s.distance ?? 0);
    const score = useStore(s => s.score ?? 0);
    const genes = useStore(s => s.runGenes ?? 0);
    const maxCombo = useStore(s => s.maxCombo ?? 0);
    const timePlayed = useStore(s => s.timePlayed);
    const endGameSession = useStore(s => s.endGameSession);
    const gems = useStore(s => s.gems ?? 0);
    const runRevives = useStore(s => s.runRevives ?? 0);
    const maxRevives = useStore(s => s.maxRevives ?? 1);
    const revive = useStore(s => s.revive);
    const hasRecorded = useRef(false);

    useEffect(() => {
        if (hasRecorded.current) return;
        hasRecorded.current = true;
        endGameSession(score, Math.round(timePlayed * 1000));
    }, [score, timePlayed, endGameSession]);

    return <RunMenuPanel testId="game-over" title="Забіг завершено" kicker="БАЦ!" accent="rose"
        subtitle="Не той поворот. Буває навіть у клітин.">
        <RunMenuStats items={[["Рахунок", score], ["Дистанція", distance, " м"], ["Гени", genes], ["Найкраще комбо", maxCombo]]} />
        <BestDistance />
        <LocalLeaderboardPanel />
        <div className="run-menu-actions">
            {(gems > 0 || runRevives >= maxRevives) && <button type="button" className="run-menu-button" data-tone="gold" data-testid="revive-button"
                disabled={gems < 1 || runRevives >= maxRevives} onClick={() => revive()}>
                <Gem size={18} aria-hidden="true" /> {runRevives >= maxRevives ? 'Відновлення використано' : 'Відновитись · 1 кристал'}
            </button>}
            <button type="button" className="run-menu-button" data-tone="primary" data-testid="retry-button" onClick={restartGame}>
                <RotateCcw size={18} aria-hidden="true" /> Ще один забіг
            </button>
            <button type="button" className="run-menu-button" onClick={resetGame}>
                <Home size={18} aria-hidden="true" /> До меню
            </button>
        </div>
    </RunMenuPanel>;
}
