import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial, type Mesh } from 'three';
import { VIRUS_STYLES } from './organicCourse';
import { createComicVirus } from './comicVirusGeometry';
import { InkOutline } from './InkOutline';
import { WEAK_BACTERIUM } from '../../core/physics/slideKnockout';
import { eventBus } from '../../utils/eventBus';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { visualDelta } from '../../utils/visualTime';

type Toss = { id: number; position: [number, number, number]; direction: number };

function TossedBacterium({ toss, finish }: { toss: Toss; finish: (id: number) => void }) {
    const mesh = useRef<Mesh>(null);
    const time = useRef(0);
    const finished = useRef(false);
    const geometry = useMemo(() => createComicVirus('weak'), []);
    const materials = useMemo(() => [VIRUS_STYLES.weak.color, VIRUS_STYLES.weak.accent, '#fff5de', '#21142c']
        .map(color => new MeshBasicMaterial({ color, toneMapped: false })), []);
    useEffect(() => () => { geometry.dispose(); materials.forEach(material => material.dispose()); }, [geometry, materials]);
    useFrame((_, dt) => {
        if (finished.current || !mesh.current || document.hidden || useStore.getState().status === GameStatus.PAUSED) return;
        time.current = Math.min(1, time.current + visualDelta(dt) / .46);
        const t = time.current;
        const [x, y, z] = toss.position;
        mesh.current.position.set(x + toss.direction * 2.25 * t, y + WEAK_BACTERIUM.height * .5 + Math.sin(Math.PI * t) * 1.16, z + 1.8 * t);
        mesh.current.rotation.set(2 * t, 0, toss.direction * 6 * t);
        const shrink = Math.max(.001, 1 - t * t * t);
        mesh.current.scale.set(WEAK_BACTERIUM.width * shrink, WEAK_BACTERIUM.height * shrink, WEAK_BACTERIUM.halfDepth * 2 * shrink);
        if (t >= 1) { finished.current = true; finish(toss.id); }
    });
    return (
        <mesh ref={mesh} name="AirborneYeast" geometry={geometry} material={materials} position={toss.position}>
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
