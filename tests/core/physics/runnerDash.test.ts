import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';

describe('dash uses simulation time', () => {
  const initial = useStore.getState();
  afterEach(() => {
    useStore.setState(initial, true);
    vi.useRealTimers();
  });

  it('stays active during a pause and keeps a short shield after motion ends', () => {
    vi.useFakeTimers();
    useStore.setState({ status: GameStatus.PLAYING, dashCooldown: 0, isDashing: false, invincibilityTimer: 0 });
    useStore.getState().dash();
    useStore.setState({ status: GameStatus.PAUSED });
    vi.advanceTimersByTime(5000);
    expect(useStore.getState().isDashing).toBe(true);
    expect(useStore.getState().dashCooldown).toBe(2);

    useStore.setState({ status: GameStatus.PLAYING });
    const tick = (delta: number) => {
      useStore.getState().updateDashCooldown(delta);
      useStore.getState().updateInvincibilityTimer(delta);
    };
    tick(0.4);
    expect(useStore.getState().isDashing).toBe(false);
    expect(useStore.getState().isInvincible).toBe(true);
    tick(0.14);
    expect(useStore.getState().isInvincible).toBe(false);
  });

  it('accepts another dash inside the real combo window, but not during cooldown', () => {
    useStore.setState({ status: GameStatus.PLAYING, dashCooldown: 0, gameClock: 0, lastDashTime: undefined, isDashing: false });
    useStore.getState().dash();
    useStore.setState({ gameClock: 1 });
    useStore.getState().dash();
    expect(useStore.getState().dashChainCount).toBe(1);
    useStore.getState().updateDashCooldown(2);
    useStore.setState({ gameClock: 2.2 });
    useStore.getState().dash();
    expect(useStore.getState().dashChainCount).toBe(2);
  });
});
