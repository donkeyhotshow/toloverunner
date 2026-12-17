/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * InstancedLevelObjects - High quality instanced objects with better materials and animations
 */

import React, { useRef, useMemo, useEffect } from 'react';
import { Object3D, MeshToonMaterial } from 'three';
import { InstancedMesh } from 'three';
import { createGenePickup } from './genePickup';
import { InkOutline } from './InkOutline';
import { GameObject, ObjectType } from '../../types';
import { SAFETY_CONFIG } from '../../constants';
import { createComicPickup } from './comicPickups';
import { scheduleMatrixUpdate } from '../System/InstanceUpdateScheduler';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { safeDispose } from '../../utils/errorHandler';

import { CurveHelper } from '../../core/utils/CurveHelper';
import { applyWorldBending } from './WorldBendingShader';
import { getPerformanceManager, QualityLevel } from '../../infrastructure/performance/PerformanceManager';

export const InstancedLevelObjects: React.FC<{
    pickupsRef: React.MutableRefObject<GameObject[]>;
    totalDistanceRef: React.MutableRefObject<number>;
}> = React.memo(({ pickupsRef, totalDistanceRef }) => {
    const coinMeshRef = useRef<InstancedMesh>(null);
    const geneMeshRef = useRef<InstancedMesh>(null);
    const shieldMeshRef = useRef<InstancedMesh>(null);
    const boostMeshRef = useRef<InstancedMesh>(null);
    const magnetMeshRef = useRef<InstancedMesh>(null);

    const MAX_COUNT = SAFETY_CONFIG.MAX_OBJECTS;
    const pm = getPerformanceManager();

    // Smart culling: use frustum culling for performance
    // Only disable for very high quality mode where we want everything visible
    const _USE_FRUSTUM_CULLING = pm.getCurrentQuality() !== QualityLevel.ULTRA;

    // PERF: Pre-allocated objects to avoid GC pressure
    const _dummy = useMemo(() => new Object3D(), []);

    // GEOMETRIES
    const coinGeo = useMemo(() => createComicPickup('coin'), []);
    const geneGeo = useMemo(() => createGenePickup(), []);
    const shieldGeo = useMemo(() => createComicPickup('shield'), []);
    const boostGeo = useMemo(() => createComicPickup('boost'), []);
    const magnetGeo = useMemo(() => createComicPickup('magnet'), []);

    // MATERIALS
    // MATERIALS (Matte Cartoon Style)
    const coinMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#B8860B', // Dark Goldenrod shadow
            emissiveIntensity: 0.2 // Low emission, just for color pop
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const geneMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#00CED1', // Dark Turquoise
            emissive: '#008B8B',
            emissiveIntensity: 0.2
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const shieldMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#00008B',
            emissiveIntensity: 0.24
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const boostMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#8B0000',
            emissiveIntensity: 0.2
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const magnetMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#4B0082',
            emissiveIntensity: 0.2
        });
        applyWorldBending(mat);
        return mat;
    }, []);

    // Instanced meshes are updated by the shared game-loop callback, not by React.
    // Make that contract explicit so pooled power-ups cannot inherit a stale hidden
    // flag or skip the first matrix/material upload on iOS/WebGL.
    useEffect(() => {
        [coinMeshRef, geneMeshRef, shieldMeshRef, boostMeshRef, magnetMeshRef].forEach(ref => {
            const mesh = ref.current;
            if (!mesh) return;
            mesh.visible = true;
            mesh.matrixAutoUpdate = false;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            materials.forEach(material => { material.needsUpdate = true; });
        });
    }, []);

    useEffect(() => {
        return () => {
            [coinGeo, shieldGeo, boostGeo, magnetGeo, geneGeo].forEach(g => g.dispose());
            [coinMat, geneMat, shieldMat, boostMat, magnetMat].forEach(m => safeDispose(m));
        };
    }, [coinGeo, geneGeo, shieldGeo, boostGeo, magnetGeo, coinMat, geneMat, shieldMat, boostMat, magnetMat]);

    useEffect(() => {
        // PERF: Cache for curve calculations
        const curveCache = new Map<number, { x: number; rotY: number }>();

        const callback = (_delta: number, time: number) => {
            const pickups = pickupsRef.current;
            const totalDist = totalDistanceRef.current;

            // PERF: Dynamic culling based on quality settings
            const quality = pm.getCurrentQuality();
            let cullBehind = 50;
            let cullAhead = -158;
            
            if (quality === QualityLevel.LOW) {
                cullBehind = 30;
                cullAhead = -132;
            } else if (quality === QualityLevel.MEDIUM) {
                cullBehind = 40;
                cullAhead = -145;
            }
            
            const CULL_BEHIND = cullBehind;
            const CULL_AHEAD = cullAhead;

            let coinCount = 0, geneCount = 0, shieldCount = 0, boostCount = 0, magnetCount = 0;

            // PERF: Clear curve cache each frame
            curveCache.clear();

            for (let i = 0; i < pickups.length; i++) {
                const obj = pickups[i];
                if (!obj || !obj.active) continue;
                const worldZ = obj.position[2] + totalDist;
                if (worldZ > CULL_BEHIND || worldZ < CULL_AHEAD) continue;

                const curve = CurveHelper.getCurveAt(worldZ);

                _dummy.position.set(curve.x + obj.position[0], obj.position[1] + (obj.type === ObjectType.COIN ? .16 : .43), worldZ);
                const remaining = obj.collecting ?? 0;
                const collectScale = remaining > 0 ? Math.min(1, (remaining / 0.35) ** 3) : 1;
                if (remaining > 0) {
                    _dummy.position.y += (1 - remaining / 0.35) * 0.75;
                }
                const phase = time * 3.6 + i * 0.73 + obj.position[2] * 0.08;
                const pulse = (1.0 + Math.sin(phase) * 0.09) * collectScale;
                _dummy.position.y += Math.sin(phase * 0.72) * (obj.type === ObjectType.COIN ? 0.035 : 0.085);
                _dummy.scale.setScalar(pulse);
                _dummy.rotation.set(0, time * 4 + i + curve.rotY, 0);

                if (obj.type === ObjectType.COIN) {
                    if (coinCount >= MAX_COUNT / 2) continue;
                    // Keep the medallion readable up close without masking enemy silhouettes in depth.
                    _dummy.rotation.y = time * 3.4 + obj.position[2] * .075;
                    _dummy.rotation.x = Math.sin(phase * 0.5) * 0.055;
                    _dummy.rotation.z = .08;
                    _dummy.position.y += Math.sin(time * 3.1 + obj.position[2] * .24) * .072;
                    const coinSize = Math.max(.49, .64 - Math.max(0, -worldZ - 22) * .0024);
                    _dummy.scale.setScalar(coinSize * pulse);
                    _dummy.updateMatrix();
                    coinMeshRef.current?.setMatrixAt(coinCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.GENE || obj.type === ObjectType.DNA_HELIX) {
                    if (geneCount >= MAX_COUNT / 4) continue;
                    _dummy.rotation.x = .11;
                    _dummy.rotation.y = time * 2.8 + i;
                    _dummy.rotation.z = Math.sin(phase * 0.6) * 0.08;
                    _dummy.updateMatrix();
                    geneMeshRef.current?.setMatrixAt(geneCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.SHIELD) {
                    if (shieldCount >= MAX_COUNT / 8) continue;
                    _dummy.scale.setScalar(1.2 * pulse);
                    _dummy.updateMatrix();
                    shieldMeshRef.current?.setMatrixAt(shieldCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.SPEED_BOOST) {
                    if (boostCount >= MAX_COUNT / 8) continue;
                    _dummy.rotation.set(.08 + Math.sin(phase) * .06, time * 1.8 + i * .4, -.14);
                    _dummy.scale.setScalar(1.12 * pulse);
                    _dummy.updateMatrix();
                    boostMeshRef.current?.setMatrixAt(boostCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.MAGNET) {
                    if (magnetCount >= MAX_COUNT / 8) continue;
                    _dummy.rotation.set(.06 + Math.sin(phase) * .07, time * 2.25 + i * .4, Math.sin(phase * .8) * .16);
                    _dummy.updateMatrix();
                    magnetMeshRef.current?.setMatrixAt(magnetCount++, _dummy.matrix);
                }
            }

            if (coinMeshRef.current) coinMeshRef.current.count = coinCount;
            if (geneMeshRef.current) geneMeshRef.current.count = geneCount;
            if (shieldMeshRef.current) shieldMeshRef.current.count = shieldCount;
            if (boostMeshRef.current) boostMeshRef.current.count = boostCount;
            if (magnetMeshRef.current) magnetMeshRef.current.count = magnetCount;

            // PERF: Batch matrix updates
            [coinMeshRef, geneMeshRef, shieldMeshRef, boostMeshRef, magnetMeshRef].forEach(ref => {
                if (ref.current) scheduleMatrixUpdate(ref.current);
            });
        };

        registerGameLoopCallback('renderUpdate', callback);
        return () => unregisterGameLoopCallback('renderUpdate', callback);
    }, [pickupsRef, totalDistanceRef, MAX_COUNT, _dummy]);

    return (
        <group>
            {/* Pickups */}
            <instancedMesh ref={coinMeshRef} args={[coinGeo, coinMat, MAX_COUNT / 2]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="CoinInk" pixels={1.8} />
            </instancedMesh>
            <instancedMesh ref={geneMeshRef} args={[geneGeo, geneMat, MAX_COUNT / 4]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="GeneInk" pixels={1.8} />
            </instancedMesh>
            <instancedMesh ref={shieldMeshRef} args={[shieldGeo, shieldMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="ShieldInk" pixels={1.8} />
            </instancedMesh>
            <instancedMesh ref={boostMeshRef} args={[boostGeo, boostMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="BoostInk" pixels={1.8} />
            </instancedMesh>
            <instancedMesh ref={magnetMeshRef} args={[magnetGeo, magnetMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="MagnetInk" pixels={1.8} />
            </instancedMesh>
        </group>
    );
});


export default InstancedLevelObjects;
