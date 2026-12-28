/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * InstancedLevelObjects - High quality instanced objects with better materials and animations
 */

import { alignLifecycleSlot } from '../../core/visual/pickupLifecycleSlots';
import { coinPerspectiveScale } from '../../core/visual/coinPerspectiveScale';
import React, { useRef, useMemo, useEffect } from 'react';
import { Color, MeshBasicMaterial, Object3D, MeshToonMaterial, TorusGeometry } from 'three';
import { InstancedMesh } from 'three';
import { createGenePickup } from './genePickup';
import { InkOutline } from './InkOutline';
import { GameObject, GameStatus, ObjectType } from '../../types';
import { SAFETY_CONFIG, SHOP_BALANCE } from '../../constants';
import { useStore } from '../../store';
import { createComicPickup } from './comicPickups';
import { scheduleMatrixUpdate } from '../System/InstanceUpdateScheduler';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { safeDispose } from '../../utils/errorHandler';

import { CurveHelper } from '../../core/utils/CurveHelper';
import { applyWorldBending } from './WorldBendingShader';
import { getPerformanceManager, QualityLevel } from '../../infrastructure/performance/PerformanceManager';
import { beginMagnetPull, endMagnetPull, beginPickupCollect, createPickupAnimationState, resetPickupAnimation, advancePickupAnimation, writePickupAnimation, type PickupAnimationOutput } from '../../core/visual/pickupAnimationState';

export const InstancedLevelObjects: React.FC<{
    pickupsRef: React.MutableRefObject<GameObject[]>;
    totalDistanceRef: React.MutableRefObject<number>;
}> = React.memo(({ pickupsRef, totalDistanceRef }) => {
    const coinMeshRef = useRef<InstancedMesh>(null);
    const geneMeshRef = useRef<InstancedMesh>(null);
    const shieldMeshRef = useRef<InstancedMesh>(null);
    const boostMeshRef = useRef<InstancedMesh>(null);
    const magnetMeshRef = useRef<InstancedMesh>(null);
    const powerupRingRef = useRef<InstancedMesh>(null);

    const MAX_COUNT = SAFETY_CONFIG.MAX_OBJECTS;
    const pm = getPerformanceManager();

    const _USE_FRUSTUM_CULLING = pm.getCurrentQuality() !== QualityLevel.ULTRA;

    const _dummy = useMemo(() => new Object3D(), []);
    const pickupLifecycle = useMemo(() => Array.from({ length: MAX_COUNT }, (_, index) => ({
        id: '',
        state: createPickupAnimationState(index * 0.73),
        output: { phase: 'TRACK_IDLE' as const, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 } as PickupAnimationOutput,
    })), [MAX_COUNT]);

    useEffect(() => {
        const unsubscribe = useStore.subscribe((state, previous) => {
            if (state.status === previous.status || state.status === GameStatus.PLAYING) return;
            for (let i = 0; i < pickupLifecycle.length; i++) {
                const lifecycle = pickupLifecycle[i]!;
                resetPickupAnimation(lifecycle.state);
                lifecycle.id = '';
            }
        });
        return unsubscribe;
    }, [pickupLifecycle]);

    const coinGeo = useMemo(() => createComicPickup('coin'), []);
    const geneGeo = useMemo(() => createGenePickup(), []);
    const shieldGeo = useMemo(() => createComicPickup('shield'), []);
    const boostGeo = useMemo(() => createComicPickup('boost'), []);
    const magnetGeo = useMemo(() => createComicPickup('magnet'), []);
    const powerupRingGeo = useMemo(() => new TorusGeometry(0.72, 0.035, 8, 28), []);
    const powerupRingMat = useMemo(() => new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.76, depthWrite: false, toneMapped: true }), []);
    const ringColors = useMemo(() => ({ shield: new Color('#63dfff'), boost: new Color('#ff9a32'), magnet: new Color('#d27aff') }), []);

    const coinMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#B8860B',
            emissiveIntensity: 0.20 // Readable gold on #3a253c fog without flattening volume
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const geneMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#00CED1',
            emissive: '#008B8B',
            emissiveIntensity: 0.08
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const shieldMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#00008B',
            emissiveIntensity: 0.10
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const boostMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#8B0000',
            emissiveIntensity: 0.10
        });
        applyWorldBending(mat);
        return mat;
    }, []);
    const magnetMat = useMemo(() => {
        const mat = new MeshToonMaterial({
            color: '#FFFFFF', vertexColors: true,
            emissive: '#4B0082',
            emissiveIntensity: 0.10
        });
        applyWorldBending(mat);
        return mat;
    }, []);

    useEffect(() => {
        [coinMeshRef, geneMeshRef, shieldMeshRef, boostMeshRef, magnetMeshRef, powerupRingRef].forEach(ref => {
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
            [coinGeo, shieldGeo, boostGeo, magnetGeo, geneGeo, powerupRingGeo].forEach(g => g.dispose());
            [coinMat, geneMat, shieldMat, boostMat, magnetMat, powerupRingMat].forEach(m => safeDispose(m));
        };
    }, [coinGeo, geneGeo, shieldGeo, boostGeo, magnetGeo, powerupRingGeo, coinMat, geneMat, shieldMat, boostMat, magnetMat, powerupRingMat]);

    useEffect(() => {
        const curveCache = new Map<number, { x: number; rotY: number }>();

        const callback = (_delta: number, time: number) => {
            const pickups = pickupsRef.current;
            const totalDist = totalDistanceRef.current;
            const gameState = useStore.getState();
            const playerPosition = gameState.localPlayerState?.position;
            const magnetRadius = gameState.status === GameStatus.PLAYING && gameState.magnetActive
                ? 15 + Math.max(0, Math.min(SHOP_BALANCE.maxMagnetLevel, gameState.magnetLevel)) * SHOP_BALANCE.magnetRadiusPerLevel + gameState.endlessUpgrades.geneMagnet * 1.5
                : 0;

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

            let coinCount = 0, geneCount = 0, shieldCount = 0, boostCount = 0, magnetCount = 0, ringCount = 0;

            curveCache.clear();

            for (let i = 0; i < pickups.length; i++) {
                const obj = pickups[i];
                const slotIndex = i % MAX_COUNT;
                if (obj && obj.active) alignLifecycleSlot(pickupLifecycle, slotIndex, obj.id);
                const lifecycle = pickupLifecycle[slotIndex]!;
                if (!obj || !obj.active) {
                    if (lifecycle.id) {
                        resetPickupAnimation(lifecycle.state);
                        lifecycle.id = '';
                    }
                    continue;
                }
                if (lifecycle.id !== obj.id) {
                    lifecycle.id = obj.id;
                    resetPickupAnimation(lifecycle.state);
                    lifecycle.state.phase = 'TRACK_IDLE';
                }
                const magnetActiveForPickup = magnetRadius > 0 && playerPosition !== undefined;
                let insideMagnetRadius = false;
                if (magnetActiveForPickup) {
                    const dx = playerPosition[0] - obj.position[0];
                    const dy = playerPosition[1] - obj.position[1];
                    const dz = -(obj.position[2] + totalDist);
                    insideMagnetRadius = dx * dx + dy * dy + dz * dz < magnetRadius * magnetRadius;
                }

                if (gameState.status === GameStatus.PLAYING && obj.collecting && obj.collecting > 0) {
                    beginPickupCollect(lifecycle.state);
                } else if (lifecycle.state.phase === 'MAGNET_PULL' && !insideMagnetRadius) {
                    endMagnetPull(lifecycle.state);
                } else if (insideMagnetRadius && lifecycle.state.phase === 'TRACK_IDLE') {
                    beginMagnetPull(lifecycle.state);
                }
                advancePickupAnimation(lifecycle.state, _delta);
                writePickupAnimation(lifecycle.state, time, lifecycle.output);
                if (lifecycle.output.phase === 'POOLED') continue;
                const worldZ = obj.position[2] + totalDist;
                if (worldZ > CULL_BEHIND || worldZ < CULL_AHEAD) continue;

                const curve = CurveHelper.getCurveAt(worldZ);

                _dummy.position.set(curve.x + obj.position[0], obj.position[1] + (obj.type === ObjectType.COIN ? .16 : .43), worldZ + lifecycle.output.depth);
                const phase = lifecycle.state.elapsed * 3.6 + lifecycle.state.seed + obj.position[2] * 0.08;
                const pulse = (1.0 + Math.sin(phase) * 0.09) * lifecycle.output.squash * lifecycle.output.opacity;
                _dummy.position.y += lifecycle.output.bob + Math.sin(phase * 0.72) * (obj.type === ObjectType.COIN ? 0.035 : 0.085);
                _dummy.scale.setScalar(pulse);
                _dummy.rotation.set(0, lifecycle.output.spin + curve.rotY, 0);

                if (obj.type === ObjectType.COIN) {
                    if (coinCount >= MAX_COUNT / 2) continue;
                    _dummy.rotation.y = lifecycle.output.spin + obj.position[2] * .075;
                    _dummy.rotation.x = Math.sin(phase * 0.5) * 0.055;
                    _dummy.rotation.z = .08;
                    _dummy.position.y += Math.sin(lifecycle.state.elapsed * 3.1 + lifecycle.state.seed + obj.position[2] * .24) * .072;
                    const coinSize = coinPerspectiveScale(worldZ, obj.position[0]);
                    _dummy.scale.set(coinSize * pulse, coinSize * pulse * (0.82 + lifecycle.output.squash * 0.18), coinSize * pulse);
                    _dummy.updateMatrix();
                    coinMeshRef.current?.setMatrixAt(coinCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.GENE || obj.type === ObjectType.DNA_HELIX) {
                    if (geneCount >= MAX_COUNT / 4) continue;
                    _dummy.rotation.x = .11;
                    _dummy.rotation.y = lifecycle.output.spin + lifecycle.state.seed;
                    _dummy.rotation.z = Math.sin(phase * 0.6) * 0.08;
                    _dummy.scale.setScalar(0.72 * pulse);
                    _dummy.updateMatrix();
                    geneMeshRef.current?.setMatrixAt(geneCount++, _dummy.matrix);
                } else if (obj.type === ObjectType.SHIELD) {
                    if (shieldCount >= MAX_COUNT / 8) continue;
                    _dummy.scale.setScalar(1.34 * pulse);
                    _dummy.updateMatrix();
                    shieldMeshRef.current?.setMatrixAt(shieldCount++, _dummy.matrix);
                    _dummy.scale.setScalar(1.72 * pulse);
                    _dummy.rotation.set(.24, lifecycle.output.spin + lifecycle.state.seed * .3, .12);
                    _dummy.updateMatrix();
                    powerupRingRef.current?.setMatrixAt(ringCount, _dummy.matrix);
                    powerupRingRef.current?.setColorAt(ringCount++, ringColors.shield);
                } else if (obj.type === ObjectType.SPEED_BOOST) {
                    if (boostCount >= MAX_COUNT / 8) continue;
                    _dummy.rotation.set(.08 + Math.sin(phase) * .06, time * 1.8 + i * .4, -.14);
                    _dummy.scale.setScalar(1.3 * pulse);
                    _dummy.updateMatrix();
                    boostMeshRef.current?.setMatrixAt(boostCount++, _dummy.matrix);
                    _dummy.scale.setScalar(1.72 * pulse);
                    _dummy.rotation.set(.28, lifecycle.output.spin + lifecycle.state.seed * .4, -.2);
                    _dummy.updateMatrix();
                    powerupRingRef.current?.setMatrixAt(ringCount, _dummy.matrix);
                    powerupRingRef.current?.setColorAt(ringCount++, ringColors.boost);
                } else if (obj.type === ObjectType.MAGNET) {
                    if (magnetCount >= MAX_COUNT / 8) continue;
                    _dummy.rotation.set(.06 + Math.sin(phase) * .07, time * 2.25 + i * .4, Math.sin(phase * .8) * .16);
                    _dummy.scale.setScalar(1.3 * pulse);
                    _dummy.updateMatrix();
                    magnetMeshRef.current?.setMatrixAt(magnetCount++, _dummy.matrix);
                    _dummy.scale.setScalar(1.72 * pulse);
                    _dummy.rotation.set(.34, lifecycle.output.spin + lifecycle.state.seed * .4, .18);
                    _dummy.updateMatrix();
                    powerupRingRef.current?.setMatrixAt(ringCount, _dummy.matrix);
                    powerupRingRef.current?.setColorAt(ringCount++, ringColors.magnet);
                }
            }

            for (let i = pickups.length; i < pickupLifecycle.length; i++) {
                const lifecycle = pickupLifecycle[i]!;
                if (lifecycle.id) {
                    resetPickupAnimation(lifecycle.state);
                    lifecycle.id = '';
                }
            }

            if (coinMeshRef.current) coinMeshRef.current.count = coinCount;
            if (geneMeshRef.current) geneMeshRef.current.count = geneCount;
            if (shieldMeshRef.current) shieldMeshRef.current.count = shieldCount;
            if (boostMeshRef.current) boostMeshRef.current.count = boostCount;
            if (magnetMeshRef.current) magnetMeshRef.current.count = magnetCount;
            if (powerupRingRef.current) {
                powerupRingRef.current.count = ringCount;
                if (powerupRingRef.current.instanceColor) powerupRingRef.current.instanceColor.needsUpdate = true;
            }

            if (coinMeshRef.current) scheduleMatrixUpdate(coinMeshRef.current);
            if (geneMeshRef.current) scheduleMatrixUpdate(geneMeshRef.current);
            if (shieldMeshRef.current) scheduleMatrixUpdate(shieldMeshRef.current);
            if (boostMeshRef.current) scheduleMatrixUpdate(boostMeshRef.current);
            if (magnetMeshRef.current) scheduleMatrixUpdate(magnetMeshRef.current);
            if (powerupRingRef.current) scheduleMatrixUpdate(powerupRingRef.current);
        };

        registerGameLoopCallback('renderUpdate', callback);
        return () => unregisterGameLoopCallback('renderUpdate', callback);
    }, [pickupsRef, totalDistanceRef, MAX_COUNT, _dummy, ringColors, pm, pickupLifecycle]);

    return (
        <group>
            <instancedMesh ref={coinMeshRef} args={[coinGeo, coinMat, MAX_COUNT / 2]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="CoinInk" pixels={1.05} inkColor="#21122E" />
            </instancedMesh>
            <instancedMesh ref={geneMeshRef} args={[geneGeo, geneMat, MAX_COUNT / 4]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="GeneInk" pixels={1.05} inkColor="#21122E" />
            </instancedMesh>
            <instancedMesh ref={shieldMeshRef} args={[shieldGeo, shieldMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="ShieldInk" pixels={1.15} inkColor="#21122E" />
            </instancedMesh>
            <instancedMesh ref={boostMeshRef} args={[boostGeo, boostMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="BoostInk" pixels={1.15} inkColor="#21122E" />
            </instancedMesh>
            <instancedMesh ref={magnetMeshRef} args={[magnetGeo, magnetMat, MAX_COUNT / 8]} frustumCulled={false} renderOrder={8}>
                <InkOutline name="MagnetInk" pixels={1.15} inkColor="#21122E" />
            </instancedMesh>
            <instancedMesh ref={powerupRingRef} args={[powerupRingGeo, powerupRingMat, MAX_COUNT / 2]} frustumCulled={false} renderOrder={9} />
        </group>
    );
});


export default InstancedLevelObjects;
