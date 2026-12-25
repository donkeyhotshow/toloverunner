import { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useFrame } from '@react-three/fiber';
import { Matrix4, PerspectiveCamera, Quaternion, ShaderMaterial, Vector3, type Mesh, type Object3D } from 'three';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { eventBus } from '../../utils/eventBus';
import { blend, visualDelta } from '../../utils/visualTime';
import { FINISH_DURATION, FINISH_DIVE_DURATION, eggAfterSwallow, finishChoreography, finishShadowOpacity } from './finishChoreography';
import { ROAD_SURFACE_Y } from './trackLayout';
import { CutsceneDirector, type CutsceneDefinition } from '../../core/cutscenes/CutsceneDirector';

const FINISH_CUTSCENE: CutsceneDefinition = {
    id: 'classic-finish',
    priority: 100,
    duration: FINISH_DURATION,
    cooldown: 0,
    interruptible: true,
    skippable: true,
    onCollisionBehavior: 'interrupt',
    onGameOverBehavior: 'reset',
};

type Shot = {
    egg: Object3D;
    runner: Object3D;
    pose?: Object3D;
    mouth?: Object3D;
    eyes: Object3D[];
    eyeStartScales: number[];
    shadow?: Mesh;
    shadowBaseOpacity: number;
    eggZ: number;
    eggY: number;
    eggStartScale: number;
    runnerX: number;
    runnerY: number;
    headCenterY: number;
    headCenterZ: number;
    poseY: number;
    poseZ: number;
    pitch: number;
    roll: number;
    poseScale: Vector3;
    cameraStart: Vector3;
    cameraRotation: Quaternion;
    fov: number;
    elapsed: number;
    entered: boolean;
};

export function FinishDirector() {
    const reduceMotion = useReducedMotion();
    const shot = useRef<Shot | null>(null);
    const noSceneTime = useRef(0);
    const cutsceneDirector = useRef<CutsceneDirector | null>(null);
    const cutsceneStarted = useRef(false);
    if (!cutsceneDirector.current) cutsceneDirector.current = new CutsceneDirector();
    const scratch = useRef({
        origin: new Vector3(), head: new Vector3(), goal: new Vector3(), aim: new Vector3(),
        rotation: new Quaternion(), matrix: new Matrix4(),
    });

    useFrame(({ scene, camera }, raw) => {
        const store = useStore.getState();
        if (store.status !== GameStatus.FINISHING && store.status !== GameStatus.VICTORY) {
            if (cutsceneDirector.current?.current) {
                const reason = store.status === GameStatus.GAME_OVER ? 'gameOver'
                    : store.status === GameStatus.PAUSED ? 'pause' : 'manual';
                cutsceneDirector.current.interrupt(reason);
            }
            cutsceneStarted.current = false;
            shot.current = null;
            noSceneTime.current = 0;
            return;
        }
        if (store.status === GameStatus.VICTORY) {
            cutsceneDirector.current?.skip();
            cutsceneStarted.current = false;
            shot.current = null;
            return;
        }
        if (document.hidden) return;
        if (reduceMotion) {
            performance.mark('tolove:finish-scene-skipped');
            store.setStatus(GameStatus.VICTORY);
            return;
        }

        const temp = scratch.current;
        if (!cutsceneStarted.current) {
            const started = cutsceneDirector.current?.tryStart(FINISH_CUTSCENE, store.distance, store.gameClock) ?? false;
            if (!started) {
                store.setStatus(GameStatus.VICTORY);
                return;
            }
            cutsceneStarted.current = true;
        }
        if (!shot.current) {
            const egg = scene.getObjectByName('DistantEggLandmark');
            const runner = scene.getObjectByName('PlayerController');
            if (!egg || !runner) {
                noSceneTime.current += visualDelta(raw);
                if (noSceneTime.current >= FINISH_DURATION) store.setStatus(GameStatus.VICTORY);
                return;
            }
            const pose = runner.getObjectByName('RunnerComicPose');
            const head = runner.getObjectByName('RunnerHead');
            runner.getWorldPosition(temp.origin);
            head?.getWorldPosition(temp.head);
            const eyes = [-1, 1].map(side => egg.getObjectByName(`EggExpression${side}`)).filter((obj): obj is Object3D => Boolean(obj));
            const shadow = runner.getObjectByName('RunnerContactShadow') as Mesh | undefined;
            const shadowMaterial = shadow?.material as ShaderMaterial | undefined;
            const shadowOpacityUniform = shadowMaterial?.uniforms?.uOpacity as { value: number } | undefined;
            shot.current = {
                egg, runner, pose, eyes, eyeStartScales: eyes.map(eye => eye.scale.y),
                mouth: egg.getObjectByName('EggMouth'),
                shadow,
                shadowBaseOpacity: shadowOpacityUniform?.value ?? 0.81,
                eggZ: egg.position.z, eggY: egg.position.y, eggStartScale: egg.scale.x,
                runnerX: runner.position.x, runnerY: runner.position.y,
                headCenterY: head ? temp.head.y - temp.origin.y : .44,
                headCenterZ: head ? temp.head.z - temp.origin.z : 0,
                poseY: pose?.position.y ?? 0, poseZ: pose?.position.z ?? 0,
                pitch: pose?.rotation.x ?? 0, roll: pose?.rotation.z ?? 0,
                poseScale: pose?.scale.clone() ?? new Vector3(1, 1, 1),
                cameraStart: camera.position.clone(),
                cameraRotation: camera.quaternion.clone(),
                fov: camera instanceof PerspectiveCamera ? camera.fov : 58,
                elapsed: 0, entered: false,
            };
            performance.mark('tolove:finish-scene-start');
        }

        const s = shot.current;
        const frame = finishChoreography(s.elapsed / FINISH_DIVE_DURATION, s);
        s.egg.visible = true;
        s.egg.position.set(0, frame.eggY, frame.eggZ);
        const reaction = s.elapsed >= FINISH_DIVE_DURATION ? eggAfterSwallow(s.elapsed, s) : null;
        const wobble = reaction?.wobble ?? frame.eggWobble;
        s.egg.scale.set(frame.eggScale + wobble, frame.eggScale - wobble, frame.eggScale);
        s.mouth?.scale.set(1 + frame.jaw * .29 + (reaction?.grin ?? 0),
            1 + frame.jaw * .48 - (reaction?.grin ?? 0), 1);
        s.eyes.forEach((eye, i) => {
            const squint = reaction ? (i === 0 ? reaction.blinkLeft : reaction.blinkRight) : frame.eyeSquint * .75;
            eye.scale.y = (s.eyeStartScales[i] ?? 1) * (1 - squint);
        });
        s.runner.position.set(frame.runnerX, frame.runnerY, frame.runnerZ);
        s.runner.scale.setScalar(Math.max(.001, frame.runnerScale));
        s.runner.visible = frame.runnerScale > .018;
        if (s.shadow) {
            const shadowMaterial = s.shadow.material as ShaderMaterial;
            const opacityUniform = shadowMaterial.uniforms?.uOpacity as { value: number } | undefined;
            if (opacityUniform) {
                opacityUniform.value = finishShadowOpacity(s.shadowBaseOpacity, frame.runnerScale);
            }
            if (frame.runnerScale > .018) {
                s.shadow.position.y = (ROAD_SURFACE_Y + .009 - frame.runnerY) / frame.runnerScale;
                const grow = 1 + Math.min(.32, Math.max(0, frame.runnerY) * .15);
                s.shadow.scale.x = s.shadow.scale.y = grow;
            }
        }
        if (s.pose) {
            s.pose.position.set(0, blend(s.poseY, 0, frame.lensBlend), blend(s.poseZ, 0, frame.lensBlend));
            s.pose.scale.set(blend(s.poseScale.x, 1, frame.lensBlend) + frame.brace * .14,
                blend(s.poseScale.y, 1, frame.lensBlend) - frame.brace * .19, blend(s.poseScale.z, 1, frame.lensBlend));
            s.pose.rotation.set(blend(s.pitch, frame.runnerPitch, frame.lensBlend), 0, blend(s.roll, 0, frame.lensBlend));
        }

        // Keep the whole egg in a portrait viewport; landscape can afford the tighter shot.
        const portrait = camera instanceof PerspectiveCamera && camera.aspect < .78;
        camera.position.lerpVectors(s.cameraStart, temp.goal.set(portrait ? .28 : .68, 3.45, portrait ? -3.70 : -4.65), frame.dollyBlend);
        temp.aim.set(0, blend(1.25, frame.mouthY + .42, frame.lensBlend), blend(-7.4, frame.mouthZ - .88, frame.lensBlend));
        temp.matrix.lookAt(camera.position, temp.aim, camera.up);
        temp.rotation.setFromRotationMatrix(temp.matrix);
        camera.quaternion.slerpQuaternions(s.cameraRotation, temp.rotation, frame.lensBlend);
        if (camera instanceof PerspectiveCamera) {
            const fov = blend(s.fov, 53, frame.lensBlend);
            if (camera.fov !== fov) {
                camera.fov = fov;
                camera.updateProjectionMatrix();
            }
        }

        if (frame.entered && !s.entered) {
            s.entered = true;
            performance.mark('tolove:egg-entry');
            if (typeof window !== 'undefined') window.dispatchEvent(new Event('tolove:egg-entry'));
            eventBus.emit('system:play-sound', { sound: 'squish', volume: .6 });
        }
        const frameDelta = visualDelta(raw);
        cutsceneDirector.current?.advance(frameDelta);
        if (s.elapsed + frameDelta >= FINISH_DURATION) {
            s.elapsed = FINISH_DURATION;
            performance.mark('tolove:finish-scene-end');
            store.setStatus(GameStatus.VICTORY);
        } else {
            s.elapsed += frameDelta;
        }
    }, -0.5);

    return null;
}
