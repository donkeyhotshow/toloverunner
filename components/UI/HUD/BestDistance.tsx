import { useStore } from '../../../store';
import { GameMode } from '../../../types';

export function BestDistance() {
    const mode = useStore(s => s.gameMode);
    const best = useStore(s => mode === GameMode.ENDLESS
        ? (s.stats.endlessBestRunDistance ?? 0)
        : (s.stats.classicBestRunDistance ?? s.stats.bestRunDistance));
    const previous = useStore(s => s.previousBestRunDistance);
    if (best < 1 || best <= previous) return null;
    return (
        <p className="strip-distance-best" data-testid="distance-record">
            Новий рекорд · {best.toLocaleString('uk-UA')} м
        </p>
    );
}
