import { createStore } from 'zustand/vanilla';
import { describe, expect, it, vi } from 'vitest';
import { subscribeToStatus } from '../../store/statusSubscription';

describe('subscribeToStatus', () => {
    it('fires only when the selected status changes and provides previous status', () => {
        const store = createStore<{ status: string; distance: number }>()(() => ({
            status: 'MENU',
            distance: 0,
        }));
        const onStatusChange = vi.fn();
        const unsubscribe = subscribeToStatus(store, state => state.status, onStatusChange);

        store.setState({ distance: 10 });
        expect(onStatusChange).not.toHaveBeenCalled();

        store.setState({ status: 'PLAYING' });
        expect(onStatusChange).toHaveBeenCalledOnce();
        expect(onStatusChange).toHaveBeenLastCalledWith('PLAYING', 'MENU');

        store.setState({ status: 'PAUSED' });
        expect(onStatusChange).toHaveBeenCalledTimes(2);
        expect(onStatusChange).toHaveBeenLastCalledWith('PAUSED', 'PLAYING');

        unsubscribe();
        store.setState({ status: 'MENU' });
        expect(onStatusChange).toHaveBeenCalledTimes(2);
    });
});
