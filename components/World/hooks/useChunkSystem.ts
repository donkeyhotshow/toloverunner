import React, { useCallback, useEffect, useRef } from 'react';
import { useStore } from '../../../store';
import { GameMode, GameObject, ObjectType } from '../../../types';
import { SAFETY_CONFIG, WIN_DISTANCE } from '../../../constants';
import { debugError } from '../../../utils/debug';
import { validatePosition, validateScale } from '../../../utils/validation';
import { gameObjectPool } from '../SharedPool';
import { Color } from 'three';
import { WEAK_BACTERIUM } from '../../../core/physics/slideKnockout';
import { CHUNK_SIZE } from '../../../core/track/TrackSystem';
import { eventBus } from '../../../utils/eventBus';
import { isFinalApproachPickup } from '../../../core/gameplay/finalApproach';

/** Дистанція впереди игрока, которую держим сгенерированной */
const CHUNK_REQUEST_MARGIN = 110;
/** Количество чанков в одном запросе */
const CHUNKS_PER_REQUEST = 8;

// Map for safer lookups
const ID_TO_TYPE_MAP: Record<number, ObjectType> = {
    0: ObjectType.OBSTACLE_JUMP,
    1: ObjectType.GENE,
    2: ObjectType.DNA_HELIX,
    3: ObjectType.OBSTACLE_JUMP,
    4: ObjectType.COIN,
    5: ObjectType.SHIELD,
    6: ObjectType.SPEED_BOOST,
    7: ObjectType.MAGNET,
    8: ObjectType.OBSTACLE_JUMP,
    9: ObjectType.OBSTACLE_SLIDE,
    10: ObjectType.OBSTACLE_DODGE,
    11: ObjectType.BACTERIA_HAPPY
};

const intToHex = (int: number) => '#' + new Color(int).getHexString();

export const useChunkSystem = (
    hasStarted: boolean,
    objectsRef: React.MutableRefObject<GameObject[]>,
    obstaclesRef: React.MutableRefObject<GameObject[]>,
    pickupsRef: React.MutableRefObject<GameObject[]>,
    totalDistanceRef: React.MutableRefObject<number>
) => {
    const procGen = useStore(state => state.procGen);
    const laneCount = useStore(state => state.laneCount);
    const biome = useStore(state => state.biome);

    const lastChunkDistance = useRef(0);
    const isProcessingChunk = useRef(false);
    const objectSequence = useRef(0);

    // Rebase the refill cursor together with the world and procedural generator.
    useEffect(() => eventBus.on('world:origin-reset', ({ offset }) => {
        if (!Number.isFinite(offset) || offset <= 0) return;
        lastChunkDistance.current = Math.max(0, lastChunkDistance.current - offset);
        procGen.shiftOrigin(offset);
    }), [procGen]);

    const handleChunkGenerated = useCallback((data: Float32Array) => {
        performance.mark('tolove:obstacles-spawned');
        try {
            performance.measure('tolove:chunk-generation', 'tolove:chunk-requested', 'tolove:obstacles-spawned');
        } catch {
            // The request mark is unavailable in isolated unit tests.
        }
        if (!data || data.length === 0) {
            isProcessingChunk.current = false;
            return;
        }

        const stride = 7; // type, x, y, z, color, height, width
        const count = Math.floor(data.length / stride);
        if (count === 0) {
            isProcessingChunk.current = false;
            return;
        }

        const MAX_OBJECTS = SAFETY_CONFIG.MAX_OBJECTS || 200;
        const currentLength = objectsRef.current.length;
        const spaceLeft = MAX_OBJECTS - currentLength;

        if (spaceLeft <= 0) {
            isProcessingChunk.current = false;
            return;
        }

        const objectsToAdd = Math.min(count, spaceLeft);

        try {
            for (let i = 0; i < objectsToAdd; i++) {
                const idx = i * stride;
                const val = data[idx] ?? 0;
                const typeIdx = Math.floor(val) || 0;
                const type = ID_TO_TYPE_MAP[typeIdx] ?? ObjectType.OBSTACLE_JUMP;

                const rawPosition: [number, number, number] = [
                    data[idx + 1] ?? 0,
                    data[idx + 2] ?? 0,
                    data[idx + 3] ?? 0
                ];
                const classicRun = useStore.getState().gameMode === GameMode.CLASSIC_3KM;
                const spawnInsideFinishCorridor = classicRun && -rawPosition[2] >= WIN_DISTANCE - 250;
                const finishCorridorEntered = classicRun && totalDistanceRef.current >= WIN_DISTANCE - 250;
                if (!isFinalApproachPickup(type) && (spawnInsideFinishCorridor || finishCorridorEntered)) continue;

                const objectId = `obj_${objectSequence.current++}`;
                const validatedScale = validateScale(1, SAFETY_CONFIG.MIN_SCALE, SAFETY_CONFIG.MAX_SCALE);

                const newObj = gameObjectPool.acquire();
                newObj.id = objectId;
                newObj.type = type;
                newObj.position = validatePosition(rawPosition);
                newObj.active = true;
                newObj.color = intToHex(data[idx + 4] ?? 0);
                newObj.scale = [validatedScale, validatedScale, validatedScale];
                const h = data[idx + 5];
                const w = data[idx + 6];
                if (h != null && Number.isFinite(h) && h > 0) newObj.height = h;
                if (w != null && Number.isFinite(w) && w > 0) newObj.width = w;

                if (type === ObjectType.BACTERIA_HAPPY) {
                    newObj.width = WEAK_BACTERIUM.width;
                    newObj.height = WEAK_BACTERIUM.height;
                }

                objectsRef.current.push(newObj);

                const isPickupType =
                    type === ObjectType.COIN ||
                    type === ObjectType.GENE ||
                    type === ObjectType.DNA_HELIX ||
                    type === ObjectType.SHIELD ||
                    type === ObjectType.SPEED_BOOST ||
                    type === ObjectType.MAGNET;

                if (isPickupType) {
                    pickupsRef.current.push(newObj);
                } else {
                    obstaclesRef.current.push(newObj);
                }
            }
        } catch (e) {
            debugError('[ChunkSystem] Error updating chunk:', e);
        }

        isProcessingChunk.current = false;
    }, [objectsRef, obstaclesRef, pickupsRef]);

    useEffect(() => {
        procGen.setCallback(handleChunkGenerated);
        return () => {
            procGen.setCallback(null);
        };
    }, [procGen, handleChunkGenerated]);

    const checkChunkGeneration = useCallback((currentTotalDistance: number) => {
        if (useStore.getState().gameMode === GameMode.CLASSIC_3KM && currentTotalDistance >= WIN_DISTANCE - 250) return;
        const threshold = lastChunkDistance.current - CHUNK_REQUEST_MARGIN;
        if (currentTotalDistance <= threshold || isProcessingChunk.current) return;
        isProcessingChunk.current = true;
        const startZ = -lastChunkDistance.current;
        if (procGen) {
            performance.mark('tolove:chunk-requested');
            procGen.requestChunk(startZ, CHUNKS_PER_REQUEST, laneCount, biome);
            lastChunkDistance.current += CHUNKS_PER_REQUEST * CHUNK_SIZE;
        } else {
            isProcessingChunk.current = false;
        }
    }, [procGen, laneCount, biome]);

    useEffect(() => {
        // The world is keyed to a run. Pause/resume, revive and lane-count
        // changes must not clear its chunks or re-create collected pickups.
        if (!hasStarted) return;
        objectsRef.current.forEach(obj => { if (obj.active) gameObjectPool.release(obj); });
        objectsRef.current = [];
        obstaclesRef.current = [];
        pickupsRef.current = [];
        lastChunkDistance.current = 0;
        objectSequence.current = 0;
        isProcessingChunk.current = true;

        // Schedule only one initial batch. Refill based on distance, not a timer
        // that preloads (then discards) hundreds of metres of the course.
        const timer = window.setTimeout(() => {
            performance.mark('tolove:track-ready');
            performance.mark('tolove:chunk-requested');
            const { laneCount: lanes, biome: stage } = useStore.getState();
            procGen.requestChunk(0, CHUNKS_PER_REQUEST, lanes, stage);
            lastChunkDistance.current = CHUNKS_PER_REQUEST * CHUNK_SIZE;
        }, 0);
        return () => window.clearTimeout(timer);
    }, [hasStarted, procGen, objectsRef, obstaclesRef, pickupsRef]);

    return {
        checkChunkGeneration
    };
};
