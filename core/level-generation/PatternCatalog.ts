import { LEVEL_PATTERNS, type LevelSegment } from './LevelPatternLibrary';
import { PATTERN_CHAINS } from './PatternChainLibrary';
/** Original authored segments plus reusable multi-beat obstacle/coin phrases. */
export const ALL_LEVEL_PATTERNS: LevelSegment[] = [...LEVEL_PATTERNS, ...PATTERN_CHAINS];
