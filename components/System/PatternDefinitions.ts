import { INTRO_END, INTRO_LESSONS } from './IntroCourse';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PatternDefinitions - Gold Master Level Patterns
 * Library of pre-designed chunks for procedural generation.
 * MVP: proto_* teaching patterns bias early game toward readable lessons.
 */

export enum PatternDifficulty {
    EASY = 0,
    MEDIUM = 1,
    HARD = 2,
    INSANE = 3
}

export interface PatternItem {
    type: keyof typeof TYPE_MAP_KEYS;
    lane: number;
    zOffset: number;
    yOffset?: number;
    color?: string;
    height?: number;
    width?: number;
    lessonGuide?: 'jump' | 'slide';
}

/** Shared authored pickup heights; keep segment conversion and runtime defaults aligned. */
export const PATTERN_ITEM_Y_OFFSETS = {
    HIGH: 1.18,
    LOW: 0.38,
    COIN_DEFAULT: 0.46,
    PICKUP_DEFAULT: 0.5,
} as const;

export interface PatternDef {
    id: string;
    difficulty: PatternDifficulty;
    length: number;
    items: PatternItem[];
}

export const TYPE_MAP_KEYS = {
    OBSTACLE: 0,
    GENE: 1,
    DNA_HELIX: 2,
    JUMP_BAR: 3,
    COIN: 4,
    SHIELD: 5,
    SPEED_BOOST: 6,
    MAGNET: 7,
    OBSTACLE_JUMP: 8,
    OBSTACLE_SLIDE: 9,
    OBSTACLE_DODGE: 10,
    BACTERIA_HAPPY: 11,
    GLOBUS_VULGARIS: 12,
    GLOBUS_IRRITATUS: 13,
    VERMIS_ELECTRICUS: 14,
    VERMIS_OSCILLANS: 15
} as const;

const COLORS = {
    OBSTACLE: '#8B0000',
    COIN: '#FFD700',
    GENE: '#00FFFF',
    SHIELD: '#2196F3',
    SPEED: '#FFEB3B'
};

export const PATTERNS: PatternDef[] = [
    // --- PROTOTYPE TEACHING PATTERNS (clear read, guaranteed path) ---
    {
        id: 'proto_run_intro',
        difficulty: PatternDifficulty.EASY,
        length: INTRO_END,
        items: [
            ...Array.from({ length: Math.floor(INTRO_END / 8) }, (_, i) => 8 + i * 8).map((at) => ({ type: 'COIN' as const, lane: at < 24 ? 0 : at < 55 ? -1 : 0, zOffset: at })),
            ...INTRO_LESSONS.flatMap((lesson): PatternItem[] => lesson.kind === 'knockout' ? [] :
                [-4, 0, 4].map((offset, i) => ({
                    type: 'COIN', lane: lesson.lane, zOffset: lesson.at + offset,
                    lessonGuide: lesson.kind,
                    yOffset: lesson.kind === 'jump' ? [1.18, 2.0, 1.18][i] : .38,
                }))),
            { type: 'GENE', lane: 0, zOffset: 19 },
            ...INTRO_LESSONS.map(({ type, lane, at }) => ({ type, lane, zOffset: at })),
        ]
    },
    {
        id: 'proto_lane_shift',
        difficulty: PatternDifficulty.EASY,
        length: 50,
        items: [
            { type: 'COIN', lane: 0, zOffset: 6 },
            { type: 'COIN', lane: -1, zOffset: 14 },
            { type: 'OBSTACLE', lane: 0, zOffset: 18, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: -1, zOffset: 24 },
            { type: 'COIN', lane: 1, zOffset: 30 },
            { type: 'OBSTACLE', lane: 0, zOffset: 34, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: 0, zOffset: 42 },
        ]
    },
    {
        id: 'proto_jump_lesson',
        difficulty: PatternDifficulty.EASY,
        length: 55,
        items: [
            { type: 'COIN', lane: 0, zOffset: 8 },
            { type: 'COIN', lane: 0, zOffset: 14 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 22, height: 1 },
            { type: 'COIN', lane: 0, zOffset: 22, yOffset: 1.5 },
            { type: 'COIN', lane: 0, zOffset: 32 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 40, height: 1 },
            { type: 'COIN', lane: 0, zOffset: 40, yOffset: 1.5 },
            { type: 'GENE', lane: 0, zOffset: 48 },
        ]
    },
    {
        id: 'proto_slide_lesson',
        difficulty: PatternDifficulty.EASY,
        length: 50,
        items: [
            { type: 'COIN', lane: 0, zOffset: 8 },
            { type: 'OBSTACLE_SLIDE', lane: 0, zOffset: 18 },
            { type: 'COIN', lane: 0, zOffset: 18, yOffset: 0.2 },
            { type: 'COIN', lane: -1, zOffset: 28 },
            { type: 'COIN', lane: 1, zOffset: 28 },
            { type: 'GENE', lane: 0, zOffset: 38 },
        ]
    },
    {
        id: 'proto_dodge_open',
        difficulty: PatternDifficulty.EASY,
        length: 48,
        items: [
            { type: 'COIN', lane: -1, zOffset: 8 },
            { type: 'COIN', lane: 1, zOffset: 8 },
            { type: 'OBSTACLE_DODGE', lane: 0, zOffset: 18, width: 1 },
            { type: 'COIN', lane: -1, zOffset: 26 },
            { type: 'COIN', lane: 1, zOffset: 26 },
            { type: 'GENE', lane: 0, zOffset: 36 },
        ]
    },

    {
        id: 'gdd_zigzag',
        difficulty: PatternDifficulty.EASY,
        length: 50,
        items: [
            { type: 'COIN', lane: -2, zOffset: 5 },
            { type: 'COIN', lane: -1, zOffset: 10 },
            { type: 'COIN', lane: 0, zOffset: 15 },
            { type: 'OBSTACLE_JUMP', lane: 1, zOffset: 20 },
            { type: 'COIN', lane: 2, zOffset: 25 },
            { type: 'COIN', lane: 1, zOffset: 30 },
            { type: 'COIN', lane: 0, zOffset: 35 },
            { type: 'OBSTACLE_JUMP', lane: -1, zOffset: 40 },
        ]
    },
    {
        id: 'gdd_tunnel',
        difficulty: PatternDifficulty.MEDIUM,
        length: 45,
        items: [
            { type: 'OBSTACLE_DODGE', lane: -2, zOffset: 10 },
            { type: 'OBSTACLE_DODGE', lane: -1, zOffset: 10 },
            { type: 'OBSTACLE_SLIDE', lane: 0, zOffset: 15 },
            { type: 'COIN', lane: 0, zOffset: 15, yOffset: 0.2 },
            { type: 'OBSTACLE_DODGE', lane: 1, zOffset: 10 },
            { type: 'OBSTACLE_DODGE', lane: 2, zOffset: 10 },
            { type: 'GENE', lane: 0, zOffset: 25 },
        ]
    },
    {
        id: 'gdd_vertical',
        difficulty: PatternDifficulty.MEDIUM,
        length: 50,
        items: [
            { type: 'OBSTACLE_DODGE', lane: 0, zOffset: 10 },
            { type: 'OBSTACLE_JUMP', lane: -1, zOffset: 20 },
            { type: 'OBSTACLE_JUMP', lane: 1, zOffset: 20 },
            { type: 'COIN', lane: -1, zOffset: 20, yOffset: 2.0 },
            { type: 'COIN', lane: 1, zOffset: 20, yOffset: 2.0 },
            { type: 'GENE', lane: 0, zOffset: 35 },
        ]
    },
    {
        id: 'gdd_staircase',
        difficulty: PatternDifficulty.HARD,
        length: 60,
        items: [
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 10 },
            { type: 'COIN', lane: 0, zOffset: 10, yOffset: 1.5 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 25 },
            { type: 'GENE', lane: 0, zOffset: 25, yOffset: 3.0 },
            { type: 'OBSTACLE_DODGE', lane: -1, zOffset: 15 },
            { type: 'OBSTACLE_DODGE', lane: 1, zOffset: 15 },
        ]
    },
    {
        id: 'gdd_wave',
        difficulty: PatternDifficulty.HARD,
        length: 70,
        items: [
            { type: 'OBSTACLE', lane: -2, zOffset: 10 },
            { type: 'COIN', lane: -1, zOffset: 15 },
            { type: 'OBSTACLE', lane: 0, zOffset: 20 },
            { type: 'COIN', lane: 1, zOffset: 25 },
            { type: 'OBSTACLE', lane: 2, zOffset: 30 },
            { type: 'COIN', lane: 1, zOffset: 35 },
            { type: 'OBSTACLE', lane: 0, zOffset: 40 },
            { type: 'COIN', lane: -1, zOffset: 45 },
            { type: 'OBSTACLE', lane: -2, zOffset: 50 },
            { type: 'SHIELD', lane: 0, zOffset: 60 },
        ]
    },
    {
        id: 'gdd_classic_easy',
        difficulty: PatternDifficulty.EASY,
        length: 40,
        items: [
            { type: 'COIN', lane: 0, zOffset: 10 },
            { type: 'COIN', lane: 0, zOffset: 15 },
            { type: 'COIN', lane: 0, zOffset: 20 },
            { type: 'OBSTACLE_JUMP', lane: -1, zOffset: 25 },
            { type: 'OBSTACLE_JUMP', lane: 1, zOffset: 25 }
        ]
    },
    {
        id: 'worm_vulgaris_crossing',
        difficulty: PatternDifficulty.MEDIUM,
        length: 60,
        items: [
            { type: 'COIN', lane: -1, zOffset: 12 },
            { type: 'GLOBUS_VULGARIS', lane: 0, zOffset: 28 },
            { type: 'COIN', lane: 1, zOffset: 42 },
            { type: 'GENE', lane: 0, zOffset: 54 },
        ],
    },
    {
        id: 'worm_irritatus_side',
        difficulty: PatternDifficulty.MEDIUM,
        length: 64,
        items: [
            { type: 'COIN', lane: 0, zOffset: 12 },
            { type: 'GLOBUS_IRRITATUS', lane: 1, zOffset: 30 },
            { type: 'COIN', lane: -1, zOffset: 46 },
            { type: 'GENE', lane: 0, zOffset: 58 },
        ],
    },
    {
        id: 'vermis_electricus_crossing',
        difficulty: PatternDifficulty.HARD,
        length: 76,
        items: [
            { type: 'COIN', lane: 1, zOffset: 14 },
            { type: 'VERMIS_ELECTRICUS', lane: -1, zOffset: 32 },
            { type: 'COIN', lane: 0, zOffset: 50 },
            { type: 'GENE', lane: 1, zOffset: 66 },
        ],
    },
    {
        id: 'vermis_oscillans_slalom',
        difficulty: PatternDifficulty.HARD,
        length: 76,
        items: [
            { type: 'COIN', lane: -1, zOffset: 14 },
            { type: 'VERMIS_OSCILLANS', lane: 0, zOffset: 32 },
            { type: 'COIN', lane: 1, zOffset: 50 },
            { type: 'GENE', lane: -1, zOffset: 66 },
        ],
    },
    {
        id: 'insane_all_lane_jump_slide',
        difficulty: PatternDifficulty.INSANE,
        length: 160,
        items: [
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 14 })),
            { type: 'COIN', lane: 0, zOffset: 14, yOffset: 1.65 },
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 68 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 122 })),
        ],
    },
    {
        id: 'insane_all_lane_slide_jump',
        difficulty: PatternDifficulty.INSANE,
        length: 160,
        items: [
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 14 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 68 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 122 })),
        ],
    },
    {
        id: 'insane_jump_slide_jump',
        difficulty: PatternDifficulty.INSANE,
        length: 160,
        items: [
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 14 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 68 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 122 })),
            { type: 'GENE', lane: 0, zOffset: 146 },
        ],
    },
    {
        id: 'insane_slide_jump_slide',
        difficulty: PatternDifficulty.INSANE,
        length: 160,
        items: [
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 14 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 68 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 122 })),
            { type: 'GENE', lane: 0, zOffset: 146 },
        ],
    },
    {
        id: 'insane_jump_slide',
        difficulty: PatternDifficulty.INSANE,
        length: 112,
        items: [
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_JUMP' as const, lane, zOffset: 14 })),
            ...[-1, 0, 1].map(lane => ({ type: 'OBSTACLE_SLIDE' as const, lane, zOffset: 68 })),
        ],
    },
];

export const POWERUP_POOL = [
    { type: 'SHIELD' as const, weight: 0.05, color: COLORS.SHIELD },
    { type: 'SPEED_BOOST' as const, weight: 0.08, color: COLORS.SPEED },
    { type: 'MAGNET' as const, weight: 0.10, color: '#FF00FF' }
];

export const ROAD_CHUNK_LENGTH_MIN = 50;
export const ROAD_CHUNK_LENGTH_MAX = 85;

export const ROAD_CHUNKS: PatternDef[] = [
    {
        id: 'chunk_open_coins',
        difficulty: PatternDifficulty.EASY,
        length: 48,
        items: [
            { type: 'COIN', lane: 0, zOffset: 6 },
            { type: 'COIN', lane: 0, zOffset: 12 },
            { type: 'COIN', lane: -1, zOffset: 18 },
            { type: 'COIN', lane: 1, zOffset: 18 },
            { type: 'COIN', lane: 0, zOffset: 26 },
            { type: 'GENE', lane: 0, zOffset: 36 },
        ]
    },
    {
        id: 'chunk_jump_train',
        difficulty: PatternDifficulty.EASY,
        length: 60,
        items: [
            { type: 'COIN', lane: 0, zOffset: 6 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 16, height: 1 },
            { type: 'COIN', lane: 0, zOffset: 16, yOffset: 1.5 },
            { type: 'COIN', lane: 0, zOffset: 26 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 36, height: 1 },
            { type: 'COIN', lane: 0, zOffset: 36, yOffset: 1.5 },
            { type: 'GENE', lane: 0, zOffset: 48 },
        ]
    },
    {
        id: 'chunk_coins_then_jump',
        difficulty: PatternDifficulty.EASY,
        length: 55,
        items: [
            { type: 'COIN', lane: 0, zOffset: 5 },
            { type: 'COIN', lane: 0, zOffset: 10 },
            { type: 'COIN', lane: 0, zOffset: 15 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 22, height: 1 },
            { type: 'COIN', lane: 0, zOffset: 22, yOffset: 1.6 },
            { type: 'COIN', lane: -1, zOffset: 30 },
            { type: 'COIN', lane: 1, zOffset: 30 },
            { type: 'GENE', lane: 0, zOffset: 38 },
        ]
    },
    {
        id: 'chunk_slalom_path',
        difficulty: PatternDifficulty.EASY,
        length: 60,
        items: [
            { type: 'COIN', lane: -1, zOffset: 5 },
            { type: 'COIN', lane: 0, zOffset: 10 },
            { type: 'COIN', lane: 1, zOffset: 15 },
            { type: 'OBSTACLE', lane: 0, zOffset: 20, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: -1, zOffset: 25 },
            { type: 'COIN', lane: 1, zOffset: 28 },
            { type: 'OBSTACLE', lane: -1, zOffset: 35, color: COLORS.OBSTACLE },
            { type: 'OBSTACLE', lane: 1, zOffset: 35, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: 0, zOffset: 40 },
            { type: 'COIN', lane: 0, zOffset: 48 },
        ]
    },
    {
        id: 'chunk_slide_then_coins',
        difficulty: PatternDifficulty.EASY,
        length: 52,
        items: [
            { type: 'COIN', lane: 0, zOffset: 5 },
            { type: 'OBSTACLE_SLIDE', lane: 0, zOffset: 14 },
            { type: 'COIN', lane: 0, zOffset: 14, yOffset: 0.2 },
            { type: 'COIN', lane: -1, zOffset: 22 },
            { type: 'COIN', lane: 1, zOffset: 22 },
            { type: 'COIN', lane: 0, zOffset: 30 },
            { type: 'GENE', lane: 0, zOffset: 38 },
        ]
    },
    {
        id: 'chunk_dodge_wall_path',
        difficulty: PatternDifficulty.MEDIUM,
        length: 58,
        items: [
            { type: 'COIN', lane: -1, zOffset: 5 },
            { type: 'COIN', lane: 1, zOffset: 5 },
            { type: 'OBSTACLE_DODGE', lane: 0, zOffset: 15, width: 1.2 },
            { type: 'COIN', lane: -1, zOffset: 20 },
            { type: 'COIN', lane: 1, zOffset: 20 },
            { type: 'OBSTACLE_DODGE', lane: -1, zOffset: 32 },
            { type: 'OBSTACLE_DODGE', lane: 1, zOffset: 32 },
            { type: 'COIN', lane: 0, zOffset: 38 },
            { type: 'GENE', lane: 0, zOffset: 46 },
        ]
    },
    {
        id: 'chunk_combo_jump_slide',
        difficulty: PatternDifficulty.MEDIUM,
        length: 72,
        items: [
            { type: 'COIN', lane: 0, zOffset: 5 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 12 },
            { type: 'COIN', lane: 0, zOffset: 12, yOffset: 1.5 },
            { type: 'COIN', lane: 0, zOffset: 22 },
            { type: 'OBSTACLE_SLIDE', lane: 0, zOffset: 30 },
            { type: 'COIN', lane: -1, zOffset: 38 },
            { type: 'COIN', lane: 1, zOffset: 38 },
            { type: 'OBSTACLE_DODGE', lane: 0, zOffset: 48 },
            { type: 'COIN', lane: -1, zOffset: 54 },
            { type: 'COIN', lane: 1, zOffset: 54 },
            { type: 'GENE', lane: 0, zOffset: 62 },
        ]
    },
    {
        id: 'chunk_zigzag_reward',
        difficulty: PatternDifficulty.MEDIUM,
        length: 65,
        items: [
            { type: 'COIN', lane: 0, zOffset: 5 },
            { type: 'COIN', lane: 1, zOffset: 12 },
            { type: 'OBSTACLE', lane: 0, zOffset: 18, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: -1, zOffset: 24 },
            { type: 'COIN', lane: -2, zOffset: 30 },
            { type: 'OBSTACLE', lane: 1, zOffset: 35, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: 2, zOffset: 42 },
            { type: 'COIN', lane: 1, zOffset: 48 },
            { type: 'GENE', lane: 0, zOffset: 55 },
        ]
    },
    {
        id: 'chunk_hard_gauntlet',
        difficulty: PatternDifficulty.HARD,
        length: 78,
        items: [
            { type: 'COIN', lane: 0, zOffset: 5 },
            { type: 'OBSTACLE_JUMP', lane: 0, zOffset: 12 },
            { type: 'OBSTACLE', lane: -1, zOffset: 12, color: COLORS.OBSTACLE },
            { type: 'OBSTACLE', lane: 1, zOffset: 12, color: COLORS.OBSTACLE },
            { type: 'COIN', lane: 0, zOffset: 20, yOffset: 1.5 },
            { type: 'OBSTACLE_SLIDE', lane: 0, zOffset: 28 },
            { type: 'COIN', lane: -1, zOffset: 35 },
            { type: 'COIN', lane: 1, zOffset: 35 },
            { type: 'OBSTACLE_DODGE', lane: 0, zOffset: 45 },
            { type: 'COIN', lane: -1, zOffset: 52 },
            { type: 'COIN', lane: 1, zOffset: 52 },
            { type: 'GENE', lane: 0, zOffset: 60 },
            { type: 'COIN', lane: 0, zOffset: 68 },
        ]
    },
];
