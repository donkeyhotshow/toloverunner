import { describe, expect, it } from 'vitest';
import {
  applyFlowDrift,
  canTriggerGraze,
  clampFlowVector,
  getGateTiming,
  getPortalChoiceWindow,
  getPulseTiming,
  getSupportTransition,
} from '../../core/gameplay/spatialCombatMechanics';

describe('spatial and rhythm mechanic primitives', () => {
  it('transitions floor-to-ceiling with a smooth, accessibility-aware roll', () => {
    const middle = getSupportTransition(5, 0, 10, 'ceiling', false);
    expect(middle.roll).toBeCloseTo(Math.PI / 2);
    expect(middle.normalY).toBe(-1);
    expect(getSupportTransition(5, 0, 10, 'ceiling', true).roll).toBe(0);
    expect(getSupportTransition(12, 0, 10, 'ceiling', false).active).toBe(false);
  });

  it('bounds flow and clamps frame delta before applying drift', () => {
    expect(clampFlowVector({ x: 5, z: -99 })).toEqual({ x: 0.8, z: -8 });
    const output = { x: 0 };
    applyFlowDrift(1, 10, 1, output);
    expect(output.x).toBeCloseTo(1.04);
  });

  it('keeps gate phases deterministic from run time and phase offset', () => {
    const first = getGateTiming(3.25, 0.5, 4, 1, 2, false);
    const same = getGateTiming(3.25, 0.5, 4, 1, 2, false);
    expect(first).toEqual(same);
    expect(first.phase).toBe('OPEN');
    expect(getGateTiming(4.5, 0, 4, 1, 2, false).phase).toBe('CLOSING');
    expect(getGateTiming(6, 0, 4, 1, 2, false).phase).toBe('CLOSED');
  });

  it('uses a time grid rather than frame count for pulse timing', () => {
    expect(getPulseTiming(0.5, 120).onBeat).toBe(true);
    expect(getPulseTiming(0.25, 120).onBeat).toBe(false);
    expect(getPulseTiming(1, 120).beatIndex).toBe(2);
  });

  it('deduplicates a graze per hazard and authored window', () => {
    const cooldowns = new Map<string, number>();
    expect(canTriggerGraze('virus-1', 2, 10, 0.5, cooldowns)).toBe(true);
    expect(canTriggerGraze('virus-1', 2, 10.2, 0.5, cooldowns)).toBe(false);
    expect(canTriggerGraze('virus-1', 3, 10.2, 0.5, cooldowns)).toBe(true);
    expect(canTriggerGraze('virus-1', 2, 10.6, 0.5, cooldowns)).toBe(true);
  });

  it('opens a portal preview before the decision point', () => {
    expect(getPortalChoiceWindow(8, 10, 2).visible).toBe(true);
    expect(getPortalChoiceWindow(10, 10, 2).selectable).toBe(true);
    expect(getPortalChoiceWindow(7, 10, 2).visible).toBe(false);
  });
});
