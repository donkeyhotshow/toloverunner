/**
 * Deterministic, allocation-light primitives for spatial and rhythm mechanics.
 *
 * These helpers are intentionally independent from collision profiles and the
 * fixed-step physics engine. Runtime callers own their state buffers.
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

export function smoothUnit(value: number): number {
  const t = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return t * t * (3 - 2 * t);
}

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
  return {
    active,
    plane: target,
    normalY,
    roll: reducedMotion ? 0 : (target === 'ceiling' ? Math.PI : 0) * progress,
    progress,
  };
}

export function clampFlowVector(flow: FlowVector, maxSideDrift = 0.8, maxForward = 8): FlowVector {
  return {
    x: Number.isFinite(flow.x) ? Math.max(-maxSideDrift, Math.min(maxSideDrift, flow.x)) : 0,
    z: Number.isFinite(flow.z) ? Math.max(-maxForward, Math.min(maxForward, flow.z)) : 0,
  };
}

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

export function getPulseTiming(runTime: number, beatsPerMinute: number, phaseOffset = 0, tolerance = 0.12): PulseTiming {
  const bpm = Number.isFinite(beatsPerMinute) ? Math.max(30, Math.min(240, beatsPerMinute)) : 120;
  const beatSeconds = 60 / bpm;
  const elapsed = Math.max(0, runTime + phaseOffset);
  const beatIndex = Math.floor(elapsed / beatSeconds);
  const phase = (elapsed - beatIndex * beatSeconds) / beatSeconds;
  const distanceToBeat = Math.min(phase, 1 - phase);
  return { onBeat: distanceToBeat <= Math.max(0, Math.min(0.5, tolerance)), phase, beatIndex };
}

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
