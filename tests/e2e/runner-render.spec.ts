import { devices, expect, test } from '@playwright/test';
import type { Mesh, Scene, ShaderMaterial } from 'three';
import { openRunner, startRun, state } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off' });

test('the road is horizontal and the player has separate jump and slide poses', async ({ page, context }) => {
  const renderErrors: string[] = [];
  page.on('pageerror', error => renderErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader error/i.test(message.text())) renderErrors.push(message.text());
  });
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);

  const model = () => page.evaluate(() => {
    const scene = (window as Window & { __TOLOVERUNNER_SCENE__?: Scene }).__TOLOVERUNNER_SCENE__;
    const road = scene?.getObjectByName('RunnerRoad') as Mesh<never, ShaderMaterial> | undefined;
    const head = scene?.getObjectByName('RunnerHead');
    const shade = scene?.getObjectByName('RunnerContactShadow');
    if (!road || !head || !shade) return null;
    return {
      roadY: road.position.y,
      pitch: road.rotation.x,
      textureDistance: Number(road.material.uniforms.uOffset?.value),
      leftWall: scene?.getObjectByName('RunnerWallLeft')?.position.x ?? 0,
      rightWall: scene?.getObjectByName('RunnerWallRight')?.position.x ?? 0,
      squash: head.parent?.scale.y ?? 0,
      height: head.getWorldPosition(head.position.clone()).y,
      shadow: shade.getWorldPosition(shade.position.clone()).y,
    };
  });
  const standing = await model();
  expect(standing).not.toBeNull();
  expect(standing!.roadY).toBeLessThan(0);
  expect(standing!.pitch).toBeCloseTo(-Math.PI / 2);
  expect(standing!.textureDistance).toBeGreaterThan(0);
  expect(standing!.leftWall).toBeLessThan(-2);
  expect(standing!.rightWall).toBeGreaterThan(2);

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
  await release();
  await expect.poll(async () => (await state(page)).height).toBeLessThan(0.01);

  await hold('touch-slide');
  await expect.poll(async () => (await model())?.squash, { intervals: [25, 35, 50] }).toBeLessThan(0.81);
  await release();
  expect(renderErrors).toEqual([]);
});
