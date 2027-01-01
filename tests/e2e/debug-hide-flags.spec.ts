import { devices, expect, test } from '@playwright/test';
import type { Object3D, Scene } from 'three';
import { openRunner, startRun } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

type Found = {
  shadow: number;
  shadowVisible: number;
  headInk: number;
  tailInk: number;
  eggMouth: number;
  eggMouthChildren: number;
  eggDisk: number;
  fogColor: string | null;
  cues: number;
  cuesVisible: number;
};

const inspect = (page: import('@playwright/test').Page) => page.evaluate((): Found | null => {
  const scene = (window as Window & { __TOLOVERUNNER_SCENE__?: Scene }).__TOLOVERUNNER_SCENE__;
  if (!scene) return null;
  const f: Found = {
    shadow: 0, shadowVisible: 0, headInk: 0, tailInk: 0,
    eggMouth: 0, eggMouthChildren: 0, eggDisk: 0, fogColor: scene.fog?.color.getHexString() ?? null, cues: 0, cuesVisible: 0,
  };
  scene.traverse((o: Object3D) => {
    if (o.name === 'RunnerContactShadow') {
      f.shadow++;
      if (o.visible) f.shadowVisible++;
    } else if (o.name === 'RunnerHeadInk') f.headInk++;
    else if (o.name === 'RunnerTailInk') f.tailInk++;
    else if (o.name === 'EggMouth') { f.eggMouth++; f.eggMouthChildren = o.children.length; }
    else if (o.name === 'EggMouthDisk') f.eggDisk++;
    else if (o.name.startsWith('VirusRoadCue-')) {
      f.cues++;
      if (o.visible) f.cuesVisible++;
    }
  });
  return f;
});

async function load(page: import('@playwright/test').Page, query: string) {
  test.setTimeout(120_000);
  await openRunner(page, `/${query}`);
  await startRun(page);
  await expect.poll(() => inspect(page).then(f => f?.eggMouth ?? 0), { timeout: 30_000 }).toBeGreaterThan(0);
  return (await inspect(page))!;
}

test('baseline without ?hide= has every diagnostic target', async ({ page }) => {
  const f = await load(page, '');
  expect(f.shadow).toBe(1);
  expect(f.shadowVisible).toBe(1);
  expect(f.headInk).toBe(1);
  expect(f.tailInk).toBe(1);
  expect(f.eggDisk).toBe(1);
  expect(f.eggMouthChildren).toBe(3);
  expect(f.fogColor).toBe('3a253c');
  expect(f.cues).toBeGreaterThan(0);
  expect(f.cuesVisible).toBe(f.cues);
});

test('?hide=shadow keeps mesh mounted but invisible (shadowRef safe)', async ({ page }) => {
  const f = await load(page, '?hide=shadow');
  expect(f.shadow).toBe(1);
  expect(f.shadowVisible).toBe(0);
  expect(f.headInk).toBe(1);
  expect(f.eggDisk).toBe(1);
});

test('?hide=ink removes both runner ink shells', async ({ page }) => {
  const f = await load(page, '?hide=ink');
  expect(f.headInk).toBe(0);
  expect(f.tailInk).toBe(0);
  expect(f.shadow).toBe(1);
});

test('?hide=egg removes EggMouthDisk but keeps EggMouth', async ({ page }) => {
  const f = await load(page, '?hide=EGG');
  expect(f.eggDisk).toBe(0);
  expect(f.eggMouth).toBe(1);
  expect(f.eggMouthChildren).toBe(2);
  expect(f.fogColor).toBe('3a253c');
  expect(f.shadow).toBe(1);
});

test('?hide=cues makes every VirusRoadCue invisible', async ({ page }) => {
  const f = await load(page, '?hide=cues');
  expect(f.cues).toBeGreaterThan(0);
  expect(f.cuesVisible).toBe(0);
});
