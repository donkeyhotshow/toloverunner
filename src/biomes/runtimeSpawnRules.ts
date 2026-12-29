/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Typed compatibility boundary for the v2.5 biome catalogue spawn rules.
 * Classifies catalogue intent only; it does not sample or place objects.
 */
import type { BiomeObjectRule } from './interfaces';

type RuntimePickupType = 'COIN' | 'GENE';
interface RuleMetadata { probability: number; minSpacing: number; }

export type BiomeSpawnRuleResolution =
    | (RuleMetadata & {
        status: 'supported';
        kind: 'pickup';
        objectType: 'coin' | 'gene_pickup';
        runtimeType: RuntimePickupType;
    })
    | (RuleMetadata & {
        status: 'supported';
        kind: 'hazard-pattern';
        objectType: 'obstacle';
    })
    | {
        status: 'deferred';
        objectType: string;
        reason: 'unsupported-runtime-type' | 'invalid-rule-metadata';
        probability?: number;
        minSpacing?: number;
    };

/**
 * Resolve catalogue rules to explicit runtime intent without inventing object
 * equivalence. Obstacle remains a pattern-family request because the live
 * generator chooses concrete hazards from its authored safety policy.
 *
 * minSpacing is passed through unchanged. Its sampling scope (per lane, type,
 * pattern, etc.) remains intentionally unresolved.
 */
export function resolveBiomeSpawnRule(rule: BiomeObjectRule): BiomeSpawnRuleResolution {
    const objectType = typeof rule.objectType === 'string' ? rule.objectType : '';
    if (
        !Number.isFinite(rule.probability) ||
        rule.probability < 0 ||
        rule.probability > 1 ||
        !Number.isFinite(rule.minSpacing) ||
        rule.minSpacing < 0
    ) {
        return { status: 'deferred', objectType, reason: 'invalid-rule-metadata' };
    }

    const metadata: RuleMetadata = { probability: rule.probability, minSpacing: rule.minSpacing };
    switch (objectType) {
        case 'coin':
            return { status: 'supported', kind: 'pickup', objectType, runtimeType: 'COIN', ...metadata };
        case 'gene_pickup':
            return { status: 'supported', kind: 'pickup', objectType, runtimeType: 'GENE', ...metadata };
        case 'obstacle':
            return { status: 'supported', kind: 'hazard-pattern', objectType, ...metadata };
        default:
            return { status: 'deferred', objectType, reason: 'unsupported-runtime-type', ...metadata };
    }
}
