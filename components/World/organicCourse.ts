import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';

/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_MIN_DISTANCE = 81;
export const EGG_START_DISTANCE = 98;
export const EGG_HEIGHT = 4.0;

export function distantEggZ(runDistance: number): number {
  const progress = Number.isFinite(runDistance) ? Math.max(0, runDistance) : 0;
  return -(EGG_MIN_DISTANCE + (EGG_START_DISTANCE - EGG_MIN_DISTANCE) * Math.exp(-progress / 570));
}

export const VIRUS_STYLES = {
  jump: { color: '#FF7963', accent: '#FFC98D', ...RUNNER_HAZARDS.jump },
  slide: { color: '#56D4AD', accent: '#B1F5C7', ...RUNNER_HAZARDS.slide },
  dodge: { color: '#AD79E8', accent: '#E5ADF6', ...RUNNER_HAZARDS.dodge },
  weak: { color: '#FFBD62', accent: '#FFE8A6', ...RUNNER_HAZARDS.weak },
} as const;

export type VirusStyle = keyof typeof VIRUS_STYLES;
