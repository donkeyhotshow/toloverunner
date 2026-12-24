import { InkOutline } from './InkOutline';
import React, { useRef, useMemo, useEffect } from 'react';
import { BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, InstancedMesh, Object3D, MeshToonMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { BacteriumTypes, GameObject, ObjectType, WormTypes } from '../../types';
import { WEAK_BACTERIUM } from '../../core/physics/slideKnockout';
import { bacteriaBreath, bacteriaLean, bacteriaSway, virusAttackMorph, type BacteriaTemperament } from '../../core/visual/enemyPersonality';
import { bacteriaInteractionOffset, parasitePeek } from '../../core/visual/biologicalEncounters';
import { BIOLOGIC_ENEMY_COLORS } from './organicCourse';

// Enemy greens stay distinct from the cooler slide-gate palette.
const weakBacterium = new Color(BIOLOGIC_ENEMY_COLORS.weakBacterium);
const bacteriaLowColor = new Color(BIOLOGIC_ENEMY_COLORS.bacteriaLow);
const bacteriaMidColor = new Color(BIOLOGIC_ENEMY_COLORS.bacteriaMid);
const bacteriaWallColor = new Color(BIOLOGIC_ENEMY_COLORS.bacteriaWall);
const wormNormalColor = new Color('#D94B56');
const wormAngryColor = new Color('#FF654F');
const wormBossColor = new Color('#F6C85F');
const virusLowColor = new Color('#F2A541');
const virusHighColor = new Color('#F04F67');

const virusBossColor = new Color('#A94BE0');
const WORM_TYPE_SET = new Set<string>(WormTypes);
const BACTERIA_TYPE_SET = new Set<string>(BacteriumTypes);
const PEEKING_WORM_TYPES = new Set<ObjectType>([
    ObjectType.GLOBUS_WORM,
    ObjectType.GLOBUS_VULGARIS,
    ObjectType.GLOBUS_IRRITATUS,
    ObjectType.VERMIS_ELECTRICUS,
    ObjectType.VERMIS_OSCILLANS,
]);

/** Low-poly capsid with a stable radial spike layout; built once, then instanced. */
function createSpikedVirusGeometry(): BufferGeometry {
    const asNonIndexed = (source: BufferGeometry): BufferGeometry => {
        const geometry = source.toNonIndexed();
        if (geometry !== source) source.dispose();
        return geometry;
    };
    const parts: BufferGeometry[] = [asNonIndexed(new IcosahedronGeometry(0.78, 1))];
    const up = new Vector3(0, 1, 0);
    const spikeCount = 18;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < spikeCount; i++) {
        const y = 1 - (2 * (i + 0.5)) / spikeCount;
        const radius = Math.sqrt(Math.max(0, 1 - y * y));
        const angle = i * goldenAngle;
        const direction = new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius).normalize();
        const spike = asNonIndexed(new ConeGeometry(0.14, 0.48, 6, 1));
        const transform = new Object3D();
        transform.position.copy(direction).multiplyScalar(0.78);
        transform.quaternion.setFromUnitVectors(up, direction);
        transform.updateMatrix();
        spike.applyMatrix4(transform.matrix);
        parts.push(spike);
    }

    const geometry = mergeGeometries(parts, false);
    parts.forEach(part => part.dispose());
    if (!geometry) throw new Error('Failed to merge spiked virus geometry');
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}

import { getGeometryPool } from '../../infrastructure/rendering/GeometryPool';
import { scheduleMatrixUpdate } from '../System/InstanceUpdateScheduler';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { safeDispose } from '../../utils/errorHandler';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';
import { CurveHelper } from '../../core/utils/CurveHelper';
import { applyWorldBending } from './WorldBendingShader';
import { getDynamicCullingManager } from '../../infrastructure/rendering/DynamicCullingManager';

export const BiologicEnemiesRenderer: React.FC<{
    objectsRef: React.MutableRefObject<GameObject[]>;
    totalDistanceRef: React.MutableRefObject<number>;
}> = React.memo(({ objectsRef, totalDistanceRef }) => {
    const wormMeshRef = useRef<InstancedMesh>(null);
    const bacteriaMeshRef = useRef<InstancedMesh>(null);
    const virusMeshRef = useRef<InstancedMesh>(null);
    const immuneMeshRef = useRef<InstancedMesh>(null);
    const membraneMeshRef = useRef<InstancedMesh>(null);
    const eyeMeshRef = useRef<InstancedMesh>(null);
    const pupilMeshRef = useRef<InstancedMesh>(null);

    const MAX_COUNT = 60;
    const _dummy = useMemo(() => new Object3D(), []);
    const bacteriaBumpRef = useRef(new Map<string, number>());
    const activeBacteriaRef = useRef<GameObject[]>([]);

    // Geometries
    const geoPool = getGeometryPool();
    const settings = getPerformanceManager().getQualitySettings();
    const segmentsMultiplier = settings.segmentsMultiplier;

    const wormBodyGeo = useMemo(() => geoPool.getSphereGeometry(
        1,
        Math.max(16, Math.round(16 * segmentsMultiplier)),
        Math.max(12, Math.round(12 * segmentsMultiplier))
    ), [geoPool, segmentsMultiplier]);
    const bacteriaBodyGeo = useMemo(() => geoPool.getDodecahedronGeometry(1, 0), [geoPool]);
    const virusGeo = useMemo(() => createSpikedVirusGeometry(), []);
    const immuneCellGeo = useMemo(() => geoPool.getSphereGeometry(
        1,
        Math.max(16, Math.round(16 * segmentsMultiplier)),
        Math.max(16, Math.round(16 * segmentsMultiplier))
    ), [geoPool, segmentsMultiplier]);
    const membraneGeo = useMemo(() => geoPool.getBoxGeometry(1, 1, 1), [geoPool]);
    const eyeGeo = useMemo(() => geoPool.getSphereGeometry(
        0.3,
        Math.max(12, Math.round(12 * segmentsMultiplier)),
        Math.max(12, Math.round(12 * segmentsMultiplier))
    ), [geoPool, segmentsMultiplier]);
    const pupilGeo = useMemo(() => geoPool.getSphereGeometry(
        0.12,
        Math.max(8, Math.round(8 * segmentsMultiplier)),
        Math.max(8, Math.round(8 * segmentsMultiplier))
    ), [geoPool, segmentsMultiplier]);

    // Matte comic colors; instance colors distinguish enemy archetypes.
    const wormMat = useMemo(() => {
        const mat = new MeshToonMaterial({ color: '#ffffff' });
        applyWorldBending(mat); return mat;
    }, []);
    const bacteriaMat = useMemo(() => {
        const mat = new MeshToonMaterial({ color: '#ffffff' });
        applyWorldBending(mat); return mat;
    }, []);
    const virusMat = useMemo(() => {
        const mat = new MeshToonMaterial({ color: '#ffffff' });
        applyWorldBending(mat); return mat;
    }, []);
    const immuneMat = useMemo(() => {
        const mat = new MeshToonMaterial({ color: '#D3D3D3' });
        applyWorldBending(mat); return mat;
    }, []);
    const membraneMat = useMemo(() => {
        const mat = new MeshToonMaterial({ color: '#4682B4', transparent: true, opacity: 0.5 });
        applyWorldBending(mat); return mat;
    }, []);
    const faceMat = useMemo(() => new MeshToonMaterial({ color: '#FFFFFF' }), []);
    const pupilMat = useMemo(() => new MeshToonMaterial({ color: '#000000' }), []);

    useEffect(() => {
        return () => {
            geoPool.release(wormBodyGeo);
            geoPool.release(bacteriaBodyGeo);
            virusGeo.dispose();
            geoPool.release(immuneCellGeo);
            geoPool.release(membraneGeo);
            geoPool.release(eyeGeo);
            geoPool.release(pupilGeo);
            safeDispose(wormMat);
            safeDispose(bacteriaMat);
            safeDispose(virusMat);
            safeDispose(immuneMat);
            safeDispose(membraneMat);
            safeDispose(faceMat);
            safeDispose(pupilMat);
        };
    }, [geoPool, wormBodyGeo, bacteriaBodyGeo, virusGeo, immuneCellGeo, membraneGeo, eyeGeo, pupilGeo, wormMat, bacteriaMat, virusMat, immuneMat, membraneMat, faceMat, pupilMat]);

    useEffect(() => {
        const callback = (_delta: number, time: number) => {
            const objects = objectsRef.current;
            const totalDist = totalDistanceRef.current;
            const cullLimit = getDynamicCullingManager().getSettings().objectCullDistance || 40;

            let wormCount = 0, bacteriaCount = 0, virusCount = 0, immuneCount = 0, membraneCount = 0;

            // Pair nearby bacteria in the same lane. Tiny render offsets only;
            // gameplay positions and collision bounds remain authoritative.
            const bacteriaBumps = bacteriaBumpRef.current;
            const activeBacteria = activeBacteriaRef.current;
            bacteriaBumps.clear();
            activeBacteria.length = 0;
            for (let i = 0; i < objects.length; i++) {
                const candidate = objects[i];
                if (candidate?.active && BACTERIA_TYPE_SET.has(candidate.type)) activeBacteria.push(candidate);
            }
            for (let i = 0; i < activeBacteria.length; i++) {
                const a = activeBacteria[i];
                if (!a) continue;
                for (let j = i + 1; j < activeBacteria.length; j++) {
                    const b = activeBacteria[j];
                    if (!b) continue;
                    if (Math.abs(a.position[0] - b.position[0]) > 0.55) continue;
                    const dz = b.position[2] - a.position[2];
                    if (Math.abs(dz) >= 2.8) continue;
                    const side: -1 | 1 = String(a.id) < String(b.id) ? -1 : 1;
                    const offset = bacteriaInteractionOffset(dz, side);
                    bacteriaBumps.set(a.id, Math.max(-0.14, Math.min(0.14, (bacteriaBumps.get(a.id) ?? 0) + offset)));
                    bacteriaBumps.set(b.id, Math.max(-0.14, Math.min(0.14, (bacteriaBumps.get(b.id) ?? 0) - offset)));
                }
            }

            for (let i = 0; i < objects.length; i++) {
                const obj = objects[i];
                if (!obj || !obj.active) continue;

                const worldZ = obj.position[2] + totalDist;
                if (worldZ > cullLimit || worldZ < -250) continue;

                const curve = CurveHelper.getCurveAt(worldZ);
                const localX = obj.position ? obj.position[0] : 0;
                const localY = obj.position ? obj.position[1] : 0;

                _dummy.position.set(curve.x + localX, curve.y + localY, worldZ);
                _dummy.rotation.set(0, 0, 0);
                const phase = (obj.id?.length ?? i) % 10;
                const type = obj.type;

                if (WORM_TYPE_SET.has(type)) {
                    if (wormCount >= MAX_COUNT) continue;

                    const isBossWorm = type === ObjectType.GLOBUS_BOSS || type === ObjectType.GLOBUS_MAXIMUS;
                    const isClassicWorm = type === ObjectType.GLOBUS_NORMAL || type === ObjectType.GLOBUS_ANGRY;
                    const baseX = isBossWorm ? 4.5 : isClassicWorm ? 2.2 : 1.55;
                    const baseY = isBossWorm ? 2.0 : isClassicWorm ? 1.5 : 1.15;
                    const baseZ = isBossWorm ? 12.0 : isClassicWorm ? 8.0 : 4.8;
                    const peek = PEEKING_WORM_TYPES.has(type) ? parasitePeek(worldZ, time, phase) : 1;
                    const bodyPulse = 1 + Math.sin(time * 2.15 + phase) * 0.035;
                    _dummy.scale.set(
                        baseX * (0.06 + peek * 0.94) * bodyPulse,
                        baseY * (0.72 + peek * 0.28) * bodyPulse,
                        baseZ * bodyPulse
                    );
                    _dummy.position.y = curve.y + (isBossWorm ? 1.0 : isClassicWorm ? 0.75 : 0.58)
                        + Math.sin(time * 1.65 + phase) * 0.035;
                    _dummy.rotation.x = Math.sin(time * 0.72 + phase) * 0.035;
                    _dummy.rotation.z = 0;

                    if (type === ObjectType.GLOBUS_ANGRY || type === ObjectType.GLOBUS_IRRITATUS) {
                        _dummy.position.x += Math.sin(time * 10 + phase) * 0.1;
                        _dummy.rotation.z = Math.sin(time * 5 + phase) * 0.07;
                    } else if (PEEKING_WORM_TYPES.has(type)) {
                        _dummy.rotation.z = (1 - peek) * Math.sin(time * 2.1 + phase) * 0.12;
                    }

                    _dummy.rotation.y = curve.rotY;
                    _dummy.updateMatrix();
                    const wormIndex = wormCount++;
                    const wormColor = isBossWorm
                        ? wormBossColor
                        : type === ObjectType.GLOBUS_ANGRY || type === ObjectType.GLOBUS_IRRITATUS ? wormAngryColor : wormNormalColor;
                    wormMeshRef.current?.setColorAt(wormIndex, wormColor);
                    wormMeshRef.current?.setMatrixAt(wormIndex, _dummy.matrix);

                    // Face details are separate instanced meshes, so they add no
                    // per-enemy draw calls and keep the collision geometry unchanged.
                    const eyeIdx = (wormCount - 1) * 2;
                    const faceX = _dummy.position.x;
                    const faceY = _dummy.position.y + 0.3;
                    const faceZ = _dummy.position.z + 1.1;

                    _dummy.position.set(faceX - 0.4, faceY, faceZ);
                    _dummy.scale.setScalar(0.35);
                    _dummy.updateMatrix();
                    eyeMeshRef.current?.setMatrixAt(eyeIdx, _dummy.matrix);

                    _dummy.position.z += 0.1;
                    _dummy.scale.setScalar(0.12);
                    _dummy.updateMatrix();
                    pupilMeshRef.current?.setMatrixAt(eyeIdx, _dummy.matrix);

                    _dummy.position.set(faceX + 0.4, faceY, faceZ);
                    _dummy.scale.setScalar(0.35);
                    _dummy.updateMatrix();
                    eyeMeshRef.current?.setMatrixAt(eyeIdx + 1, _dummy.matrix);

                    _dummy.position.z += 0.1;
                    _dummy.scale.setScalar(0.12);
                    _dummy.updateMatrix();
                    pupilMeshRef.current?.setMatrixAt(eyeIdx + 1, _dummy.matrix);
                }
                else if (type === ObjectType.BACTERIA_LOW || type === ObjectType.BACTERIA_MID ||
                         type === ObjectType.BACTERIA_WALL || type === ObjectType.BACTERIA_HAPPY) {
                    if (bacteriaCount >= MAX_COUNT) continue;

                    const temperament: BacteriaTemperament = type === ObjectType.BACTERIA_LOW
                        ? 'lazy'
                        : type === ObjectType.BACTERIA_MID
                            ? 'nervous'
                            : type === ObjectType.BACTERIA_WALL ? 'confident' : 'playful';
                    const breathe = bacteriaBreath(temperament, time, phase);
                    const interactionBump = bacteriaBumps.get(obj.id) ?? 0;
                    _dummy.position.x += bacteriaSway(temperament, time, phase) + interactionBump;
                    if (type === ObjectType.BACTERIA_HAPPY) {
                        _dummy.scale.set(WEAK_BACTERIUM.width * 0.64 * breathe, WEAK_BACTERIUM.height * 0.64 * breathe, WEAK_BACTERIUM.halfDepth * 1.28 * breathe);
                        _dummy.position.y = curve.y + WEAK_BACTERIUM.height * 0.64;
                        _dummy.rotation.z = bacteriaLean(temperament, time, phase) + interactionBump * 0.35;
                    } else if (type === ObjectType.BACTERIA_WALL) {
                        _dummy.scale.set(3.0 * breathe, 4.0 * breathe, 2.0 * breathe);
                        _dummy.position.y = curve.y + 2.0;
                        _dummy.rotation.z = bacteriaLean(temperament, time, phase);
                    } else if (type === ObjectType.BACTERIA_LOW) {
                        _dummy.scale.set(1.5 * breathe, 0.8 * breathe, 1.5 * breathe);
                        _dummy.position.y = curve.y + 0.4;
                        _dummy.rotation.z = bacteriaLean(temperament, time, phase);
                    } else {
                        _dummy.scale.set(1.8 * breathe, 1.2 * breathe, 1.8 * breathe);
                        _dummy.position.y = curve.y + 0.6;
                        _dummy.rotation.z = bacteriaLean(temperament, time, phase);
                    }

                    _dummy.updateMatrix();
                    const bacteriaColor = type === ObjectType.BACTERIA_HAPPY
                        ? weakBacterium
                        : type === ObjectType.BACTERIA_WALL
                            ? bacteriaWallColor
                            : type === ObjectType.BACTERIA_LOW ? bacteriaLowColor : bacteriaMidColor;
                    bacteriaMeshRef.current?.setColorAt(bacteriaCount, bacteriaColor);
                    bacteriaMeshRef.current?.setMatrixAt(bacteriaCount++, _dummy.matrix);
                }
                else if ((type as ObjectType) === ObjectType.VIRUS_KILLER_LOW || type === ObjectType.VIRUS_KILLER_HIGH || type === ObjectType.VIRUS_KILLER) {
                    if (virusCount >= MAX_COUNT) continue;

                    if (type === ObjectType.VIRUS_KILLER_HIGH) {
                        _dummy.scale.set(3.0, 3.0, 3.0);
                        _dummy.position.y = curve.y + 2.0;
                    } else {
                        _dummy.scale.set(2.0, 2.0, 2.0);
                        _dummy.position.y = curve.y + 1.0;
                    }

                    const morph = virusAttackMorph(worldZ, time, phase);
                    // Attack morph scales the complete capsid uniformly. Opposing
                    // per-axis factors flattened the near-field virus at close range.
                    _dummy.scale.multiplyScalar(1 + morph * 0.12);
                    _dummy.rotation.set(time * 2 + morph * 0.08, time * 2.5, morph * 0.06);
                    _dummy.updateMatrix();
                    const virusColor = type === ObjectType.VIRUS_KILLER_HIGH
                        ? virusHighColor
                        : type === ObjectType.VIRUS_KILLER ? virusBossColor : virusLowColor;
                    virusMeshRef.current?.setColorAt(virusCount, virusColor);
                    virusMeshRef.current?.setMatrixAt(virusCount++, _dummy.matrix);
                }
                else if (type === ObjectType.IMMUNE_PATROL) {
                    if (immuneCount >= MAX_COUNT) continue;

                    _dummy.scale.set(2.5, 2.5, 2.5);
                    _dummy.position.y = curve.y + 1.25;
                    _dummy.position.x += Math.sin(time + phase) * 1.5;
                    _dummy.rotation.set(0, time, 0);
                    _dummy.updateMatrix();
                    immuneMeshRef.current?.setMatrixAt(immuneCount++, _dummy.matrix);
                }
                else if (type === ObjectType.MEMBRANE_WALL || type === ObjectType.CELL_MEMBRANE) {
                    if (membraneCount >= MAX_COUNT) continue;

                    _dummy.position.y = curve.y + 2.0;
                    _dummy.scale.set(5.5, 4.0, 0.5);
                    _dummy.rotation.y = curve.rotY;
                    _dummy.updateMatrix();
                    membraneMeshRef.current?.setMatrixAt(membraneCount++, _dummy.matrix);
                }
            }

            if (wormMeshRef.current) {
                wormMeshRef.current.count = wormCount;
                if (wormCount > 0) {
                    if (wormMeshRef.current.instanceColor) wormMeshRef.current.instanceColor.needsUpdate = true;
                    scheduleMatrixUpdate(wormMeshRef.current);
                }
            }
            if (bacteriaMeshRef.current) {
                bacteriaMeshRef.current.count = bacteriaCount;
                if (bacteriaCount > 0) {
                    if (bacteriaMeshRef.current.instanceColor) bacteriaMeshRef.current.instanceColor.needsUpdate = true;
                    scheduleMatrixUpdate(bacteriaMeshRef.current);
                }
            }
            if (virusMeshRef.current) {
                virusMeshRef.current.count = virusCount;
                if (virusCount > 0) {
                    if (virusMeshRef.current.instanceColor) virusMeshRef.current.instanceColor.needsUpdate = true;
                    scheduleMatrixUpdate(virusMeshRef.current);
                }
            }
            if (immuneMeshRef.current) {
                immuneMeshRef.current.count = immuneCount;
                if (immuneCount > 0) scheduleMatrixUpdate(immuneMeshRef.current);
            }
            if (membraneMeshRef.current) {
                membraneMeshRef.current.count = membraneCount;
                if (membraneCount > 0) scheduleMatrixUpdate(membraneMeshRef.current);
            }

            if (eyeMeshRef.current) {
                eyeMeshRef.current.count = wormCount * 2;
                if (wormCount > 0) scheduleMatrixUpdate(eyeMeshRef.current);
            }
            if (pupilMeshRef.current) {
                pupilMeshRef.current.count = wormCount * 2;
                if (wormCount > 0) scheduleMatrixUpdate(pupilMeshRef.current);
            }
        };

        registerGameLoopCallback('renderUpdate', callback);
        return () => unregisterGameLoopCallback('renderUpdate', callback);
    }, [objectsRef, totalDistanceRef, MAX_COUNT, _dummy]);

    return (
        <group>
            <instancedMesh ref={wormMeshRef} args={[wormBodyGeo, wormMat, MAX_COUNT]} frustumCulled={false}>
                <InkOutline name="wormCellInk" pixels={2.3} inkColor="#241322" rimColor="#FFE8C8" rimPixels={2.8} rimName="wormCellRim" />
            </instancedMesh>

            <instancedMesh ref={bacteriaMeshRef} args={[bacteriaBodyGeo, bacteriaMat, MAX_COUNT]} frustumCulled={false}>
                <InkOutline name="bacteriaCellInk" pixels={2.3} inkColor="#241322" rimColor="#FFE8C8" rimPixels={2.8} rimName="bacteriaCellRim" />
            </instancedMesh>

            <instancedMesh ref={virusMeshRef} args={[virusGeo, virusMat, MAX_COUNT]} frustumCulled={false}>
                <InkOutline name="virusCellInk" pixels={2.3} inkColor="#241322" rimColor="#FFE8C8" rimPixels={2.8} rimName="virusCellRim" />
            </instancedMesh>

            <instancedMesh ref={immuneMeshRef} args={[immuneCellGeo, immuneMat, MAX_COUNT]} frustumCulled={false}>
                <InkOutline name="immuneCellInk" pixels={2.3} inkColor="#241322" rimColor="#FFE8C8" rimPixels={2.8} rimName="immuneCellRim" />
            </instancedMesh>

            <instancedMesh ref={membraneMeshRef} args={[membraneGeo, membraneMat, MAX_COUNT]} frustumCulled={false} />

            <instancedMesh ref={eyeMeshRef} args={[eyeGeo, faceMat, MAX_COUNT * 2]} frustumCulled={false} />
            <instancedMesh ref={pupilMeshRef} args={[pupilGeo, pupilMat, MAX_COUNT * 2]} frustumCulled={false} />
        </group>
    );
});
