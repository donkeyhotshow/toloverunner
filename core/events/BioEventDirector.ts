export type BioWorldEventType =
    | 'immune_checkpoint'
    | 'cell_traffic'
    | 'platelet_repair'
    | 'mucus_surge'
    | 'false_alarm';

export interface BioWorldEvent {
    id: string;
    type: BioWorldEventType;
    distance: number;
    duration: number;
    intensity: number;
}

interface EventDefinition {
    type: BioWorldEventType;
    minDuration: number;
    maxDuration: number;
    minIntensity: number;
    maxIntensity: number;
}

const EVENT_DEFINITIONS: readonly EventDefinition[] = [
    { type: 'immune_checkpoint', minDuration: 5, maxDuration: 8, minIntensity: 0.35, maxIntensity: 0.6 },
    { type: 'cell_traffic', minDuration: 6, maxDuration: 9, minIntensity: 0.3, maxIntensity: 0.55 },
    { type: 'platelet_repair', minDuration: 5, maxDuration: 7, minIntensity: 0.25, maxIntensity: 0.5 },
    { type: 'mucus_surge', minDuration: 4, maxDuration: 6, minIntensity: 0.4, maxIntensity: 0.7 },
    { type: 'false_alarm', minDuration: 3, maxDuration: 5, minIntensity: 0.2, maxIntensity: 0.35 },
] as const;

const FIRST_EVENT_MIN_DISTANCE = 420;
const FIRST_EVENT_DISTANCE_VARIANCE = 100;
const EVENT_GAP_MIN_DISTANCE = 280;
const EVENT_GAP_VARIANCE = 180;

function hashSeed(seed: string): number {
    let hash = 2166136261;
    for (let index = 0; index < seed.length; index++) {
        hash ^= seed.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0 || 0x9e3779b9;
}

/** Seeded, allocation-light planner. It emits at most one event per update. */
export class BioEventDirector {
    private randomState = 0x9e3779b9;
    private nextEventDistance = FIRST_EVENT_MIN_DISTANCE;
    private sequence = 0;
    private lastDistance = 0;

    constructor(seed = '') {
        this.reset(seed);
    }

    reset(seed: string): void {
        this.randomState = hashSeed(seed);
        this.nextEventDistance = FIRST_EVENT_MIN_DISTANCE + this.nextRandom() * FIRST_EVENT_DISTANCE_VARIANCE;
        this.sequence = 0;
        this.lastDistance = 0;
    }

    update(distance: number): BioWorldEvent | null {
        if (!Number.isFinite(distance) || distance < 0 || distance < this.lastDistance) return null;
        this.lastDistance = distance;
        if (distance < this.nextEventDistance) return null;

        const definitionIndex = Math.min(
            EVENT_DEFINITIONS.length - 1,
            Math.floor(this.nextRandom() * EVENT_DEFINITIONS.length)
        );
        const definition = EVENT_DEFINITIONS[definitionIndex];
        if (!definition) return null;

        const duration = definition.minDuration
            + this.nextRandom() * (definition.maxDuration - definition.minDuration);
        const intensity = definition.minIntensity
            + this.nextRandom() * (definition.maxIntensity - definition.minIntensity);
        const sequence = this.sequence++;
        const event: BioWorldEvent = {
            id: `bio-event-${sequence}`,
            type: definition.type,
            distance,
            duration: Number(duration.toFixed(2)),
            intensity: Number(intensity.toFixed(3)),
        };

        this.nextEventDistance = distance + EVENT_GAP_MIN_DISTANCE + this.nextRandom() * EVENT_GAP_VARIANCE;
        return event;
    }

    private nextRandom(): number {
        // Mulberry32: deterministic across browsers and JS runtimes.
        let value = this.randomState = (this.randomState + 0x6D2B79F5) >>> 0;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    }
}
