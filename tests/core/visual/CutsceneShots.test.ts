import { describe, expect, it } from 'vitest';
import { CUTSCENE_SHOTS, writeCutsceneShot } from '../../../core/cutscenes/CutsceneShots';

describe('CutsceneShots', () => {
  it('provides all planned shot modes with safe lens values', () => {
    expect(Object.keys(CUTSCENE_SHOTS)).toHaveLength(8);
    for (const profile of Object.values(CUTSCENE_SHOTS)) {
      expect(profile.y).toBeGreaterThan(0);
      expect(profile.fov).toBeGreaterThan(0);
      expect(profile.fov).toBeLessThan(90);
    }
  });

  it('clamps transitions and writes into caller-owned storage', () => {
    const output = { ...CUTSCENE_SHOTS.wide };
    writeCutsceneShot(CUTSCENE_SHOTS.wide, CUTSCENE_SHOTS.close, 2, output);
    expect(output).toEqual(CUTSCENE_SHOTS.close);
    writeCutsceneShot(CUTSCENE_SHOTS.wide, CUTSCENE_SHOTS.close, -1, output);
    expect(output).toEqual(CUTSCENE_SHOTS.wide);
  });
});
