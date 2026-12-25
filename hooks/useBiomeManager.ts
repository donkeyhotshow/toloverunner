import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color } from 'three';
import { useStore } from '../store';
import { BiomeType } from '../types';
import { BIOME_CONFIG } from '../constants';
import { BIOME_COLOR_TARGETS } from '../core/visual/legacyBiomePaletteBridge';
import { BIOME_TRANSITION_METERS, smoothstepTransition } from '../core/visual/biomeTransition';

const _scratchColors = {
    primary: new Color(),
    secondary: new Color(),
    accent: new Color(),
    fog: new Color(),
    light: new Color(),
};

type BiomeColorSet = {
    primary: Color;
    secondary: Color;
    accent: Color;
    fog: Color;
    light: Color;
};

function createBiomeColors(biome: BiomeType): BiomeColorSet {
    const target = BIOME_COLOR_TARGETS[biome];
    return {
        primary: new Color(target.primary),
        secondary: new Color(target.secondary),
        accent: new Color(target.accent),
        fog: new Color(target.fog),
        light: new Color(target.light),
    };
}

function cloneBiomeColors(colors: BiomeColorSet): BiomeColorSet {
    return {
        primary: colors.primary.clone(),
        secondary: colors.secondary.clone(),
        accent: colors.accent.clone(),
        fog: colors.fog.clone(),
        light: colors.light.clone(),
    };
}

export interface BiomeVisuals {
    primary: string;
    secondary: string;
    accent: string;
    fog: string;
    light: string;
    speed: number;
    intensity: number;
}

export function useBiomeTransition() {
    const storedBiome = useRef(useStore.getState().biome as BiomeType).current;
    const initialBiome = BIOME_CONFIG[storedBiome] ? storedBiome : BiomeType.BIO_JUNGLE;
    const [targetBiome, setTargetBiome] = useState<BiomeType>(initialBiome);
    const targetBiomeRef = useRef<BiomeType>(initialBiome);
    const transitionProgressRef = useRef(1);
    const colors = useRef(createBiomeColors(initialBiome));
    const transitionStartColors = useRef(cloneBiomeColors(colors.current));
    const lastTriggerDistance = useRef(0);

    const triggerTransition = useCallback((nextBiome: BiomeType) => {
        if (nextBiome === targetBiomeRef.current || !BIOME_CONFIG[nextBiome]) return;

        // Start from the currently rendered colors. This also makes a second
        // transition safe if a future biome schedule changes before completion.
        transitionStartColors.current = cloneBiomeColors(colors.current);
        targetBiomeRef.current = nextBiome;
        setTargetBiome(nextBiome);
        transitionProgressRef.current = 0;
    }, []);

    useFrame((_state, delta) => {
        const progress = transitionProgressRef.current;
        const next = BIOME_COLOR_TARGETS[targetBiomeRef.current];

        if (progress < 1) {
            const speed = Math.max(0, useStore.getState().speed);
            const traveledMeters = Math.max(0, delta) * speed;
            const nextProgress = Math.min(1, progress + traveledMeters / BIOME_TRANSITION_METERS);
            const easedProgress = smoothstepTransition(nextProgress);
            const start = transitionStartColors.current;

            colors.current.primary.copy(start.primary).lerp(_scratchColors.primary.set(next.primary), easedProgress);
            colors.current.secondary.copy(start.secondary).lerp(_scratchColors.secondary.set(next.secondary), easedProgress);
            colors.current.accent.copy(start.accent).lerp(_scratchColors.accent.set(next.accent), easedProgress);
            colors.current.fog.copy(start.fog).lerp(_scratchColors.fog.set(next.fog), easedProgress);
            colors.current.light.copy(start.light).lerp(_scratchColors.light.set(next.light), easedProgress);

            transitionProgressRef.current = nextProgress;
            if (nextProgress >= 1) useStore.setState({ biome: targetBiomeRef.current });
        } else {
            // Keep exact target colors after the transition; do not asymptotically
            // approach the target with a frame-rate-dependent lerp factor.
            colors.current.primary.set(next.primary);
            colors.current.secondary.set(next.secondary);
            colors.current.accent.set(next.accent);
            colors.current.fog.set(next.fog);
            colors.current.light.set(next.light);
        }
    });

    // Biome changes are scheduled by distance. Reset the cursor when a new run
    // starts so a previous run cannot delay the first transition.
    useFrame(() => {
        const distance = useStore.getState().distance;
        if (distance < lastTriggerDistance.current) lastTriggerDistance.current = 0;

        if (Math.floor(distance / 500) <= Math.floor(lastTriggerDistance.current / 500)) return;
        lastTriggerDistance.current = distance;

        const biomes = Object.keys(BIOME_CONFIG) as BiomeType[];
        const currentIndex = biomes.indexOf(targetBiomeRef.current);
        if (currentIndex < 0 || biomes.length < 2) return;
        triggerTransition(biomes[(currentIndex + 1) % biomes.length] as BiomeType);
    });

    return {
        currentBiome: targetBiome,
        transitionProgress: transitionProgressRef,
        colors: colors.current,
        biomeData: BIOME_CONFIG[targetBiome],
    };
}
