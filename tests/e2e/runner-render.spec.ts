import { devices, expect, test } from '@playwright/test';
import type { Camera, InstancedMesh, Mesh, MeshToonMaterial, Scene, ShaderMaterial } from 'three';
import { openRunner, startRun, state } from './support';
import { setupTouches } from './swipes';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('chase camera stays behind the forward-facing runner through lane changes, jumps and slides', async ({ page, context }) => {
  // CI renders with software GL, so game distance advances far slower than wall-clock;
  // the 86 m wait below took >30 s there (77 m reached) and failed a green main-equivalent run.
  test.setTimeout(240_000);
  const renderErrors: string[] = [];
  page.on('pageerror', error => renderErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader error/i.test(message.text())) renderErrors.push(message.text());
  });
  await openRunner(page);
  await expect(page.getByTestId('vintage-overlay')).toHaveCount(0);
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
    const scenery = ['TissueVilli', 'PeripheralRedCells', 'ImmuneLookouts'].map(name => {
      const mesh = scene.getObjectByName(name) as InstancedMesh | undefined;
      const road = scene.getObjectByName('RunnerWallRight');
      if (!mesh?.count || !road) return { count: 0, outsideRoad: false };
      const m = mesh.matrix.clone();
      const halfWidth = road.position.x;
      let outsideRoad = true;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        outsideRoad &&= Math.abs(m.elements[12]!) > halfWidth;
      }
      return { count: mesh.count, outsideRoad };
    });
    return {
      scenery,
      eggCorona: Boolean(egg.getObjectByName('EggJellyCorona')),
      eggZ: egg.position.z,
      visible: egg.visible && Math.abs(projection.x) < 1 && Math.abs(projection.y) < 1 && projection.z < 1,
      virusCounts: ['jump', 'slide', 'dodge', 'weak'].map(kind => (scene.getObjectByName(`ComicVirus-${kind}`) as InstancedMesh | undefined)?.count ?? 0),
      cueCounts: ['jump', 'slide', 'dodge', 'weak'].map(kind => (scene.getObjectByName(`VirusRoadCue-${kind}`) as InstancedMesh | undefined)?.count ?? 0),
      tissueShaderDebug: (() => {
        const tunnel = scene.getObjectByName('RunnerTissueTunnel') as Mesh | undefined;
        const material = tunnel?.material;
        const materials = Array.isArray(material) ? material : material ? [material] : [];
        const shaders = materials.map(item => (item as ShaderMaterial).fragmentShader ?? '');
        const shader = shaders.join('\\n');
        // Ignore comments: the shader documents the removed stipple effect in prose.
        const shaderCode = shader.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        return {
          found: Boolean(tunnel),
          materialTypes: materials.map(item => item.type),
          shaderLengths: shaders.map(item => item.length),
          hasFoldPhase: shaderCode.includes('foldPhase'),
          hasFoldHighlight: shaderCode.includes('foldHighlight'),
          hasVeinLine: shaderCode.includes('veinLine'),
          hasStipple: shaderCode.includes('stipple'),
        };
      })(),
    };
  });
  await expect.poll(async () => (await organicScene())?.virusCounts[0]).toBeGreaterThan(0);

  // The first authored lesson hazard is at 128m. Its tutorial event is emitted
  // only when the hazard enters the 24–42m approach window, so wait on game
  // distance rather than an arbitrary 7-second wall-clock timeout.
  await expect.poll(async () => (await state(page)).distance, { timeout: 90000, intervals: [100, 250, 500] }).toBeGreaterThan(86);
  await expect(page.getByTestId('runner-tutorial-hint')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('runner-tutorial-hint')).toHaveAttribute('data-action', /^(jump|slide|dodge)$/);

  // CameraController completes its first chase-frame update asynchronously
  // after the PLAYING transition. The landmark must then be inside the view.
  await expect.poll(async () => (await organicScene())?.visible, { timeout: 10000 }).toBe(true);
  const opening = (await organicScene())!;
  expect(opening.visible).toBe(true);
  expect(opening.cueCounts).toEqual(opening.virusCounts);
  expect(opening.tissueShaderDebug).toMatchObject({
    found: true,
    hasFoldPhase: true,
    hasFoldHighlight: true,
    hasVeinLine: true,
    hasStipple: false,
  });
  expect(opening.eggCorona).toBe(true);
  expect(opening.scenery.every(batch => batch.count > 0 && batch.outsideRoad)).toBe(true);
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
    const headMaterial = (head as Mesh<never, MeshToonMaterial> | undefined)?.material;
    const shade = scene?.getObjectByName('RunnerContactShadow');
    const face = scene?.getObjectByName('RunnerFaceForward');
    const tail = scene?.getObjectByName('RunnerTail');
    if (!road || !head || !shade || !face || !tail || !camera) return null;
    const tailVertices = (tail as Mesh).geometry.getAttribute('position');
    const rearSpan = tailVertices.getZ(tailVertices.count - 1) - tailVertices.getZ(0);
    const forward = face.localToWorld(face.position.clone().set(0, 0, 1));
    const origin = face.getWorldPosition(face.position.clone());
    const faceToCamera = camera.getWorldPosition(camera.position.clone()).sub(origin);
    forward.sub(origin).normalize();
    return {
      roadY: road.position.y,
      pitch: road.rotation.x,
      textureDistance: Number(road.material.uniforms.uOffset?.value),
      headInk: Boolean(scene?.getObjectByName('RunnerHeadInk')),
      headEmissiveIntensity: headMaterial?.emissiveIntensity ?? null,
      headInkColor: (scene?.getObjectByName('RunnerHeadInk') as Mesh<never, ShaderMaterial> | undefined)?.material.uniforms.uInk?.value?.getHexString?.() ?? null,
      tailInk: Boolean(scene?.getObjectByName('RunnerTailInk')),
      rearSpan,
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
  expect(standing!.headEmissiveIntensity).toBeCloseTo(0.12, 3);
  expect(standing!.headInkColor).toBe('21122e');
  expect(standing!.rearSpan).toBeGreaterThan(1);
  await expect.poll(async () => (await model())?.coinInk).toBeGreaterThan(0);
  expect(standing).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });

  const t = await setupTouches(page, context);
  await t.swipe(129, 400, 238, 400);
  await expect.poll(async () => (await state(page)).lane).toBe(1);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });

  await t.swipe(194, 443, 194, 330);
  await expect.poll(async () => (await model())?.height, { intervals: [25, 35, 60] }).toBeGreaterThan(.65);
  await expect(page.getByText('СТРИБОК!')).toHaveCount(0);
  expect((await model())!.shadow).toBeCloseTo(standing!.shadow, 2);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });
  await expect.poll(async () => (await state(page)).height).toBeLessThan(.01);
  await t.swipe(194, 330, 194, 439);
  await expect.poll(async () => (await model())?.squash, { intervals: [25, 35, 50] }).toBeLessThan(.81);
  expect(await model()).toMatchObject({ facePointsForward: true, cameraBehindFace: true, faceVisible: false });
  const later = (await organicScene())!;
  expect(later.visible).toBe(true);
  expect(later.eggZ).toBeCloseTo(opening.eggZ, 5);
  expect(renderErrors).toEqual([]);
});
