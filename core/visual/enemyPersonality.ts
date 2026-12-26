/**
 * Deterministic, render-only enemy motion profiles.
 *
 * These functions deliberately affect presentation only. Collision bounds and
 * pooled GameObject positions remain owned by the gameplay simulation.
 */

export type BacteriaTemperament = 'lazy' | 'nervous' | 'confident' | 'playful';

export const VIRUS_WINDUP_START_Z = -52;
export const VIRUS_WINDUP_FULL_Z = -24;

function burst(time: number, phase: number, rate: number): number {
  const wave = Math.max(0, Math.sin(time * rate + phase));
  return wave ** 8;
}

export function bacteriaBreath(temperament: BacteriaTemperament, time: number, phase: number): number {
  switch (temperament) {
    case 'lazy':
      return 1 + Math.sin(time * 1.15 + phase) * 0.035;
    case 'nervous': {
      const active = burst(time, phase, 0.9);
      return 1 + Math.sin(time * 3.2 + phase) * 0.025 * active;
    }
    case 'confident':
      return 1 + Math.sin(time * 1.6 + phase) * 0.055;
    case 'playful': {
      const hop = burst(time, phase, 0.65);
      return 1 + hop * 0.08 + Math.sin(time * 1.4 + phase) * 0.02;
    }
  }
}

export function bacteriaSway(temperament: BacteriaTemperament, time: number, phase: number): number {
  switch (temperament) {
    case 'lazy':
      return Math.sin(time * 0.7 + phase) * 0.04;
    case 'nervous':
      return Math.sin(time * 3.6 + phase) * 0.035 * burst(time, phase, 0.9);
    case 'confident':
      return Math.sin(time * 0.85 + phase) * 0.035;
    case 'playful':
      return Math.sin(time * 1.8 + phase) * 0.06 * burst(time, phase, 0.65);
  }
}

export function bacteriaLean(temperament: BacteriaTemperament, time: number, phase: number): number {
  switch (temperament) {
    case 'lazy':
      return Math.sin(time * 0.55 + phase) * 0.025;
    case 'nervous':
      return Math.sin(time * 3.8 + phase) * 0.03 * burst(time, phase, 0.9);
    case 'confident':
      return Math.sin(time * 0.65 + phase) * 0.02;
    case 'playful':
      return Math.sin(time * 1.5 + phase) * 0.035 * burst(time, phase, 0.65);
  }
}

/** A short visible wind-up as a virus enters the readable threat window. */
export function virusAttackMorph(worldZ: number, time: number, phase: number): number {
  if (!Number.isFinite(worldZ) || !Number.isFinite(time) || !Number.isFinite(phase)) return 0;
  const approach = Math.max(0, Math.min(1,
    (worldZ - VIRUS_WINDUP_START_Z) / (VIRUS_WINDUP_FULL_Z - VIRUS_WINDUP_START_Z)
  ));
  const eased = approach * approach * (3 - 2 * approach);
  const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 3.2 + phase));
  return eased * pulse;
}
