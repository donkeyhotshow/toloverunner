import { useEffect, useState } from 'react';
import { LocalLeaderboard } from '../../../src/leaderboard/LocalLeaderboard';
import type { LeaderboardEntry } from '../../../src/leaderboard/interfaces';

export function LocalLeaderboardPanel() {
    const [entries, setEntries] = useState<readonly LeaderboardEntry[]>([]);

    useEffect(() => {
        const refresh = () => setEntries(new LocalLeaderboard().getTopN(3));
        refresh();
        window.addEventListener('tolove:leaderboard-updated', refresh);
        window.addEventListener('storage', refresh);
        return () => {
            window.removeEventListener('tolove:leaderboard-updated', refresh);
            window.removeEventListener('storage', refresh);
        };
    }, []);

    return <section className="run-menu-leaderboard" aria-label="Три найкращі результати">
        <h3 className="run-menu-leaderboard-title">Топ-3 забігів</h3>
        {entries.length === 0 ? <p className="run-menu-leaderboard-empty">Поки немає збережених результатів.</p> :
            <ol className="run-menu-leaderboard-list">
                {entries.map((entry, index) => <li key={entry.achievedAt + '-' + index}>
                    <span className="run-menu-leaderboard-rank">{index + 1}</span>
                    <span className="run-menu-leaderboard-name">{entry.playerName}</span>
                    <strong>{Math.floor(entry.score).toLocaleString('uk-UA')}</strong>
                    <small>{Math.floor(entry.distance).toLocaleString('uk-UA')} м</small>
                </li>)}
            </ol>}
    </section>;
}
