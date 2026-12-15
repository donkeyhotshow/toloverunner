import { devices, expect, test } from '@playwright/test';
import type { Camera, InstancedMesh, Mesh, Scene, ShaderMaterial } from 'three';
import { openRunner, startRun, state } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('chase camera stays behind the forward-facing runner through lane changes, jumps and slides', async ({ page, context }) => {
  const renderErrors: string[] = [];
  page.on('pageerror', error => renderErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader error/i.test(message.text())) renderErrors.push(message.text());
  });
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);

  const organicScene = () => page.evaluate(() => {
    const { __TOLOVERUNNER_SCENE__: scene, __TOLOVERUNNER_CAMERA__: camera } = window as Window & {
      __TOLOVERUNNER_SCENE__?: Scene;
      __TOLOVERUNNER_CAMERA__?: Camera;
    };
    const egg = scene?.getObjectByName('DistantEggLandmark');
    if (!scene || !camera || !egg) return null;
    const projection = egg.getWorldPosition(egg.position.clone()).project(camera);
    return {
      eggZ: egg.position.z,
      visible: Math.abs(projection.x) < 1 && Math.abs(projection.y) < 1 && projection.z < 1,
      virusCounts: ['jump', 'slide', 'dodge', 'weak'].map(kind => (scene.getObjectByName(`ComicVirus-${kind}`) as InstancedMesh | undefined)?.count ?? 0),
      cueCounts: ['jump', 'slide', 'dodge', 'weak'].map(kind => (scene.getObjectByName(`VirusRoadCue-${kind}`) as InstancedMesh | undefined)?.count ?? 0),
      texture: Boolean((scene.getObjectByName('RunnerTissueTunnel') as Mesh<never, ShaderMaterial> | undefined)?.material?.fragmentShader.includes('stipple')),
    };
  });
  await expect.poll(async () => (await organicScene())?.virusCounts[0]).toBeGreaterThan(0);
  const opening = (await organicScene())!;
  expect(opening.visible).toBe(true);
  expect(opening.cueCounts).toEqual(opening.virusCounts);
  expect(opening.texture).toBe(true);
  expect(opening.eggZ).toBeLessThan(-80);

  const model = () => page.evaluate(() => {
    const debug = window as Window & {
      __TOLOVERUNNER_SCENE__?: Scene;
      __TOLOVERUNNER_CAMERA__?: Camera;
    };
    const scene = debug.__TOLOVERUNNER_SCENE__;
    const camera = debug.__TOLOVERUNNER_CAMERA__;
    const road = scene?.getObjectByName('RunnerRoad') as Mesh<never, ShaderMaterial> | undefined;
    const head = scene?.getObjectByName('RunnerHead');
    const shade = scene?.getObjectByName('RunnerContactShadow');
    const face = scene?.getObjectByName('RunnerFaceForward');
    const tail = scene?.getObjectByName('RunnerTail');
    if (!road || !head || !shade || !face || !tail || !camera) return null;
    const forward = face.localToWorld(face.position.clone().set(0, 0, 1));
    const origin = face.getWorldPosition(face.position.clone());
    const faceToCamera = camera.getWorldPosition(camera.position.clone()).sub(origin);
    forward.sub(origin).normalize();
    return {
      roadY: road.position.y,
      pitch: road.rotation.x,
      textureDistance: Number(road.material.uniforms.uOffset?.value),
      headInk: Boolean(scene?.getObjectByName('RunnerHeadInk')),
      tailInk: Boolean(scene?.getObjectByName('RunnerTailInk')),
      rearMarkings: Boolean(scene?.getObjectByName('RunnerRearMarkings')),
      coinInk: (scene?.getObjectByName('CoinInk') as InstancedMesh | undefined)?.count ?? 0,
      leftWall: scene?.getObjectByName('RunnerWallLeft')?.position.x ?? 0,
      rightWall: scene?.getObjectByName('RunnerWallRight')?.position.x ?? 0,
      squash: head.parent?.scale.y ?? 0,
      height: head.getWorldPosition(head.position.clone()).y,
      shadow: shade.getWorldPosition(shade.position.clone()).y,
      facePointsForward: forward.z < -0.80,
      cameraBehindFace: forward.dot(faceToCamera) < 0,
      faceVisible: face.visible,
    };
  });
  const standing = await model();
  expect(standing).not.toBeNull();
  expect(standing!.roadY).toBeLessThan(0);
  expect(standing!.pitch).toBeCloseTo(-Math.PI / 2);
  expect(standing!.textureDistance).toBeGreaterThan(0);
  expect(standing!.leftWall).toBeLessThan(-2);
  expect(standing!.rightWall).toBeGreaterThan(2);
  expect(standing).toMatchObject({ headInk: true, tailInk: true, rearMarkings: true });
  await expect.poll(async () => (await model())?.coinInk).toBeGreaterThan(0);
  expect(standing).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });

  await page.getByTestId('touch-right').tap();
  await expect.poll(async () => (await state(page)).lane).toBe(1);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });

  const cdp = await context.newCDPSession(page);
  const hold = async (button: string) => {
    const box = await page.getByTestId(button).boundingBox();
    expect(box).not.toBeNull();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }] });
  };
  const release = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  await hold('touch-jump');
  await expect.poll(async () => (await model())?.height, { intervals: [25, 35, 60] }).toBeGreaterThan(1.02);
  expect((await model())!.shadow).toBeCloseTo(standing!.shadow, 2);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });
  await release();
  await expect.poll(async () => (await state(page)).height).toBeLessThan(0.01);

  await hold('touch-slide');
  await expect.poll(async () => (await model())?.squash, { intervals: [25, 35, 50] }).toBeLessThan(0.81);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });
  await release();
  expect((await organicScene())!.eggZ).toBeLessThan(-80);
  expect(renderErrors).toEqual([]);
});
