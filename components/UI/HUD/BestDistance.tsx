import { useStore } from '../../../store';

export function BestDistance() {
    const best = useStore(s => s.stats.bestRunDistance);
    const previous = useStore(s => s.previousBestRunDistance);
    if (best < 1) return null;
    return (
        <p className="strip-distance-best" data-testid="distance-record">
            {best > previous ? 'Новий рекорд' : 'Найкраща дистанція'} · {best.toLocaleString('uk-UA')} м
        </p>
    );
}
