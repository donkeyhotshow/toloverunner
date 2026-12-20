import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';

/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_START_DISTANCE = 113;
export const EGG_HEIGHT = 7.0;
export const EGG_HORIZON_SCALE = 0.6;

/** Grow from 0.6 to 1.0 as remaining distance closes from 3,000 m to 250 m. */
export function horizonEggScale(remainingDistance: number, totalDistance = 3000): number {
  const goal = Math.max(250, Number.isFinite(totalDistance) ? totalDistance : 3000);
  if (goal === 250) return 1;
  const remaining = Number.isFinite(remainingDistance) ? remainingDistance : goal;
  const progress = Math.max(0, Math.min(1, (goal - remaining) / (goal - 250)));
  const eased = progress * progress * (3 - 2 * progress);
  return 0.6 + eased * 0.4;
}

/** Smoothly collapse the horizon gap during the final 250 m. */
export function finishEggApproachProgress(remainingDistance: number): number {
  const t = Math.max(0, Math.min(1, (250 - remainingDistance) / 250));
  return t * t * (3 - 2 * t);
}

/** Fixed horizon landmark. It never advances toward the runner during gameplay. */
export function distantEggZ(_runDistance = 0, _goal = 3000): number {
  return -EGG_START_DISTANCE;
}

/** Danger red for the jump hazard's spikes; the old lemon yellow was indistinguishable from the gold coins around it. */
export const JUMP_SPIKE_COLOR = '#FF2E4D';

export const VIRUS_STYLES = {
  jump: { color: '#FF8D34', accent: '#FFE25C', ...RUNNER_HAZARDS.jump },
  slide: { color: '#56D4AD', accent: '#B1F5C7', ...RUNNER_HAZARDS.slide },
  dodge: { color: '#AD79E8', accent: '#E5ADF6', ...RUNNER_HAZARDS.dodge },
  weak: { color: '#FFBD62', accent: '#FFE8A6', ...RUNNER_HAZARDS.weak },
} as const;

export type VirusStyle = keyof typeof VIRUS_STYLES;

/** Art stays within the physics envelope even when an individual cell squishes. */
export function hazardBreath(kind: VirusStyle, time: number, seed: number, reducedMotion: boolean) {
  if (reducedMotion) return 1;
  const rate = { jump: 4.5, slide: 3.1, dodge: 1.55, weak: 7.2 }[kind];
  const amount = { jump: .028, slide: .060, dodge: .042, weak: .14 }[kind];
  const wave = .5 + .5 * Math.cos(time * rate + seed);
  return 1 - amount * (kind === 'weak' ? wave ** 3 : wave);
}
