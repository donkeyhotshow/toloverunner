import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';

/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_MIN_DISTANCE = 49;
export const EGG_START_DISTANCE = 113;
export const EGG_HEIGHT = 5.4;
export const EGG_HORIZON_SCALE = 1.48;

export function eggApproachLength(goal: number) {
  return Math.min(200, goal * .42); // scaled only for the explicit short QA runs
}

export function eggApproach(runDistance: number, goal = 3000) {
  const progress = Number.isFinite(runDistance) ? Math.max(0, runDistance) : 0;
  const length = eggApproachLength(goal);
  return Math.max(0, Math.min(1, 1 - (goal - progress) / Math.max(1, length)));
}

export function distantEggZ(runDistance: number, goal = 3000): number {
  const t = eggApproach(runDistance, goal);
  const smooth = t * t * (3 - 2 * t);
  return -EGG_START_DISTANCE + (EGG_START_DISTANCE - EGG_MIN_DISTANCE) * smooth;
}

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
