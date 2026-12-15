import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Group } from 'three';
import { PlayerController } from '../player/PlayerController';

const rings = Array.from({ length: 11 }, (_, index) => ({
    z: -index * 3.8 + 4,
    scale: 1 + Math.sin(index * 1.6) * .052,
}));

/** Cheap real 3D scenery for the comic cover; no track worker, physics or gameplay spawns. */
export function MenuBackdrop() {
    const { camera, size, invalidate } = useThree();
    const breath = useRef<Group>(null);
    const calm = useReducedMotion();
    useLayoutEffect(() => {
        camera.position.set(0, 3.3, 8);
        camera.lookAt(size.width >= 650 ? 1.28 : 0, -2.9, -6);
        if ('fov' in camera) {
            camera.fov = 55;
            camera.updateProjectionMatrix();
        }
        invalidate();
    }, [camera, invalidate, size.width]);
    useEffect(() => {
        if (calm) return;
        const timer = window.setInterval(() => {
            if (!document.hidden) invalidate();
        }, 125);
        return () => window.clearInterval(timer);
    }, [calm, invalidate]);
    useFrame(({ clock }) => {
        if (breath.current && !calm) breath.current.scale.y = 1 + Math.sin(clock.elapsedTime * 1.2) * .018;
    });
    return <>
        <color attach="background" args={['#241125']} />
        <fog attach="fog" args={['#241125', 12, 52]} />
        <group ref={breath} position={[0, 3.7, 0]}>
            {rings.map(({ z, scale }, index) => (
                <mesh key={z} position={[0, 0, z]} scale={[scale, scale * .82, 1]}>
                    <torusGeometry args={[6.4, .13, 6, 28]} />
                    <meshBasicMaterial color={index % 2 ? '#642d4c' : '#4a233e'} />
                </mesh>
            ))}
        </group>
        <mesh position={[0, -.025, -17]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[9, 48]} />
            <meshBasicMaterial color="#7c3759" />
        </mesh>
        {[-1.5, 1.5].map(x => (
            <mesh key={x} position={[x, -.013, -17]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[.035, 48]} />
                <meshBasicMaterial color="#dbac86" />
            </mesh>
        ))}
        <PlayerController />
    </>;
}
