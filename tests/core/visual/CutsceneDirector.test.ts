import { describe, expect, it } from 'vitest';
import { CutsceneDirector, type CutsceneDefinition } from '../../../core/cutscenes/CutsceneDirector';

const scene = (overrides: Partial<CutsceneDefinition> = {}): CutsceneDefinition => ({
  id: 'test-scene',
  priority: 1,
  duration: 1,
  cooldown: 2,
  distanceTrigger: 100,
  interruptible: true,
  skippable: true,
  onCollisionBehavior: 'reset',
  onGameOverBehavior: 'reset',
  ...overrides,
});

describe('CutsceneDirector', () => {
  it('starts only after its deterministic distance trigger and cooldown', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene(), 99, 0)).toBe(false);
    expect(director.tryStart(scene(), 100, 0)).toBe(true);
    expect(director.skip()).toBe(true);
    expect(director.tryStart(scene(), 100, 1)).toBe(false);
    expect(director.tryStart(scene(), 100, 2)).toBe(true);
  });

  it('does not replace an active scene with equal or lower priority', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ id: 'major', priority: 5, distanceTrigger: undefined }), 0, 0)).toBe(true);
    expect(director.tryStart(scene({ id: 'equal', priority: 5, distanceTrigger: undefined }), 0, 1)).toBe(false);
    expect(director.tryStart(scene({ id: 'minor', priority: 1, distanceTrigger: undefined }), 0, 1)).toBe(false);
    expect(director.current?.id).toBe('major');
  });

  it('allows a strictly higher-priority scene to pre-empt an interruptible scene', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ id: 'minor', priority: 1, distanceTrigger: undefined }), 0, 0)).toBe(true);
    expect(director.tryStart(scene({ id: 'major', priority: 2, distanceTrigger: undefined }), 0, 1)).toBe(true);
    expect(director.current?.id).toBe('major');
  });

  it('never pre-empts a non-interruptible scene, even with higher priority', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({
      id: 'protected',
      priority: 1,
      interruptible: false,
      distanceTrigger: undefined,
    }), 0, 0)).toBe(true);
    expect(director.tryStart(scene({ id: 'urgent', priority: 100, distanceTrigger: undefined }), 0, 1)).toBe(false);
    expect(director.current?.id).toBe('protected');
  });

  it('rejects invalid timing and distance values without corrupting state', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ duration: Number.NaN }), 100, 0)).toBe(false);
    expect(director.tryStart(scene(), Number.POSITIVE_INFINITY, 0)).toBe(false);
    expect(director.tryStart(scene(), 100, Number.NaN)).toBe(false);
    expect(director.tryStart(scene({ distanceTrigger: Number.NaN }), 100, 0)).toBe(false);
    expect(director.tryStart(scene({ id: '   ' }), 100, 0)).toBe(false);
    expect(director.snapshot).toEqual({ phase: 'idle', id: null, elapsed: 0 });
  });

  it('ignores non-finite frame deltas and advances only with finite positive time', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ distanceTrigger: undefined }), 0, 0)).toBe(true);
    director.advance(Number.NaN);
    director.advance(Number.POSITIVE_INFINITY);
    expect(director.current?.elapsed).toBe(0);
    director.advance(0.5);
    expect(director.current?.elapsed).toBe(0.5);
    director.advance(0.5);
    expect(director.snapshot.phase).toBe('completed');
  });

  it('resets cleanly on collision and completes by duration', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ distanceTrigger: undefined }), 0, 0)).toBe(true);
    expect(director.interrupt('collision')).toBe(true);
    expect(director.snapshot).toEqual({ phase: 'idle', id: null, elapsed: 0 });
    expect(director.tryStart(scene({ distanceTrigger: undefined }), 0, 3)).toBe(true);
    director.advance(1);
    expect(director.snapshot).toEqual({ phase: 'completed', id: null, elapsed: 0 });
  });

  it('respects non-interruptible scenes for pause and finish handoff', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({ interruptible: false, distanceTrigger: undefined }), 0, 0)).toBe(true);
    expect(director.interrupt('pause')).toBe(false);
    expect(director.interrupt('finish')).toBe(false);
    expect(director.current?.id).toBe('test-scene');
    expect(director.interrupt('manual')).toBe(true);
    expect(director.current).toBeNull();
  });

  it('still applies explicit collision and game-over policies to non-interruptible scenes', () => {
    const director = new CutsceneDirector();
    expect(director.tryStart(scene({
      interruptible: false,
      distanceTrigger: undefined,
      onCollisionBehavior: 'continue',
      onGameOverBehavior: 'reset',
    }), 0, 0)).toBe(true);
    expect(director.interrupt('collision')).toBe(false);
    expect(director.interrupt('gameOver')).toBe(true);
    expect(director.snapshot.phase).toBe('idle');
  });
});
