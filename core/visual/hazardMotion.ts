/**
 * Small, archetype-specific idle loops for the four runner hazards.
 * This is strictly render-space: callers must never feed the returned pose to physics.
 */
export type HazardMotionKind = 'jump' | 'slide' | 'dodge' | 'weak';

export interface HazardMotionPose {
  x: number;
  y: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

const STILL: HazardMotionPose = {
  x: 0, y: 0, rotationX: 0, rotationY: 0, rotationZ: 0,
  scaleX: 1, scaleY: 1, scaleZ: 1,
};

export function hazardMotion(
  kind: HazardMotionKind,
  time: number,
  phase: number,
  reducedMotion: boolean,
): HazardMotionPose {
  if (reducedMotion || !Number.isFinite(time) || !Number.isFinite(phase)) return { ...STILL };

  switch (kind) {
    case 'jump': {
      // The red spiker compresses before a small spring. Its road-contact pivot
      // stays at y=0 because only its vertical scale changes.
      const spring = Math.sin(time * 3.8 + phase);
      return {
        ...STILL,
        rotationZ: Math.sin(time * 1.9 + phase) * 0.018,
        scaleY: 1 + spring * 0.022,
      };
    }
    case 'slide':
      // The blue phage is a clearance gate: absolutely rigid to keep its
      // underpass silhouette stable and predictable while the player slides.
      return { ...STILL };
    case 'dodge': {
      // Purple blocker sways as one heavy organism; translation stays tiny so
      // the model remains visually aligned with its lane and obstacle cue.
      const sway = Math.sin(time * 1.15 + phase);
      return {
        ...STILL,
        x: sway * 0.018,
        rotationY: sway * 0.028,
        rotationZ: Math.sin(time * 0.8 + phase) * 0.026,
        scaleX: 1 + Math.sin(time * 1.7 + phase) * 0.012,
      };
    }
    case 'weak': {
      // The friendly cell has a soft, restrained bob and squash/stretch.
      const bob = Math.max(0, Math.sin(time * 3.1 + phase));
      const pulse = Math.sin(time * 2.2 + phase);
      return {
        ...STILL,
        y: bob * 0.014,
        rotationY: Math.sin(time * 0.9 + phase) * 0.025,
        rotationZ: pulse * 0.018,
        scaleX: 1 + pulse * 0.012,
        scaleY: 1 - pulse * 0.018,
        scaleZ: 1 + pulse * 0.012,
      };
    }
  }
}
