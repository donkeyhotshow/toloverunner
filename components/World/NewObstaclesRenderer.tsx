/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { InstancedMesh, MeshBasicMaterial, MeshToonMaterial, Object3D, PlaneGeometry, ShaderMaterial, Color } from 'three';
import { GameObject, ObjectType, GameStatus } from '../../types';
import { useStore } from '../../store';
import { scheduleMatrixUpdate } from '../System/InstanceUpdateScheduler';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { InkOutline } from './InkOutline';
import { createComicVirus } from './comicVirusGeometry';
import { ROAD_SURFACE_Y } from './trackLayout';
import { applyCellInk } from './shaders/inkTexture';
import { hazardMotion } from '../../core/visual/hazardMotion';
import { HAZARD_VISUAL_BULK, hazardBreath, hazardVisualScale, JUMP_SPIKE_COLOR, VIRUS_STYLES, type VirusStyle } from './organicCourse';
import { ENEMY_CONFIGS, EnemyType, type EnemyConfig } from '../../core/enemies/EnemyTypes';
import { getLODManager } from './LODSystem';

interface Props {
  objectsRef: React.MutableRefObject<GameObject[]>;
  totalDistanceRef: React.MutableRefObject<number>;
}

const MAX_COUNT = 100;
const KINDS: VirusStyle[] = ['jump', 'slide', 'dodge', 'weak'];

// Bridge legacy enemy archetypes into the live instanced renderer. Only visual pulse
// metadata is consumed; legacy damage, health, spawn tiers and movement are ignored.
const LEGACY_ENEMY_TYPES: Record<VirusStyle, EnemyType> = {
  jump: EnemyType.VIRUS_CORONA,
  slide: EnemyType.MEMBRANA_SIMPLEX,
  dodge: EnemyType.VIRUS_INVISIBLE,
  weak: EnemyType.BACTERIUM_FELIX,
};
const LEGACY_ENEMY_PROFILES = Object.fromEntries(
  KINDS.map(kind => [kind, ENEMY_CONFIGS[LEGACY_ENEMY_TYPES[kind]]])
) as Record<VirusStyle, EnemyConfig>;

function getKind(type: ObjectType): VirusStyle | undefined {
  switch (type) {
    case ObjectType.OBSTACLE_JUMP: return 'jump';
    case ObjectType.OBSTACLE_SLIDE: return 'slide';
    case ObjectType.OBSTACLE_DODGE: return 'dodge';
    case ObjectType.BACTERIA_HAPPY: return 'weak';
    default: return undefined;
  }
}

export const NewObstaclesRenderer: React.FC<Props> = React.memo(({ objectsRef, totalDistanceRef }) => {
  const jump = useRef<InstancedMesh>(null);
  const slide = useRef<InstancedMesh>(null);
  const dodge = useRef<InstancedMesh>(null);
  const weak = useRef<InstancedMesh>(null);
  const footprints = useRef<Array<InstancedMesh | null>>([]);
  const dummy = useMemo(() => new Object3D(), []);
  const tutorialSessionRef = useRef(0);
  const tutorialTriggeredRef = useRef(false);
  const assets = useMemo(() => KINDS.map(kind => {
    const style = VIRUS_STYLES[kind];
    return {
      kind,
      cueGeometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      cueMaterial: new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTint: { value: new Color(style.color) }, uKind: { value: KINDS.indexOf(kind) } },
        vertexShader: `
          varying vec2 vCoord;
          varying float vDepth;
          void main() {
            vCoord = uv;
            vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vDepth = -view.z;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          uniform vec3 uTint;
          uniform float uKind;
          varying vec2 vCoord;
          varying float vDepth;
          float segmentDistance(vec2 p, vec2 a, vec2 b) {
            vec2 pa = p - a;
            vec2 ba = b - a;
            float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
            return length(pa - ba * h);
          }
          void main() {
            vec2 p = abs(vCoord - 0.5);
            float borderDist = max(p.x * 0.94, p.y);
            float fade = 1.0 - smoothstep(82.0, 128.0, vDepth);
            float border = smoothstep(0.43, 0.46, borderDist) * (1.0 - smoothstep(0.47, 0.5, borderDist));
            float stripe = 1.0 - smoothstep(0.055, 0.095, abs(fract(vCoord.y * 3.0 - p.x * 1.15) - 0.5));
            if (uKind > 0.5 && uKind < 1.5) stripe = 1.0 - smoothstep(0.055, 0.095, abs(fract(vCoord.y * 3.0 + p.x * 1.15) - 0.5));
            if (uKind > 1.5 && uKind < 2.5) stripe = (1.0 - smoothstep(0.045, 0.087, abs(fract(vCoord.x * 4.0 + vCoord.y) - 0.5))) * 0.85;
            if (uKind > 2.5) stripe = max(1.0 - smoothstep(0.075, 0.11, length(vCoord - vec2(0.32, .48))),
              1.0 - smoothstep(0.075, 0.11, length(vCoord - vec2(.67, .48))));
            float inside = 1.0 - smoothstep(0.41, 0.48, borderDist);
            // High-contrast action glyphs: forward arrow = jump, reverse arrow = slide,
            // lateral arrow = dodge. The road cue remains legible before the enemy model.
            float markDistance = 1.0;
            if (uKind < 0.5) {
              markDistance = min(
                segmentDistance(vCoord, vec2(.50,.24), vec2(.50,.68)),
                min(segmentDistance(vCoord, vec2(.50,.82), vec2(.31,.61)),
                    segmentDistance(vCoord, vec2(.50,.82), vec2(.69,.61))));
            } else if (uKind < 1.5) {
              markDistance = min(
                segmentDistance(vCoord, vec2(.50,.76), vec2(.50,.32)),
                min(segmentDistance(vCoord, vec2(.50,.18), vec2(.31,.39)),
                    segmentDistance(vCoord, vec2(.50,.18), vec2(.69,.39))));
            } else if (uKind < 2.5) {
              markDistance = min(
                segmentDistance(vCoord, vec2(.22,.50), vec2(.68,.50)),
                min(segmentDistance(vCoord, vec2(.82,.50), vec2(.61,.30)),
                    segmentDistance(vCoord, vec2(.82,.50), vec2(.61,.70))));
            } else {
              markDistance = min(length(vCoord - vec2(.34,.50)), length(vCoord - vec2(.66,.50))) - .055;
            }
            float actionMark = 1.0 - smoothstep(.018, .048, markDistance);
            float actionInk = 1.0 - smoothstep(.055, .09, markDistance);
            float alpha = fade * (border * .82 + inside * (.10 + stripe * .24 + actionMark * .96));
            vec3 cueColor = mix(uTint, vec3(0.02, 0.01, 0.03), border * 0.78);
            cueColor = mix(cueColor, vec3(0.025, 0.01, 0.03), actionInk * .94);
            cueColor = mix(cueColor, vec3(1.0, 0.20, 0.035), actionMark);
            gl_FragColor = vec4(cueColor, clamp(alpha, 0.0, .98));
            #include <colorspace_fragment>
          }`,
      }),
      geometry: createComicVirus(kind),
      materials: [
        applyCellInk(new MeshToonMaterial({ color: style.color, emissive: style.color, emissiveIntensity: 0.12 }),
          kind === 'slide' ? 'ridges' : kind === 'dodge' ? 'plates' : 'spores'),
        kind === 'jump'
          ? new MeshBasicMaterial({ color: JUMP_SPIKE_COLOR, toneMapped: false, fog: false })
          : new MeshToonMaterial({ color: style.accent, emissive: style.accent, emissiveIntensity: 0.12 }),
        new MeshBasicMaterial({ color: '#FFF5DE', toneMapped: false }),
        new MeshBasicMaterial({ color: '#21142C', toneMapped: false }),
      ],
    };
  }), []);

  useEffect(() => () => {
    for (const model of assets) {
      model.geometry.dispose();
      model.cueGeometry.dispose();
      model.cueMaterial.dispose();
      model.materials.forEach(material => material.dispose());
    }
  }, [assets]);

  useEffect(() => {
    const counts = { jump: 0, slide: 0, dodge: 0, weak: 0 };
    const refs = { jump, slide, dodge, weak };
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const update = (_dt: number, time: number) => {
      counts.jump = counts.slide = counts.dodge = counts.weak = 0;
      const state = useStore.getState();
      if (state.sessionStartTime !== tutorialSessionRef.current) {
        tutorialSessionRef.current = state.sessionStartTime;
        tutorialTriggeredRef.current = false;
      }
      const distance = totalDistanceRef.current;
      const maxVisualDistance = Math.max(120, 150 * getLODManager().getGlobalQuality());
      for (const obj of objectsRef.current) {
        if (!obj.active) continue;
        const kind = getKind(obj.type);
        if (!kind || counts[kind] >= MAX_COUNT) continue;
        const z = obj.position[2] + distance;
        // One short, deterministic slow-motion window at the first special hazard.
        // The matching high-contrast road glyph teaches the required swipe without
        // pausing input or changing collision timing.
        if (
          !tutorialTriggeredRef.current &&
          kind !== 'weak' &&
          state.status === GameStatus.PLAYING &&
          z <= -24 && z >= -42
        ) {
          tutorialTriggeredRef.current = true;
          state.slowDown(0.68, 2600);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('tolove:tutorial-hint', {
              detail: { action: kind },
            }));
          }
        }
        if (z > 16 || z < -maxVisualDistance) continue;
        const mesh = refs[kind].current;
        if (!mesh) continue;
        const style = VIRUS_STYLES[kind];
        const width = obj.width && obj.width > 0 ? obj.width : style.width;
        const height = obj.height && obj.height > 0 ? obj.height : style.height;
        // All four models use a true road-contact pivot. The blue phage's six
        // legs reach the floor; its elevated central body creates the slide tunnel.
        // Keep that arch rigid so its visual opening cannot pulse into the runner.
        const isSlideArch = kind === 'slide';
        const phase = obj.id.length * 0.23 + obj.position[2] * 0.31;
        const legacyProfile = LEGACY_ENEMY_PROFILES[kind];
        const legacyPulseAmount = Math.min(0.025, Math.max(0, legacyProfile.pulseScale - 1));
        const legacyPulse = isSlideArch || motion.matches || legacyProfile.pulseSpeed <= 0
          ? 1 : 1 + Math.sin(time * legacyProfile.pulseSpeed + phase) * legacyPulseAmount;
        const breath = isSlideArch ? 1 : hazardBreath(kind, time, obj.id.length * .23 + obj.position[2] * .31, motion.matches);
        // The blue model has legs reaching the floor; give its raised body extra
        // art-only height so the central tunnel clears the sliding runner safely.
        const visualHeight = height * HAZARD_VISUAL_BULK.height * (isSlideArch ? 1.25 : 1);
        const baseY = 0;
        const pose = hazardMotion(kind, time, phase, motion.matches);
        dummy.position.set(
          obj.position[0] + pose.x,
          obj.position[1] + baseY + pose.y,
          z - style.halfDepth * (HAZARD_VISUAL_BULK.depth - 1)
        );
        const squash = isSlideArch ? 1 : 1 + Math.sin(time * 2.15 + phase) * 0.018 * (motion.matches ? 0 : 1);
        const perspectiveScale = hazardVisualScale(z);
        dummy.scale.set(
          width * HAZARD_VISUAL_BULK.width * squash * pose.scaleX * perspectiveScale * legacyPulse,
          visualHeight * breath * pose.scaleY / squash * perspectiveScale * legacyPulse,
          style.halfDepth * 2 * HAZARD_VISUAL_BULK.depth * squash * pose.scaleZ * perspectiveScale * legacyPulse
        );
        dummy.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
        dummy.updateMatrix();
        const index = counts[kind]++;
        mesh.setMatrixAt(index, dummy.matrix);
        const cue = footprints.current[KINDS.indexOf(kind)];
        if (cue) {
          dummy.position.set(obj.position[0], ROAD_SURFACE_Y + 0.011, z + 1.35);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(width * 0.92, 1, 2.55);
          dummy.updateMatrix();
          cue.setMatrixAt(index, dummy.matrix);
        }
      }
      for (const kind of KINDS) {
        const count = counts[kind];
        const mesh = refs[kind].current;
        const cue = footprints.current[KINDS.indexOf(kind)];
        if (mesh) {
          mesh.count = count;
          if (count) scheduleMatrixUpdate(mesh);
        }
        // Clear pooled road cues on the zero-count transition as well.
        if (cue) {
          cue.count = count;
          if (count) scheduleMatrixUpdate(cue);
        }
      }
    };

    registerGameLoopCallback('renderUpdate', update);
    return () => unregisterGameLoopCallback('renderUpdate', update);
  }, [objectsRef, totalDistanceRef, dummy]);

  const refs = { jump, slide, dodge, weak };
  return <group name="ComicVirusHazards">
    {assets.map(({ kind, geometry, materials, cueGeometry, cueMaterial }, i) => (
      <React.Fragment key={kind}>
        <instancedMesh ref={refs[kind]} name={`ComicVirus-${kind}`} args={[geometry, materials, MAX_COUNT]} count={0} frustumCulled={false}>
          <InkOutline name={`ComicVirusInk-${kind}`} pixels={2.55}
            inkColor="#21172A" rimColor={VIRUS_STYLES[kind].rim} rimPixels={2.65} rimName={`ComicVirusRim-${kind}`} />
        </instancedMesh>
        <instancedMesh ref={mesh => { footprints.current[i] = mesh; }} name={`VirusRoadCue-${kind}`}
          args={[cueGeometry, cueMaterial, MAX_COUNT]} count={0} frustumCulled={false} renderOrder={3} />
      </React.Fragment>
    ))}
  </group>;
});

NewObstaclesRenderer.displayName = 'NewObstaclesRenderer';
