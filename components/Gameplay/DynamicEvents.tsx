import React, { useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal, useThree } from '@react-three/fiber';
import { Mesh, MeshBasicMaterial, NormalBlending, DoubleSide, Color, MathUtils } from 'three';
import { useStore } from '../../store';
import { selectDynamicEventsData } from '../../store/selectors';
import { GameStatus } from '../../types';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { getGeometryPool } from '../../infrastructure/rendering/GeometryPool';
import { safeDispose } from '../../utils/errorHandler';
import { eventBus } from '../../utils/eventBus';
import { createSeededRng, seedFromString } from '../../utils/seededRng';
import { selectWeightedEvent } from '../../core/gameplay/selectWeightedEvent';
import { WIN_DISTANCE } from '../../constants';

interface GameEvent {
    id: string;
    type: 'speed_boost' | 'coin_rain' | 'obstacle_wave' | 'perfect_zone' | 'combo_multiplier';
    duration: number;
    intensity: number;
    startTime: number;
    active: boolean;
}

export const DynamicEvents: React.FC = () => {
    // Safe access to Three.js context - may not be available during SSR or lazy loading
    // Safe access to Three.js context - we assume this is used inside Canvas
    // If not, useThree will throw, which is expected behavior for R3F hooks
    const { camera } = useThree();

    const activeEventsRef = useRef<GameEvent[]>([]);
    const lastEventTime = useRef(0);
    const eventCounter = useRef(0);
    const eventAttemptCounter = useRef(0);
    const overlayRef = useRef<Mesh>(null);
    const blendedColor = useMemo(() => new Color(), []);

    const runSeed = useStore(state => state.seed);
    useEffect(() => {
        eventCounter.current = 0;
        eventAttemptCounter.current = 0;
        lastEventTime.current = 0;
        activeEventsRef.current = [];
    }, [runSeed]);

    const { status, distance, combo, score, activateSpeedBoost, activateMagnet } = useStore(selectDynamicEventsData);

    const geometry = useMemo(() => getGeometryPool().getPlaneGeometry(2, 2), []);
    const material = useMemo(() => new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending: NormalBlending, // Removed AdditiveBlending to reduce "glow"
        side: DoubleSide
    }), []);

    useEffect(() => {
        return () => {
            // CRITICAL FIX: Clean up DOM elements to prevent memory leaks
            getGeometryPool().release(geometry);
            safeDispose(material);


        };
    }, [geometry, material]);

    const generateEvent = useCallback((currentTime: number): GameEvent | null => {
        const progress = Math.min(distance / 1000, 1);
        const timeSinceLastEvent = currentTime - lastEventTime.current;
        const minInterval = 15000 - (progress * 10000);

        if (timeSinceLastEvent < minInterval) return null;

        const eventProbabilities = {
            speed_boost: combo > 5 ? 0.3 : 0.1,
            coin_rain: score > 1000 ? 0.25 : 0.15,
            obstacle_wave: distance < WIN_DISTANCE - 250 ? (progress > 0.3 ? 0.2 : 0.1) : 0,
            perfect_zone: combo > 10 ? 0.4 : 0.2,
            combo_multiplier: combo > 3 ? 0.3 : 0.1
        };

        const attempt = eventAttemptCounter.current++;
        const rng = createSeededRng(seedFromString(`${useStore.getState().seed}:dynamic-event:${attempt}`));
        const eventType = selectWeightedEvent(eventProbabilities, rng());
        if (eventType === null) return null;

        const sequence = eventCounter.current++;
        const id = `event_${sequence + 1}`;
        return {
            id,
            type: eventType,
            duration: 5000 + rng() * 5000,
            intensity: 0.5 + rng() * 0.5,
            startTime: currentTime,
            active: true
        };
    }, [distance, combo, score]);

    const triggerEventEffects = useCallback((event: GameEvent) => {
        const game = useStore.getState();
        const durationSeconds = event.duration / 1000;
        if (event.type === 'speed_boost') activateSpeedBoost();
        if (event.type === 'coin_rain') activateMagnet();
        if (event.type === 'obstacle_wave') {
            // Bias future procedural chunks; do not inject unvalidated hazards into the live course.
            game.procGen.triggerObstacleWave(
                game.distance,
                Math.max(1, game.speed * durationSeconds * 1.5),
                event.intensity
            );
        }
        if (event.type === 'perfect_zone') game.activatePerfectZone(durationSeconds, event.intensity);
        if (event.type === 'combo_multiplier') game.activateComboMultiplier(durationSeconds, event.intensity);
    }, [activateSpeedBoost, activateMagnet]);

    useEffect(() => eventBus.on('world:final-approach', () => {
        const events = activeEventsRef.current;
        let kept = 0;
        for (const event of events) {
            if (event.type !== 'obstacle_wave') events[kept++] = event;
        }
        events.length = kept;
    }), []);

    useEffect(() => {
        const callback = (delta: number) => {
            const game = useStore.getState();
            if (game.status !== GameStatus.PLAYING) return;

            const currentTime = game.gameClock * 1000;
            const newEvent = generateEvent(currentTime);

            if (newEvent) {
                activeEventsRef.current.push(newEvent);
                lastEventTime.current = currentTime;
                eventBus.emit('game:dynamic-event', { ...newEvent, distance: game.distance });
                triggerEventEffects(newEvent);
            }

            const events = activeEventsRef.current;
            let kept = 0;
            for (const event of events) {
                if (currentTime - event.startTime < event.duration) events[kept++] = event;
            }
            events.length = kept;

            if (overlayRef.current) {
                const overlay = overlayRef.current;
                const mat = overlay.material as MeshBasicMaterial;

                let targetColor = '#ffffff';
                let targetOpacity = 0;

                const mainEvent = activeEventsRef.current[0];
                if (mainEvent) {
                    targetOpacity = 0.05; // Reduced opacity for less shine
                    if (mainEvent.type === 'speed_boost') targetColor = '#00ff44';
                    else if (mainEvent.type === 'coin_rain') targetColor = '#ffdd00';
                    else if (mainEvent.type === 'perfect_zone') targetColor = '#ff00ff';
                    else if (mainEvent.type === 'obstacle_wave') targetColor = '#2e7d32';
                    else if (mainEvent.type === 'combo_multiplier') targetColor = '#ff8a32';
                }

                mat.color.lerp(blendedColor.set(targetColor), delta * 4);
                mat.opacity = MathUtils.lerp(mat.opacity, targetOpacity, delta * 4);
            }
        };

        registerGameLoopCallback('renderUpdate', callback);
        return () => unregisterGameLoopCallback('renderUpdate', callback);
    }, [distance, combo, score, status, generateEvent, triggerEventEffects, blendedColor]);

    return createPortal(
        <mesh
            ref={overlayRef}
            geometry={geometry}
            material={material}
            scale={5}
            position={[0, 0, -0.2]}
            renderOrder={9999}
        />,
        camera
    );
};
