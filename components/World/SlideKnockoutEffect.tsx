import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { InkOutline } from './InkOutline';
import { WEAK_BACTERIUM } from '../../core/physics/slideKnockout';
import { eventBus } from '../../utils/eventBus';
import { useStore } from '../../store';
import { GameStatus } from '../../types';

type Toss = { id: number; position: [number, number, number]; direction: number };

function TossedBacterium({ toss, finish }: { toss: Toss; finish: (id: number) => void }) {
    const mesh = useRef<Mesh>(null);
    const time = useRef(0);
    useFrame((_, dt) => {
        if (!mesh.current || useStore.getState().status === GameStatus.PAUSED) return;
        time.current = Math.min(1, time.current + Math.min(dt, 0.1) / 0.41);
        const t = time.current;
        const [x, y, z] = toss.position;
        mesh.current.position.set(x + toss.direction * 2.25 * t, y + Math.sin(Math.PI * t) * 1.16, z + 1.8 * t);
        mesh.current.rotation.set(2 * t, 0, toss.direction * 6 * t);
        const shrink = 1 - t * t;
        mesh.current.scale.set(.70 * shrink, .37 * shrink, .48 * shrink);
        if (t >= 1) finish(toss.id);
    });
    return (
        <mesh ref={mesh} position={toss.position} scale={[.7, .37, .48]}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={WEAK_BACTERIUM.color} toneMapped={false} />
            <InkOutline pixels={2} name="TossedBacteriumInk" />
        </mesh>
    );
}

export function SlideKnockoutEffect() {
    const [tosses, setTosses] = useState<Toss[]>([]);
    const id = useRef(0);
    useEffect(() => eventBus.on('player:slide-knockout', ({ position, direction }) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const next = { id: ++id.current, position, direction };
        setTosses(list => [...list.slice(-4), next]);
    }), []);
    return <>{tosses.map(toss => <TossedBacterium key={toss.id} toss={toss} finish={key => setTosses(list => list.filter(item => item.id !== key))}/>)}</>;
}
