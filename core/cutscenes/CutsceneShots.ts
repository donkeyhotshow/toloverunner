export type CutsceneShot = 'wide' | 'medium' | 'close' | 'side' | 'tunnel' | 'low' | 'enemyFocus' | 'reaction';

export interface CutsceneShotProfile {
  x: number;
  y: number;
  z: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

export const CUTSCENE_SHOTS: Readonly<Record<CutsceneShot, CutsceneShotProfile>> = {
  wide: { x: 0, y: 3.5, z: 12, targetY: 0.8, targetZ: -7, fov: 62 },
  medium: { x: 0, y: 2.8, z: 8.8, targetY: 0.8, targetZ: -5, fov: 58 },
  close: { x: 0, y: 2.45, z: 5.8, targetY: 0.9, targetZ: -3.2, fov: 52 },
  side: { x: 4.2, y: 2.7, z: 7.2, targetY: 0.9, targetZ: -4.5, fov: 57 },
  tunnel: { x: 0, y: 2.1, z: 6.4, targetY: 1.1, targetZ: -8, fov: 55 },
  low: { x: 0, y: 1.15, z: 7.8, targetY: 0.55, targetZ: -5.5, fov: 59 },
  enemyFocus: { x: 0, y: 3.1, z: 9.5, targetY: 1.8, targetZ: -10, fov: 60 },
  reaction: { x: -1.2, y: 2.6, z: 6.2, targetY: 1.0, targetZ: -3.8, fov: 54 },
};

export interface CutsceneShotOutput extends CutsceneShotProfile {}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Writes a clamped blend into caller-owned storage; safe to call from a frame loop. */
export function writeCutsceneShot(
  from: CutsceneShotProfile,
  to: CutsceneShotProfile,
  progress: number,
  output: CutsceneShotOutput,
): void {
  const t = clamp01(progress);
  output.x = from.x + (to.x - from.x) * t;
  output.y = from.y + (to.y - from.y) * t;
  output.z = from.z + (to.z - from.z) * t;
  output.targetY = from.targetY + (to.targetY - from.targetY) * t;
  output.targetZ = from.targetZ + (to.targetZ - from.targetZ) * t;
  output.fov = from.fov + (to.fov - from.fov) * t;
}
