import { describe, expect, it } from 'vitest';
import { PatternIntegrator } from '../../../core/patterns/PatternIntegrator';

describe('PatternIntegrator deterministic generation', () => {
  it('recreates identical objects for the same chunk inputs and reset state', () => {
    const generate = () => {
      const integrator = new PatternIntegrator();
      integrator.reset();
      return integrator.generateChunkWithPatterns(0, 180, 24, 0, 0).map(object => ({
        id: object.id,
        type: object.type,
        position: object.position,
        points: object.points,
      }));
    };

    const first = generate();
    const second = generate();

    expect(first.length).toBeGreaterThan(0);
    expect(second).toEqual(first);
    expect(new Set(first.map(object => object.id)).size).toBe(first.length);
  });
});
