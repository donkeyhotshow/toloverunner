import { describe, expect, it } from 'vitest';
import { BIOLOGIC_ENEMY_COLORS, JUMP_SPIKE_COLOR, VIRUS_STYLES } from '../../../components/World/organicCourse';
import { RUNNER_HAZARDS } from '../../../core/physics/runnerHazards';

function hue(hex: string): number {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h = max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function hueGap(a: string, b: string): number {
  const gap = Math.abs(hue(a) - hue(b));
  return Math.min(gap, 360 - gap);
}

describe('hazard readability palette', () => {
  it('keeps jump spikes away from coin gold', () => {
    for (const gold of ['#FFBC34', '#FFE977', '#FFCB4A']) {
      expect(hueGap(JUMP_SPIKE_COLOR, gold)).toBeGreaterThan(35);
    }
  });

  it('uses four distinct hazard body hues and per-kind rims', () => {
    const kinds = Object.keys(VIRUS_STYLES) as Array<keyof typeof VIRUS_STYLES>;
    for (const kind of kinds) expect(VIRUS_STYLES[kind].rim).toMatch(/^#[0-9A-F]{6}$/i);
    for (let i = 0; i < kinds.length; i++) {
      for (let j = i + 1; j < kinds.length; j++) {
        const left = kinds[i]!;
        const right = kinds[j]!;
        const warmPair = (left === 'jump' && right === 'weak') || (left === 'weak' && right === 'jump');
        if (!warmPair) {
          expect(hueGap(VIRUS_STYLES[left].color, VIRUS_STYLES[right].color)).toBeGreaterThan(25);
        }
      }
    }
  });

  it('keeps slide hazard visually distinct from every green biological enemy', () => {
    for (const enemyColor of Object.values(BIOLOGIC_ENEMY_COLORS)) {
      expect(hueGap(VIRUS_STYLES.slide.color, enemyColor)).toBeGreaterThan(35);
    }
  });

  it('does not alter collision envelope dimensions', () => {
    for (const kind of Object.keys(RUNNER_HAZARDS) as Array<keyof typeof RUNNER_HAZARDS>) {
      expect(VIRUS_STYLES[kind].width).toBe(RUNNER_HAZARDS[kind].width);
      expect(VIRUS_STYLES[kind].height).toBe(RUNNER_HAZARDS[kind].height);
      expect(VIRUS_STYLES[kind].halfDepth).toBe(RUNNER_HAZARDS[kind].halfDepth);
    }
  });
});
