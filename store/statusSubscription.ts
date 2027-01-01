import type { StoreApi } from 'zustand/vanilla';

/**
 * Subscribe to a status field using Zustand's standard one-argument listener.
 * Selector subscriptions are only available when subscribeWithSelector is installed.
 */
export function subscribeToStatus<S, T>(
    api: Pick<StoreApi<S>, 'subscribe'>,
    selectStatus: (state: S) => T,
    onStatusChange: (status: T, previousStatus: T) => void
): () => void {
    return api.subscribe((state, previousState) => {
        const status = selectStatus(state);
        const previousStatus = selectStatus(previousState);
        if (status !== previousStatus) {
            onStatusChange(status, previousStatus);
        }
    });
}
