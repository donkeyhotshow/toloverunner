import { describe, expect, it } from 'vitest';
import { resolveBiomeSpawnRule } from '../../src/biomes/runtimeSpawnRules';
import type { BiomeObjectRule } from '../../src/biomes/interfaces';

const rule = (objectType: string, probability = 0.5, minSpacing = 4): BiomeObjectRule => ({
    objectType,
    probability,
    minSpacing,
});

describe('resolveBiomeSpawnRule', () => {
    it('maps coin to the existing authored pickup type without changing metadata', () => {
        expect(resolveBiomeSpawnRule(rule('coin', 0.8, 2))).toEqual({
            status: 'supported', kind: 'pickup', objectType: 'coin', runtimeType: 'COIN',
            probability: 0.8, minSpacing: 2,
        });
    });

    it('maps gene_pickup to GENE as an explicit compatibility candidate', () => {
        expect(resolveBiomeSpawnRule(rule('gene_pickup', 0.2, 8))).toEqual({
            status: 'supported', kind: 'pickup', objectType: 'gene_pickup', runtimeType: 'GENE',
            probability: 0.2, minSpacing: 8,
        });
    });

    it('keeps obstacle as a hazard-pattern request instead of selecting a concrete hazard', () => {
        expect(resolveBiomeSpawnRule(rule('obstacle', 0.7, 3.5))).toEqual({
            status: 'supported', kind: 'hazard-pattern', objectType: 'obstacle',
            probability: 0.7, minSpacing: 3.5,
        });
    });

    it('defers virus rather than silently substituting another runtime object', () => {
        expect(resolveBiomeSpawnRule(rule('virus', 0.15, 10))).toEqual({
            status: 'deferred', objectType: 'virus', reason: 'unsupported-runtime-type',
            probability: 0.15, minSpacing: 10,
        });
    });

    it('defers unknown rule identifiers explicitly', () => {
        expect(resolveBiomeSpawnRule(rule('immune_cell'))).toMatchObject({
            status: 'deferred', objectType: 'immune_cell', reason: 'unsupported-runtime-type',
        });
    });

    it.each([
        ['probability below zero', rule('coin', -0.01, 2)],
        ['probability above one', rule('coin', 1.01, 2)],
        ['non-finite probability', rule('coin', Number.NaN, 2)],
        ['negative spacing', rule('coin', 0.5, -1)],
        ['non-finite spacing', rule('coin', 0.5, Number.POSITIVE_INFINITY)],
    ])('defers invalid rule metadata: %s', (_label, invalidRule) => {
        expect(resolveBiomeSpawnRule(invalidRule)).toMatchObject({
            status: 'deferred', reason: 'invalid-rule-metadata',
        });
    });
});
