/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { InstancedMesh, MeshBasicMaterial, MeshToonMaterial, Object3D } from 'three';
import { GameObject, ObjectType } from '../../types';
import { scheduleMatrixUpdate } from '../System/InstanceUpdateScheduler';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { InkOutline } from './InkOutline';
import { createComicVirus } from './comicVirusGeometry';
import { VIRUS_STYLES, type VirusStyle } from './organicCourse';

interface Props {
  objectsRef: React.MutableRefObject<GameObject[]>;
  totalDistanceRef: React.MutableRefObject<number>;
}

const MAX_COUNT = 100;
const KINDS: VirusStyle[] = ['jump', 'slide', 'dodge'];

function getKind(type: ObjectType): VirusStyle | undefined {
  switch (type) {
    case ObjectType.OBSTACLE_JUMP: return 'jump';
    case ObjectType.OBSTACLE_SLIDE: return 'slide';
    case ObjectType.OBSTACLE_DODGE: return 'dodge';
    default: return undefined;
  }
}

export const NewObstaclesRenderer: React.FC<Props> = React.memo(({ objectsRef, totalDistanceRef }) => {
  const jump = useRef<InstancedMesh>(null);
  const slide = useRef<InstancedMesh>(null);
  const dodge = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const assets = useMemo(() => KINDS.map(kind => {
    const style = VIRUS_STYLES[kind];
    return {
      kind,
      geometry: createComicVirus(kind),
      materials: [
        new MeshToonMaterial({ color: style.color, emissive: style.color, emissiveIntensity: 0.29 }),
        new MeshToonMaterial({ color: style.accent, emissive: style.accent, emissiveIntensity: 0.21 }),
        new MeshBasicMaterial({ color: '#FFF5DE', toneMapped: false }),
        new MeshBasicMaterial({ color: '#21142C', toneMapped: false }),
      ],
    };
  }), []);

  useEffect(() => () => {
    for (const model of assets) {
      model.geometry.dispose();
      model.materials.forEach(material => material.dispose());
    }
  }, [assets]);

  useEffect(() => {
    const counts = { jump: 0, slide: 0, dodge: 0 };
    const refs = { jump, slide, dodge };
    const update = (_dt: number, time: number) => {
      counts.jump = counts.slide = counts.dodge = 0;
      const distance = totalDistanceRef.current;
      for (const obj of objectsRef.current) {
        if (!obj.active) continue;
        const kind = getKind(obj.type);
        if (!kind || counts[kind] >= MAX_COUNT) continue;
        const z = obj.position[2] + distance;
        if (z > 16 || z < -160) continue;
        const mesh = refs[kind].current;
        if (!mesh) continue;
        const style = VIRUS_STYLES[kind];
        const width = obj.width && obj.width > 0 ? obj.width : style.width;
        const height = kind === 'jump' ? (obj.height && obj.height > 0 ? obj.height : style.height) : style.height;
        const phase = time * 5 + obj.position[2] * 0.052;
        const squash = 1 + Math.sin(phase) * 0.06;
        // A hanging virus leaves a gap for a slide; tall ones never cross lanes.
        const centerY = kind === 'slide' ? 1.16 + Math.sin(phase) * 0.035 : 0.5 * height * squash;
        dummy.position.set(obj.position[0], obj.position[1] + centerY, z);
        dummy.scale.set(width, height * squash, kind === 'dodge' ? 0.72 : 0.90);
        dummy.rotation.set(0, Math.sin(phase * 0.56) * 0.10, kind === 'slide' ? Math.sin(phase) * 0.06 : 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(counts[kind]++, dummy.matrix);
      }
      for (const kind of KINDS) {
        const mesh = refs[kind].current;
        if (!mesh) continue;
        mesh.count = counts[kind];
        if (mesh.count) scheduleMatrixUpdate(mesh);
      }
    };

    registerGameLoopCallback('renderUpdate', update);
    return () => unregisterGameLoopCallback('renderUpdate', update);
  }, [objectsRef, totalDistanceRef, dummy]);

  const refs = { jump, slide, dodge };
  return <group name="ComicVirusHazards">
    {assets.map(({ kind, geometry, materials }) => (
      <instancedMesh key={kind} ref={refs[kind]} name={`ComicVirus-${kind}`} args={[geometry, materials, MAX_COUNT]} count={0} frustumCulled={false}>
        <InkOutline name={`ComicVirusInk-${kind}`} pixels={2.25} />
      </instancedMesh>
    ))}
  </group>;
});

NewObstaclesRenderer.displayName = 'NewObstaclesRenderer';
