import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { visualDelta } from '../../utils/visualTime';
import { formTissueProp, sceneryDepth, type TissueProp } from './intestinalScenery';

const BATCHES: { name: string; kind: TissueProp; count: number }[] = [
  { name: 'TissueVilli', kind: 'villi', count: 28 },
  { name: 'PeripheralRedCells', kind: 'cells', count: 16 },
  { name: 'ImmuneLookouts', kind: 'watcher', count: 8 },
];

export function IntestinalScenery({ distanceRef, roadWidth }: { distanceRef: MutableRefObject<number>; roadWidth: number }) {
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const t = useRef(0);
  const motion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const dummy = useMemo(() => new Object3D(), []);
  const assets = useMemo(() => BATCHES.map(b => formTissueProp(b.kind)), []);
  const material = useMemo(() => new MeshBasicMaterial({ vertexColors: true }), []);

  useEffect(() => () => {
    assets.forEach(asset => asset.dispose());
    material.dispose();
  }, [assets, material]);

  useFrame((_, delta) => {
    const { status } = useStore.getState();
    if (!document.hidden && !motion.matches && status === GameStatus.PLAYING) t.current += visualDelta(delta);
    const phase = t.current;
    for (const [batch, spec] of BATCHES.entries()) {
      const mesh = meshes.current[batch];
      if (!mesh) continue;
      let visible = 0;
      for (let i = 0; i < spec.count; i++) {
        const side = i % 2 ? -1 : 1;
        const offset = 1.8 + i * (spec.kind === 'villi' ? 4.69 : spec.kind === 'cells' ? 8.11 : 16.1)
          + batch * 4.1 + Math.sin(i * 2.42 + batch) * 1.22;
        const z = sceneryDepth(distanceRef.current, offset);
        if (z < -96 || z > 12) continue;
        const wave = Math.sin(phase * 1.55 + i * 2.17);
        const x = roadWidth / 2;
        if (spec.kind === 'villi') {
          dummy.position.set(side * (x + 1.08 + .4 * (i % 3)), .25, z);
          dummy.rotation.set(.10 * wave, side * .17 * Math.cos(i), side * (-.19 + .12 * wave));
          const scale = .80 + .24 * (i % 4);
          dummy.scale.set(scale, scale * (1 + .045 * wave), 1.15 + (i % 3) * .19);
        } else if (spec.kind === 'cells') {
          dummy.position.set(side * (x + 3.18 + .26 * (i % 4) + .21 * wave), 3.8 + .92 * (i % 5) + .24 * wave, z);
          dummy.rotation.set(.25 * wave, -side * .55 + .30 * wave, phase * .30 + i);
          dummy.scale.setScalar(.54 + .13 * (i % 4));
        } else {
          dummy.position.set(side * (x + 1.66), 1.23 + .17 * wave, z);
          dummy.rotation.set(0, -side * .32, .10 * wave);
          dummy.scale.set(.73, .73 * (1 + .05 * wave), .73);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(visible++, dummy.matrix);
      }
      mesh.count = visible;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return <group name="IntestinalScenery">
    {BATCHES.map(({ name, count }, i) => <instancedMesh
      key={name} name={name} args={[assets[i]!, material, count]} frustumCulled={false} count={0}
      ref={mesh => { meshes.current[i] = mesh; mesh?.instanceMatrix.setUsage(DynamicDrawUsage); }}
    />)}
  </group>;
}
