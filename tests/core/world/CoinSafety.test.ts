import { expect, it } from 'vitest';
import { BiomeType } from '../../../types';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { COIN_HAZARD_BUFFER, COIN_MIN_SPACING } from '../../../components/System/SafeCourse';
import { INTRO_LESSONS } from '../../../components/System/IntroCourse';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { LANE_WIDTH } from '../../../constants';

it('never puts a collectible ring beside either edge of a danger, even across chunk seams', () => {
  for (const seed of ['north', 'tide', 'purple', 'ribs', 'reed']) {
    const p = new ProceduralSystem(seed);
    const hazards: Array<{ z: number, x: number, type: number }> = [];
    const coins: Array<{ z: number, x: number, y: number }> = [];
    p.setCallback(data => {
      for (let i = 0; i < data.length; i += 7) {
        const z = -(data[i + 3] ?? 0);
        const x = data[i + 1] ?? 0;
        if (data[i] === TYPE_MAP_KEYS.COIN) coins.push({ z, x, y: data[i + 2] ?? 0 });
        if ((data[i] ?? -1) >= TYPE_MAP_KEYS.OBSTACLE_JUMP && (data[i] ?? -1) <= TYPE_MAP_KEYS.VERMIS_OSCILLANS) hazards.push({ z, x, type: data[i] ?? -1 });
      }
    });
    for (let at = 0; at < 3200; at += 160) p.requestChunk(-at, 8, 3, BiomeType.FALLOPIAN_TUBE);
    expect(coins.length).toBeGreaterThan(45);
    coins.sort((a,b) => a.z - b.z).forEach((coin, i) => {
      expect(coin.y).toBeGreaterThan(.34);
      // Three playable lanes occupy X=-2, 0, +2 on a six-unit-wide road.
      expect(Math.abs(coin.x)).toBeLessThanOrEqual(LANE_WIDTH + 0.001);
      if (i > 0) expect(coin.z - (coins[i - 1]?.z ?? 0)).toBeGreaterThanOrEqual(COIN_MIN_SPACING - .001);
      for (const obstacle of hazards) {
        const authoredGuide = INTRO_LESSONS.find(l => l.at === obstacle.z && Math.abs(coin.z - l.at) <= 4);
        const safeGuide = authoredGuide?.kind === 'jump' ? coin.y >= 1.17
          : authoredGuide?.kind === 'slide' && coin.y <= .38;
        const safeJumpReward = obstacle.type === TYPE_MAP_KEYS.OBSTACLE_JUMP &&
          coin.y >= 1.1 && Math.abs(coin.z - obstacle.z) <= COIN_HAZARD_BUFFER;
        const safeSlideReward = obstacle.type === TYPE_MAP_KEYS.OBSTACLE_SLIDE &&
          coin.y <= .38 && Math.abs(coin.z - obstacle.z) <= COIN_HAZARD_BUFFER;
        if (!safeGuide && !safeJumpReward && !safeSlideReward) {
          expect(coin.x === obstacle.x && Math.abs(coin.z - obstacle.z) <= COIN_HAZARD_BUFFER,
            JSON.stringify({ coin, obstacle, safeGuide, safeJumpReward, safeSlideReward })).toBe(false);
        }
      }
    });
  }
});
