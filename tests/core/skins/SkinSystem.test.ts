import { describe, expect, it } from 'vitest';
import { canPurchaseSkin, isSkinUnlocked, SKIN_CONFIGS, SkinType } from '../../../core/skins/SkinSystem';

describe('restored skin catalogue', () => {
  it('keeps the default skin free and always available', () => {
    expect(SKIN_CONFIGS[SkinType.DEFAULT].cost).toBe(0);
    expect(isSkinUnlocked(SkinType.DEFAULT, 0, [])).toBe(true);
  });

  it('requires both the score threshold and enough gems to purchase', () => {
    expect(canPurchaseSkin(SkinType.RAINBOW, 4999, 100, [])).toBe(false);
    expect(canPurchaseSkin(SkinType.RAINBOW, 5000, 49, [])).toBe(false);
    expect(canPurchaseSkin(SkinType.RAINBOW, 5000, 50, [])).toBe(true);
  });

  it('does not allow repurchasing an owned skin', () => {
    expect(canPurchaseSkin(SkinType.GOLDEN, 10000, 500, [SkinType.GOLDEN])).toBe(false);
    expect(isSkinUnlocked(SkinType.GOLDEN, 10000, [SkinType.GOLDEN])).toBe(true);
  });
});
