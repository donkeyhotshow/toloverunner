export type CutsceneId = string;
export type CutscenePhase = 'idle' | 'active' | 'completed' | 'interrupted' | 'skipped';
export type CutsceneInterruptReason = 'collision' | 'pause' | 'gameOver' | 'finish' | 'manual';

export interface CutsceneDefinition {
  id: CutsceneId;
  priority: number;
  duration: number;
  distanceTrigger?: number;
  cooldown: number;
  interruptible: boolean;
  skippable: boolean;
  onCollisionBehavior: 'continue' | 'interrupt' | 'reset';
  onGameOverBehavior: 'continue' | 'interrupt' | 'reset';
}

export interface ActiveCutscene {
  id: CutsceneId;
  phase: 'active';
  elapsed: number;
  definition: CutsceneDefinition;
}

export interface CutsceneSnapshot {
  phase: CutscenePhase;
  id: CutsceneId | null;
  elapsed: number;
}

/**
 * Game-logic-neutral scene arbitration. It owns no camera, input or physics;
 * callers apply the returned state to their existing systems.
 */
export class CutsceneDirector {
  private active: ActiveCutscene | null = null;
  private lastStarted = new Map<CutsceneId, number>();
  private phase: CutscenePhase = 'idle';

  get current(): ActiveCutscene | null {
    return this.active;
  }

  get snapshot(): CutsceneSnapshot {
    return {
      phase: this.phase,
      id: this.active?.id ?? null,
      elapsed: this.active?.elapsed ?? 0,
    };
  }

  tryStart(definition: CutsceneDefinition, distance: number, now: number): boolean {
    if (
      !definition.id.trim() ||
      !Number.isFinite(definition.priority) ||
      !Number.isFinite(definition.duration) ||
      definition.duration <= 0 ||
      !Number.isFinite(definition.cooldown) ||
      definition.cooldown < 0 ||
      !Number.isFinite(distance) ||
      !Number.isFinite(now) ||
      (definition.distanceTrigger !== undefined && !Number.isFinite(definition.distanceTrigger))
    ) return false;

    if (definition.distanceTrigger !== undefined && distance < definition.distanceTrigger) return false;
    const last = this.lastStarted.get(definition.id);
    if (last !== undefined && now - last < definition.cooldown) return false;

    if (this.active) {
      // Never replace a protected scene. Interruptible scenes can only be
      // pre-empted by a strictly higher priority scene.
      if (!this.active.definition.interruptible) return false;
      if (definition.priority <= this.active.definition.priority) return false;
    }

    this.active = { id: definition.id, phase: 'active', elapsed: 0, definition };
    this.phase = 'active';
    this.lastStarted.set(definition.id, now);
    return true;
  }

  advance(delta: number): CutscenePhase {
    if (!this.active || !Number.isFinite(delta) || delta <= 0) return this.phase;
    this.active.elapsed += delta;
    if (this.active.elapsed >= this.active.definition.duration) this.complete();
    return this.phase;
  }

  skip(): boolean {
    if (!this.active || !this.active.definition.skippable) return false;
    this.phase = 'skipped';
    this.active = null;
    return true;
  }

  interrupt(reason: CutsceneInterruptReason): boolean {
    if (!this.active) return false;
    const behavior = reason === 'collision'
      ? this.active.definition.onCollisionBehavior
      : reason === 'gameOver'
        ? this.active.definition.onGameOverBehavior
        : 'interrupt';
    // Explicit collision/game-over policies take precedence. Other interruptions
    // (pause and finish handoff) must respect interruptible; explicit manual cancellation remains authoritative.
    if ((reason === 'pause' || reason === 'finish') && !this.active.definition.interruptible) {
      return false;
    }
    if (behavior === 'continue') return false;
    this.phase = behavior === 'reset' ? 'idle' : 'interrupted';
    this.active = null;
    return true;
  }

  reset(): void {
    this.active = null;
    this.phase = 'idle';
  }

  private complete(): void {
    this.active = null;
    this.phase = 'completed';
  }
}
