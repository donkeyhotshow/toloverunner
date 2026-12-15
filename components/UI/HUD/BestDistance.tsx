import { useStore } from '../../../store';

export function BestDistance() {
    const best = useStore(s => s.stats.bestRunDistance);
    const previous = useStore(s => s.previousBestRunDistance);
    if (best < 1 || best <= previous) return null;
    return (
        <p className="strip-distance-best" data-testid="distance-record">
            Новий рекорд · {best.toLocaleString('uk-UA')} м
        </p>
    );
}
