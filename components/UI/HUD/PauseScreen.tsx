import { unifiedAudio } from '../../../core/audio/UnifiedAudioManager';
import { Play, Home } from 'lucide-react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';
import { RunMenuPanel } from './RunMenuPanel';

export function PauseScreen() {
    const setStatus = useStore(s => s.setStatus);
    const resetGame = useStore(s => s.resetGame);
    const handleResume = () => {
        void unifiedAudio.init();
        setStatus(GameStatus.PLAYING);
    };

    return <RunMenuPanel testId="pause-screen" title="Пауза" kicker="Перепочинок" accent="violet"
        subtitle="Клітини зачекають.">
        <div className="run-menu-actions">
            <button type="button" className="run-menu-button" data-tone="primary" data-testid="resume-button" onClick={handleResume}>
                <Play size={19} fill="currentColor" aria-hidden="true" /> Продовжити
            </button>
            <button type="button" className="run-menu-button" onClick={resetGame}>
                <Home size={18} aria-hidden="true" /> До меню
            </button>
        </div>
    </RunMenuPanel>;
}
