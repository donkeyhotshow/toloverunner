/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import { useRef, useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector2, Vector3, type Group } from 'three';
import { visualDelta } from '../../utils/visualTime';
import { WIN_DISTANCE } from '../../constants';
import { GameStatus } from '../../types';
import { useStore } from '../../store';
import { InkOutline } from './InkOutline';
import { distantEggZ, EGG_HEIGHT, EGG_HORIZON_SCALE, finishEggApproachProgress, horizonEggScale, screenSpaceEggScale } from './organicCourse';
import { EGG_MOUTH_Y, EGG_MOUTH_Z } from './finishChoreography';
import { isHidden } from '../../utils/debugHideFlags';

const profile = [
    [0, -3.05], [1.02, -2.88], [1.9, -2.45], [2.52, -1.8], [2.78, -0.94],
    [2.76, -0.16], [2.54, 0.70], [2.14, 1.50], [1.64, 2.24], [1.09, 2.82],
    [0.55, 3.15], [0, 3.26],
].map(([r, y]) => new Vector2(r, y));
const JELLY_BUMPS = Array.from({ length: 16 }, (_, i) => {
    const a = i * Math.PI / 8;
    return { x: Math.cos(a) * 2.66, y: Math.sin(a) * 2.79, a, size: .42 + .11 * (i % 3) };
});
const SPECKLES = [
    [-1.62, -1.44, 1.13, .10], [-2.0, -1.03, 1.03, .08], [-1.87, -.76, 1.11, .09],
    [1.82, -1.51, 1.07, .12], [2.14, -1.09, 1.0, .075], [1.69, -2.0, .90, .085],
] as const;

export function FinishEgg({ distanceRef }: { distanceRef: MutableRefObject<number> }) {
    const group = useRef<Group>(null);
    const t = useRef(0);
    const motion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
    const corona = useRef<Group>(null);
    const matrix = useRef<Group>(null);
    const eggWorldPosition = useRef(new Vector3());
    const cameraWorldPosition = useRef(new Vector3());
    useFrame(({ camera, size }, dt) => {
        const landmark = group.current;
        const { status } = useStore.getState();
        if (!landmark || document.hidden) return;
        const reduced = motion.matches;
        if (!reduced && (status === GameStatus.PLAYING || status === GameStatus.FINISHING)) t.current += visualDelta(dt, .05);
        if (corona.current) {
            corona.current.rotation.z = reduced ? 0 : Math.sin(t.current * 1.24) * .045;
            const pulse = reduced ? 1 : 1 + Math.sin(t.current * 2.43) * .027;
            corona.current.scale.set(1 / pulse, pulse, 1);
        }
        if (matrix.current) matrix.current.rotation.z = reduced ? 0 : Math.cos(t.current * .94) * .09;
        // The egg is a permanent horizon landmark in every mode. Keep its
        // world-space distance fixed throughout the run; FinishDirector owns
        // the only approach animation once the finish state begins.
        if (status === GameStatus.FINISHING || status === GameStatus.VICTORY) return;
        landmark.visible = true;
        const remainingDistance = Math.max(0, WIN_DISTANCE - distanceRef.current);
        const approach = finishEggApproachProgress(remainingDistance);
        const beaconScale = horizonEggScale(remainingDistance, WIN_DISTANCE);
        landmark.getWorldPosition(eggWorldPosition.current);
        camera.getWorldPosition(cameraWorldPosition.current);
        const cameraDistance = cameraWorldPosition.current.distanceTo(eggWorldPosition.current);
        const verticalFov = camera instanceof PerspectiveCamera ? camera.fov : 50;
        const minimumScreenScale = screenSpaceEggScale(cameraDistance, size.height, verticalFov);
        const distantScale = Math.max(beaconScale, minimumScreenScale);
        const approachScale = Math.max(1.1, minimumScreenScale);
        const bob = Math.sin(t.current * 1.45) * 0.21 * (1 - approach);
        landmark.position.z = distantEggZ(distanceRef.current) + ( -42 - distantEggZ(distanceRef.current)) * approach;
        landmark.position.y = EGG_HEIGHT + (3.8 - EGG_HEIGHT) * approach + bob;
        landmark.scale.setScalar(distantScale + (approachScale - distantScale) * approach + Math.sin(t.current * 2.1) * .006);
    });

    return (
        <group name="DistantEggLandmark" ref={group} position={[0, EGG_HEIGHT, distantEggZ(0)]} scale={EGG_HORIZON_SCALE} visible={true}>
            <group ref={corona} name="EggJellyCorona" position={[0, .12, -.48]}>
                <mesh scale={[1, 1, .37]}>
                    <latheGeometry args={[profile, 32]} />
                    <meshBasicMaterial color="#df777e" toneMapped={false} fog={false} />
                    <InkOutline pixels={2.2} name="EggJellyInk" />
                </mesh>
                <group ref={matrix}>
                    {JELLY_BUMPS.map(({ x, y, a, size }, i) => (
                        <mesh key={i} position={[x, y, -.14 + (i % 2) * .16]}
                            rotation-z={a} scale={[size * .83, size * 1.15, .40]}>
                            <sphereGeometry args={[1, 9, 6]} />
                            <meshBasicMaterial color={i % 2 ? '#ffc1ae' : '#e99291'} toneMapped={false} fog={false} />
                        </mesh>
                    ))}
                </group>
            </group>
            <mesh scale={[1, 1, 0.55]} name="LandmarkEggBody">
                <latheGeometry args={[profile, 40]} />
                <meshBasicMaterial color="#ffcf87" toneMapped={false} fog={false} />
                <InkOutline pixels={2.8} name="EggBodyInk" />
            </mesh>
            <mesh position={[-1.15, 1.45, 0.98]} rotation={[0.06, -0.34, -0.43]} scale={[0.23, 0.77, 0.12]}>
                <sphereGeometry args={[1, 12, 8]} />
                <meshBasicMaterial color="#fff3c8" toneMapped={false} fog={false} />
            </mesh>
            {SPECKLES.map(([x, y, z, r]) => (
                <mesh key={x} position={[x, y, z]}>
                    <sphereGeometry args={[r, 7, 5]} /><meshBasicMaterial color="#b76b4f" toneMapped={false} fog={false} />
                </mesh>
            ))}
            {[-1, 1].map(side => (
                <group name={`EggExpression${side}`} key={side} position={[side * 0.78, side === -1 ? .55 : .76, 1.37]} rotation-z={side * .13}>
                    <mesh scale={[side === -1 ? 0.57 : 0.47, side === -1 ? 0.65 : 0.53, 0.20]}>
                        <sphereGeometry args={[1, 15, 10]} />
                        <meshBasicMaterial color="#fff9e9" toneMapped={false} fog={false} />
                        <InkOutline pixels={2.1} name={`EggEyeInk${side}`} />
                    </mesh>
                    <mesh position={[side === -1 ? .17 : -.21, side === -1 ? -.21 : .13, .187]} scale={[.16, .19, .07]}>
                        <sphereGeometry args={[1, 10, 7]} /><meshBasicMaterial color="#30182c" toneMapped={false} fog={false} />
                    </mesh>
                    <mesh position={[side * .025, .77, .035]} rotation-z={side * .21} scale={[.28, .075, .062]}>
                        <sphereGeometry args={[1, 10, 7]} /><meshBasicMaterial color="#6d3532" toneMapped={false} fog={false} />
                    </mesh>
                </group>
            ))}
            <group name="EggMouth" position={[0, EGG_MOUTH_Y, EGG_MOUTH_Z]}>
                {!isHidden('egg') && (
                    <mesh name="EggMouthDisk" scale={[.80, .61, .12]}>
                        <sphereGeometry args={[1, 20, 12]} />
                        <meshBasicMaterial color="#30162a" toneMapped={false} fog={false} />
                    </mesh>
                )}
                <mesh position={[.12, -.26, .104]} scale={[.39, .20, .036]}>
                    <sphereGeometry args={[1, 13, 8]} /><meshBasicMaterial color="#ec796c" toneMapped={false} fog={false} />
                </mesh>
                <mesh position={[-.29, .37, .102]} rotation-z={-.23}>
                    <boxGeometry args={[.25, .25, .052]} /><meshBasicMaterial color="#fff6d9" toneMapped={false} fog={false} />
                </mesh>
            </group>
        </group>
    );
}
export default FinishEgg;
