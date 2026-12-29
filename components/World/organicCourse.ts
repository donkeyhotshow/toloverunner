import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';

/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_START_DISTANCE = 113;
export const EGG_HEIGHT = 7.0;

/** World-Z of the egg on the horizon until the real finish distance. */
export function distantEggZ(distance: number, startAt = EGG_START_DISTANCE): number {
  if (!Number.isFinite(distance)) return -EGG_START_DISTANCE;
  // Stay parked on the horizon; FinishDirector takes over at the real end.
  return -EGG_START_DISTANCE;
}

/**
 * Visual-only scale for comic hazards.
 * Physics/hitboxes never read this value.
 */
export function hazardVisualScale(distanceAhead: number): number {
  // Visual-only. Physics/hitboxes never read this.
  // Far: approach 1. Near the camera plane (z → 0 from below): shrink silhouette
  // so jump/slide crowns do not fill a 390×844 frame.
  const distance = Number.isFinite(distanceAhead) ? Math.max(0, -distanceAhead) : 0;
  const far = Math.min(1, 0.86 + distance * 0.007);
  // Extra near taper when the hazard is within ~10–18 units of the camera plane.
  const nearT = Math.max(0, Math.min(1, (18 - distance) / 10));
  const nearFactor = 1 - nearT * 0.22; // down to ~0.78 at z≈0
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
  const amp = { jump: 0.045, slide: 0.03, dodge: 0.055, weak: 0.06 }[kind];
  return 1 + Math.sin(time * rate + seed) * amp;
}
