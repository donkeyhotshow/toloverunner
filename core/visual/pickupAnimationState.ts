export type PickupAnimationPhase = 'TRACK_IDLE' | 'MAGNET_PULL' | 'COLLECTED' | 'POOLED';

export interface PickupAnimationState {
  phase: PickupAnimationPhase;
  elapsed: number;
  seed: number;
}

export interface PickupAnimationOutput {
  phase: PickupAnimationPhase;
  progress: number;
  bob: number;
  depth: number;
  spin: number;
  squash: number;
  opacity: number;
}

const MAX_VISUAL_DT = 0.05;
const MAGNET_RAMP_DURATION = 0.22;
const COLLECT_DURATION = 0.28;

export function createPickupAnimationState(seed: number): PickupAnimationState {
  return { phase: 'TRACK_IDLE', elapsed: 0, seed: Number.isFinite(seed) ? seed : 0 };
}

export function beginMagnetPull(state: PickupAnimationState): boolean {
  if (state.phase !== 'TRACK_IDLE') return false;
  state.phase = 'MAGNET_PULL';
  state.elapsed = 0;
  return true;
}

/** Ends a visual magnet pull when the pickup leaves the active radius. */
export function endMagnetPull(state: PickupAnimationState): boolean {
  if (state.phase !== 'MAGNET_PULL') return false;
  state.phase = 'TRACK_IDLE';
  state.elapsed = 0;
  return true;
}

/** Idempotent guard: only the first collect can start the visual impulse. */
export function beginPickupCollect(state: PickupAnimationState): boolean {
  if (state.phase === 'COLLECTED' || state.phase === 'POOLED') return false;
  state.phase = 'COLLECTED';
  state.elapsed = 0;
  return true;
}

export function advancePickupAnimation(state: PickupAnimationState, delta: number): PickupAnimationPhase {
  const safeDelta = Math.max(0, Math.min(MAX_VISUAL_DT, Number.isFinite(delta) ? delta : 0));
  if (state.phase === 'POOLED') return state.phase;
  state.elapsed += safeDelta;
  if (state.phase === 'COLLECTED' && state.elapsed >= COLLECT_DURATION) state.phase = 'POOLED';
  return state.phase;
}

export function resetPickupAnimation(state: PickupAnimationState): void {
  state.phase = 'POOLED';
  state.elapsed = 0;
}

/** Writes deterministic visual values into caller-owned storage. */
export function writePickupAnimation(state: PickupAnimationState, _gameTime: number, output: PickupAnimationOutput): void {
  output.phase = state.phase;
  output.progress = 0;
  output.bob = 0;
  output.depth = 0;
  output.spin = 0;
  output.squash = 1;
  output.opacity = state.phase === 'POOLED' ? 0 : 1;
  if (state.phase === 'TRACK_IDLE') {
    const phase = state.elapsed * 2.8 + state.seed;
    output.bob = Math.sin(phase) * 0.045;
    output.spin = state.elapsed * 3.6 + state.seed;
    return;
  }
  if (state.phase === 'MAGNET_PULL') {
    output.progress = Math.min(1, state.elapsed / MAGNET_RAMP_DURATION);
    output.bob = Math.sin(output.progress * Math.PI) * 0.12;
    output.spin = output.progress * 8 + state.seed;
    output.squash = 1 + Math.sin(output.progress * Math.PI) * 0.16;
    return;
  }
  if (state.phase === 'COLLECTED') {
    output.progress = Math.min(1, state.elapsed / COLLECT_DURATION);
    const pulse = Math.sin(output.progress * Math.PI);
    // Retreat down-track and slightly toward the road while fading; positive Z
    // moved the collected instance back into the runner/camera silhouette.
    output.bob = -pulse * 0.12;
    output.depth = -output.progress * 0.72;
    output.spin = state.seed + output.progress * 14;
    // Collapse toward zero while fading so collected instances cannot linger
    // inside the player silhouette or camera near plane.
    output.squash = Math.pow(Math.max(0, 1 - output.progress), 1.4);
    output.opacity = 1 - output.progress;
  }
}
