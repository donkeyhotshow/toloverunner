import { describe, expect, it } from 'vitest';

describe('multiplayer feature flag', () => {
  it('is disabled by default in test and production-like builds', async () => {
    const { MULTIPLAYER_ENABLED } = await import('../../store/multiplayerFeature');
    expect(MULTIPLAYER_ENABLED).toBe(false);
  });
});
