import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createExperimentRoute } from '../../src/product/persistence/share-route';
import { defaultPlanarConfig, toCanonicalPlanar } from '../../src/product/adapters/physics/planar';
import { defaultChainConfig, toCanonicalChain } from '../../src/product/adapters/physics/chain';
import { rotateProject } from '../../src/viz/phase3dMath';

const tolerance = JSON.parse(readFileSync('tests/characterization/numerical-golden.fixture.json', 'utf8')).tolerance
  .numeric as { absolute: number; relative: number };
async function download(page: Page, label: string, info: TestInfo, name: string) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: label, exact: true }).click();
  const result = await pending;
  expect(await result.failure()).toBeNull();
  const bytes = await readFile((await result.path())!);
  await info.attach(name, { body: bytes, contentType: name.endsWith('.csv') ? 'text/csv' : 'application/json' });
  return bytes;
}
function near(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(
    tolerance.absolute + tolerance.relative * Math.max(Math.abs(actual), Math.abs(expected))
  );
}
for (const system of ['double', 'compound-double', 'triple', 'chain'] as const) {
  test(`S28 ${system} recorded phase views preserve raw native CSV, projection and read-only route replay`, async ({
    page
  }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const isChain = system === 'triple' || system === 'chain';
    const base = isChain ? defaultChainConfig(`system:${system}`) : defaultPlanarConfig(`system:${system}`);
    const n = base.initialState.length / 2;
    const initialState = base.initialState.map((value, i) => (i === 0 ? 4 * Math.PI + 0.125 : i === n ? 16 : value));
    const canonical = isChain
      ? toCanonicalChain({ ...defaultChainConfig(`system:${system}`), initialState, duration: 0.02, step: 0.002 })
      : toCanonicalPlanar({
          ...defaultPlanarConfig(`system:${system}`),
          initialState: [initialState[0]!, initialState[1]!, initialState[2]!, initialState[3]!],
          duration: 0.02,
          step: 0.002
        });
    if (!canonical.ok) throw new Error(JSON.stringify(canonical));
    const route = createExperimentRoute(canonical.value);
    if (!route.ok) throw new Error(JSON.stringify(route));
    await page.goto(`/next.html${route.value}`);
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    const beforeStorage = await page.evaluate(() => {
      localStorage.setItem('s28-phase-original', 'untouched source sentinel');
      return { ...localStorage };
    });
    async function steps() {
      for (let i = 0; i < 3; i++) {
        await page.getByRole('button', { name: '한 단계', exact: true }).click();
        await expect(page.locator('#lab-time')).toHaveAttribute('data-time', String((i + 1) * 0.002));
        if (isChain) await expect(page.locator('.chain-workspace')).toHaveAttribute('data-busy', 'false');
      }
    }
    async function csv(name: string) {
      await page.getByRole('tab', { name: '내보내기', exact: true }).click();
      const bytes = await download(page, '궤적 CSV 다운로드', info, name);
      await page.getByRole('tab', { name: '작업 공간', exact: true }).click();
      return bytes;
    }
    await steps();
    const rawCsv = await csv('native-before.csv');
    const rows = rawCsv
      .toString('utf8')
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.split(',').map(Number));
    await page.locator('#native-phase-space > summary').click();
    await page.locator('#phase3d-axis-0').selectOption('0');
    await page.locator('#phase3d-axis-1').selectOption(String(n));
    await page.locator('#phase3d-axis-2').selectOption('1');
    await page.locator('#phase3d-yaw').focus();
    await page.locator('#phase3d-yaw').press('ArrowRight');
    await page.locator('#phase3d-pitch').focus();
    await page.locator('#phase3d-pitch').press('ArrowLeft');
    await page.locator('#phase3d-wrap').check();
    const phase = JSON.parse(
      (await download(page, '3D 위상 좌표·회전 JSON 다운로드', info, 'native-phase.json')).toString('utf8')
    );
    expect(phase.schema).toBe('pendulum-phase-space-3d/v1');
    expect(phase.experiment).toEqual(canonical.value);
    expect(phase.sourceSamples).toBe(rows.length);
    expect(phase.retained + phase.omitted).toBe(rows.length);
    expect(phase.axes.map((axis: { index: number }) => axis.index)).toEqual([0, n, 1]);
    for (const [i, point] of phase.points.entries()) {
      expect(point.time).toBe(rows[i]![0]);
      expect(point.raw).toEqual([rows[i]![1], rows[i]![n + 1], rows[i]![2]]);
      const normalized = point.displayed.map(
        (value: number, j: number) => (value - phase.bounds[j].center) / phase.bounds[j].halfRange
      );
      const expected = rotateProject(
        { x: normalized[0], y: normalized[1], z: normalized[2] },
        phase.yawRad,
        phase.pitchRad
      );
      for (const key of ['x', 'y', 'depth'] as const) near(point.projected[key], expected[key]);
    }
    expect(phase.points[0].raw[0]).toBeGreaterThan(4 * Math.PI);
    expect(Math.abs(phase.points[0].displayed[0])).toBeLessThan(Math.PI);
    await page.locator('#native-phase-density > summary').click();
    const density = JSON.parse(
      (await download(page, '위상 방문 좌표 JSON 다운로드', info, 'native-visits.json')).toString('utf8')
    );
    expect(density.schema).toBe('pendulum-phase-visits/v1');
    expect(density.source).toBe('current-recorded-native-trajectory');
    expect(density.experiment).toEqual(canonical.value);
    expect(density.clippedVelocity).toBeGreaterThan(0);
    for (const [i, point] of density.points.entries()) {
      expect(point.theta).toBe(rows[i]![1]);
      expect(point.omega).toBe(rows[i]![n + 1]);
      near(point.x, ((Math.atan2(Math.sin(point.theta), Math.cos(point.theta)) + Math.PI) / (2 * Math.PI)) * 640);
      near(point.y, 400 - Math.max(0, Math.min(1, (point.omega + 12) / 24)) * 400);
    }
    expect(await csv('native-after-display.csv')).toEqual(rawCsv);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.locator('#native-phase-space').screenshot({ path: info.outputPath('phase-review.png') });
    await info.attach('phase-review', { path: info.outputPath('phase-review.png'), contentType: 'image/png' });
    await page.reload();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await steps();
    expect(await csv('native-route-replay.csv')).toEqual(rawCsv);
    expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(beforeStorage);
    expect(errors).toEqual([]);
  });
}
