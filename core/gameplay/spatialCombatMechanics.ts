/**
 * Deterministic, allocation-free primitives for upcoming spatial and rhythm mechanics.
 *
 * These helpers deliberately do not alter collision profiles or the existing physics
 * loop. Callers own their state buffers and may safely reuse them in hot paths.
 */

export type SupportPlane = 'floor' | 'ceiling';
export type GatePhase = 'OPEN' | 'CLOSING' | 'CLOSED';
export type RouteChoice = 'risk' | 'safe';

export interface FlowVector {
  z: number;
  x: number;
}

export interface SupportTransition {
  active: boolean;
  plane: SupportPlane;
  normalY: 1 | -1;
  roll: number;
  progress: number;
}

export interface GateTiming {
  phase: GatePhase;
  phaseProgress: number;
  open: boolean;
}

export interface PulseTiming {
  onBeat: boolean;
  phase: number;
  beatIndex: number;
}

/** Smoothstep with finite/clamped input. */
export function smoothUnit(value: number): number {
  const t = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return t * t * (3 - 2 * t);
}

/**
 * Returns a render-only support-plane transition.
 * rollStart/rollEnd are run-time seconds; roll direction is explicit and deterministic.
 */
export function getSupportTransition(
  runTime: number,
  rollStart: number,
  rollEnd: number,
  target: SupportPlane,
  reducedMotion: boolean,
): SupportTransition {
  const duration = Math.max(0.001, rollEnd - rollStart);
  const progress = smoothUnit((runTime - rollStart) / duration);
  const active = runTime >= rollStart && runTime <= rollEnd;
  const normalY: 1 | -1 = target === 'ceiling' && progress >= 0.5 ? -1 : 1;
  const signedRoll = target === 'ceiling' ? Math.PI : 0;
  return {
    active,
    plane: target,
    normalY,
    roll: reducedMotion ? 0 : signedRoll * progress,
    progress,
  };
}

/** Clamp authored current to the safe corridor before applying it. */
export function clampFlowVector(flow: FlowVector, maxSideDrift = 0.8, maxForward = 8): FlowVector {
  return {
    x: Number.isFinite(flow.x) ? Math.max(-maxSideDrift, Math.min(maxSideDrift, flow.x)) : 0,
    z: Number.isFinite(flow.z) ? Math.max(-maxForward, Math.min(maxForward, flow.z)) : 0,
  };
}

/** Integrate a bounded side-flow impulse without allocating a new vector. */
export function applyFlowDrift(
  positionX: number,
  flowX: number,
  deltaSeconds: number,
  output: { x: number },
  maxSideDrift = 0.8,
): void {
  const dt = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.05, deltaSeconds)) : 0;
  const safeFlow = Number.isFinite(flowX) ? Math.max(-maxSideDrift, Math.min(maxSideDrift, flowX)) : 0;
  output.x = positionX + safeFlow * dt;
}

/** Deterministic gate phase from shared runTime and phaseOffset. */
export function getGateTiming(
  runTime: number,
  phaseOffset: number,
  openSeconds: number,
  closingSeconds: number,
  closedSeconds: number,
  reducedMotion: boolean,
): GateTiming {
  const open = Math.max(0.25, openSeconds);
  const closing = Math.max(0.15, closingSeconds);
  const closed = Math.max(0.15, closedSeconds);
  const slowFactor = reducedMotion ? 1.6 : 1;
  const openDuration = open * slowFactor;
  const closingDuration = closing * slowFactor;
  const closedDuration = closed * slowFactor;
  const cycle = openDuration + closingDuration + closedDuration;
  const elapsed = ((Math.max(0, runTime) + phaseOffset) % cycle + cycle) % cycle;
  if (elapsed < openDuration) {
    return { phase: 'OPEN', phaseProgress: elapsed / openDuration, open: true };
  }
  if (elapsed < openDuration + closingDuration) {
    return { phase: 'CLOSING', phaseProgress: (elapsed - openDuration) / closingDuration, open: false };
  }
  return {
    phase: 'CLOSED',
    phaseProgress: (elapsed - openDuration - closingDuration) / closedDuration,
    open: false,
  };
}

/** Pulse grid is derived from monotonic runTime, never render-frame count. */
export function getPulseTiming(runTime: number, beatsPerMinute: number, phaseOffset = 0, tolerance = 0.12): PulseTiming {
  const bpm = Number.isFinite(beatsPerMinute) ? Math.max(30, Math.min(240, beatsPerMinute)) : 120;
  const beatSeconds = 60 / bpm;
  const elapsed = Math.max(0, runTime + phaseOffset);
  const beatIndex = Math.floor(elapsed / beatSeconds);
  const phase = (elapsed - beatIndex * beatSeconds) / beatSeconds;
  const distanceToBeat = Math.min(phase, 1 - phase);
  return { onBeat: distanceToBeat <= Math.max(0, Math.min(0.5, tolerance)), phase, beatIndex };
}

/** Per-hazard/per-window cooldown. The caller owns and reuses this Map. */
export function canTriggerGraze(
  hazardId: string,
  windowId: number,
  runTime: number,
  cooldownSeconds: number,
  lastTriggerByKey: Map<string, number>,
): boolean {
  const key = hazardId + ':' + windowId;
  const previous = lastTriggerByKey.get(key);
  if (previous !== undefined && runTime - previous < Math.max(0, cooldownSeconds)) return false;
  lastTriggerByKey.set(key, runTime);
  return true;
}

/** A portal decision is readable only once the authored lead-in has elapsed. */
export function getPortalChoiceWindow(
  runTime: number,
  choiceTime: number,
  leadInSeconds: number,
): { visible: boolean; selectable: boolean; secondsToChoice: number } {
  const secondsToChoice = choiceTime - runTime;
  const lead = Math.max(0, leadInSeconds);
  return {
    visible: secondsToChoice <= lead && secondsToChoice >= 0,
    selectable: secondsToChoice <= 0,
    secondsToChoice,
  };
}
