import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';

/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_START_DISTANCE = 113;
export const EGG_HEIGHT = 7.0;
export const EGG_HORIZON_SCALE = 0.6;

/** Visual size of the distant egg mark as the runner approaches the finish band. */
export function horizonEggScale(remainingDistance: number, totalDistance = 3000): number {
  const remaining = Number.isFinite(remainingDistance) ? remainingDistance : totalDistance;
  const start = Math.max(220, totalDistance * 0.12);
  if (remaining >= start) return EGG_HORIZON_SCALE;
  if (remaining <= 0) return 1;
  const t = 1 - remaining / start;
  return EGG_HORIZON_SCALE + (1 - EGG_HORIZON_SCALE) * t * t * (3 - 2 * t);
}

/** 0 at horizon band, 1 at the finish line (art only). */
export function finishEggApproachProgress(remainingDistance: number): number {
  const remaining = Number.isFinite(remainingDistance) ? Math.max(0, remainingDistance) : EGG_START_DISTANCE;
  if (remaining >= EGG_START_DISTANCE) return 0;
  return 1 - remaining / EGG_START_DISTANCE;
}

/** Fixed local-Z of the decorative horizon egg mark relative to the runner. */
export function distantEggZ(_runDistance = 0, _goal = 3000): number {
  return -EGG_START_DISTANCE;
}

/** Visual-only perspective cap: near hazards must not fill the chase-camera frame. Collision bounds are untouched. */
export function hazardVisualScale(distanceAhead: number): number {
  const distance = Number.isFinite(distanceAhead) ? Math.max(0, -distanceAhead) : 0;
  return Math.min(1, 0.68 + distance * 0.0135);
}

/** Danger red for jump spikes; intentionally separated from coin-gold hues. */
export const JUMP_SPIKE_COLOR = '#FF2E4D';

export const BIOLOGIC_ENEMY_COLORS = {
  weakBacterium: '#3ECFB0',
  bacteriaLow: '#2AA890',
  bacteriaMid: '#35BFA4',
  bacteriaWall: '#238875',
} as const;

export const VIRUS_STYLES = {
  jump: { color: '#E85A2A', accent: JUMP_SPIKE_COLOR, rim: '#FFB8C4', ...RUNNER_HAZARDS.jump },
  slide: { color: '#2BB89A', accent: '#7DFFD6', rim: '#B6FFE8', ...RUNNER_HAZARDS.slide },
  dodge: { color: '#3D7CFF', accent: '#9EC0FF', rim: '#D6E6FF', ...RUNNER_HAZARDS.dodge },
  weak: { color: '#3ECFB0', accent: '#9BFFEA', rim: '#D4FFF6', ...RUNNER_HAZARDS.weak },
} as const;

export type VirusStyle = keyof typeof VIRUS_STYLES;

export function hazardBreath(kind: VirusStyle, time: number, seed: number, reducedMotion: boolean) {
  if (reducedMotion) return 1;
  const rate = kind === 'dodge' ? 2.4 : kind === 'slide' ? 1.6 : 1.9;
  return 1 + Math.sin(time * rate + seed) * 0.035;
}
