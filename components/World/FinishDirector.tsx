import { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector3, type Object3D } from 'three';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { FINISH_DURATION, FINISH_DIVE_DURATION, finishChoreography } from './finishChoreography';

type Shot = {
    egg: Object3D;
    runner: Object3D;
    pose: Object3D | undefined;
    mouth: Object3D | undefined;
    eggZ: number;
    eggY: number;
    eggStartScale: number;
    runnerX: number;
    runnerY: number;
    cameraStart: Vector3;
    cameraTarget: Vector3;
    elapsed: number;
    entered: boolean;
};

export function FinishDirector() {
    const reduceMotion = useReducedMotion();
    const shot = useRef<Shot | null>(null);
    const noSceneTime = useRef(0);

    useFrame(({ scene, camera }, dt) => {
        const store = useStore.getState();
        if (store.status !== GameStatus.FINISHING && store.status !== GameStatus.VICTORY) return;
        if (!shot.current) {
            const egg = scene.getObjectByName('DistantEggLandmark');
            const runner = scene.getObjectByName('PlayerController');
            if (!egg || !runner) {
                noSceneTime.current += Math.min(dt, 0.12);
                if (noSceneTime.current >= FINISH_DURATION && store.status === GameStatus.FINISHING) {
                    store.setStatus(GameStatus.VICTORY);
                }
                return;
            }
            shot.current = {
                egg, runner,
                pose: runner.getObjectByName('RunnerComicPose'),
                mouth: egg.getObjectByName('EggMouth'),
                eggZ: egg.position.z, eggY: egg.position.y, eggStartScale: egg.scale.x, runnerX: runner.position.x, runnerY: runner.position.y,
                cameraStart: camera.position.clone(),
                cameraTarget: new Vector3(),
                elapsed: 0, entered: false,
            };
            performance.mark('tolove:finish-scene-start');
        }
        const s = shot.current;
        s.elapsed = reduceMotion || store.status === GameStatus.VICTORY
            ? FINISH_DURATION : Math.min(FINISH_DURATION, s.elapsed + Math.min(dt, 0.12));
        const frame = finishChoreography(Math.min(1, s.elapsed / FINISH_DIVE_DURATION), s);
        s.egg.visible = true;
        s.egg.position.set(0, frame.eggY, frame.eggZ);
        const eggScale = s.eggStartScale + (1 - s.eggStartScale) * frame.lensBlend;
        s.egg.scale.set(eggScale + frame.eggWobble, eggScale - frame.eggWobble, eggScale);
        if (s.mouth) s.mouth.scale.set(1 + frame.lensBlend * 0.26, 1 + frame.lensBlend * 0.32, 1);
        s.runner.position.set(frame.runnerX, frame.runnerY, frame.runnerZ);
        s.runner.scale.setScalar(frame.runnerScale);
        s.runner.visible = frame.runnerScale > 0.03;
        if (s.pose) {
            s.pose.position.set(0, 0, 0);
            s.pose.scale.set(1, 1, 1);
            s.pose.rotation.set(frame.runnerPitch, 0, 0);
        }
        camera.position.lerpVectors(s.cameraStart, s.cameraTarget.set(0.65, 3.25, -4.5), frame.lensBlend);
        camera.lookAt(0, 1.0 + frame.lensBlend * 1.7, -5.5 - frame.lensBlend * 9.5);
        if (camera instanceof PerspectiveCamera) {
            const fov = 58 - frame.lensBlend * 4;
            if (camera.fov !== fov) {
                camera.fov = fov;
                camera.updateProjectionMatrix();
            }
        }
        if (frame.entered && !s.entered) {
            s.entered = true;
            performance.mark('tolove:egg-entry');
        }
        if (s.elapsed >= FINISH_DURATION && store.status === GameStatus.FINISHING) {
            performance.mark('tolove:finish-scene-end');
            store.setStatus(GameStatus.VICTORY);
        }
    }, -0.5);

    return null;
}
