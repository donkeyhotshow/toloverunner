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

/** Minimum visible vertical size for the distant finish landmark, in CSS pixels. */
export const EGG_MIN_SCREEN_HEIGHT_PX = 42;
export const EGG_MAX_SCREEN_SCALE = 1.65;
const EGG_VISUAL_RADIUS = 3.3;

/**
 * Return the minimum world scale needed to keep the egg readable in a perspective
 * camera. Inputs are CSS pixels and camera-space distance; callers blend this
 * floor with the distance-driven art scale. A finite cap prevents small viewports
 * or extreme camera states from making the landmark dominate the scene.
 */
export function screenSpaceEggScale(
  cameraDistance: number,
  viewportHeight: number,
  verticalFovDegrees: number,
  minScreenHeight = EGG_MIN_SCREEN_HEIGHT_PX,
): number {
  if (
    !Number.isFinite(cameraDistance) || cameraDistance <= 0 ||
    !Number.isFinite(viewportHeight) || viewportHeight <= 0 ||
    !Number.isFinite(verticalFovDegrees) || verticalFovDegrees <= 0 || verticalFovDegrees >= 180 ||
    !Number.isFinite(minScreenHeight) || minScreenHeight <= 0
  ) return 0;

  const halfFovRadians = verticalFovDegrees * Math.PI / 360;
  const requiredScale = minScreenHeight * cameraDistance * Math.tan(halfFovRadians)
    / (EGG_VISUAL_RADIUS * viewportHeight);
  return Math.min(EGG_MAX_SCREEN_SCALE, Math.max(0, requiredScale));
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

/**
 * Visual-only perspective cap: near hazards must not fill the chase-camera frame.
 * Collision bounds are untouched. The floor is high enough that close enemies stay
 * chunky instead of shrinking into flat stickers just before the player reaches them.
 */
export function hazardVisualScale(distanceAhead: number): number {
  // Visual-only. Physics/hitboxes never read this.
  // Far: approach 1. Near the camera plane: shrink so crowns do not fill 390×844.
  const distance = Number.isFinite(distanceAhead) ? Math.max(0, -distanceAhead) : 0;
  const far = Math.min(1, 0.86 + distance * 0.007);
  const nearT = Math.max(0, Math.min(1, (18 - distance) / 10));
  const nearFactor = 1 - nearT * 0.22; // ~0.78 at z≈0
  return far * nearFactor;
}

/**
 * Visual-only bulk. Meshes are normalised to their collision box, which is only
 * ~0.9 deep, so they read as flat cut-outs. Width/height grow slightly about the
 * floor (slide gate: about its clearance edge, so the gap stays honest) and depth
 * grows backwards from the collision front face, leaving the first contact
 * surface exactly where the hitbox is. Never read by physics.
 */
export const HAZARD_VISUAL_BULK = { width: 1.22, height: 1.28, depth: 2.4 } as const;

/** Danger red for jump spikes; intentionally separated from coin-gold hues. */
export const JUMP_SPIKE_COLOR = '#FF2E4D';

export const BIOLOGIC_ENEMY_COLORS = {
  weakBacterium: '#3ECFB0',
  bacteriaLow: '#2AA890',
  bacteriaMid: '#35BFA4',
  bacteriaWall: '#238875',
} as const;

export const VIRUS_STYLES = {
  jump: { color: '#D92F43', accent: JUMP_SPIKE_COLOR, rim: '#FFC0CA', ...RUNNER_HAZARDS.jump },
  slide: { color: '#287FD8', accent: '#8FD4FF', rim: '#D2F0FF', ...RUNNER_HAZARDS.slide },
  dodge: { color: '#A66BEE', accent: '#E8D5FF', rim: '#EAFBFF', ...RUNNER_HAZARDS.dodge },
  weak: { color: '#C4A06A', accent: '#E8D4A8', rim: '#FFE8C8', ...RUNNER_HAZARDS.weak },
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
