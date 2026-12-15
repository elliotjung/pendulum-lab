import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { rhsDouble } from '../../src/physics/double';
import { runAllValidationChecks } from '../../src/validation/validationSuite';
import type { RuntimeSnapshot } from '../../src/types/domain';
import type { createProductRuntimeApi } from '../../src/product/app/browser-api-runtime';

type Api = ReturnType<typeof createProductRuntimeApi>['api'];
type ApiWindow = Window & { PendulumLab: Api; PendulumLabIndex: Api };
async function open(page: Page, system = 'double') {
  await page.goto(`/next.html#/lab/${system}`);
  await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
  expect(await page.evaluate(() => 'PendulumLab' in window)).toBe(false);
  await page.locator('#product-browser-api > summary').click();
  await page.getByRole('button', { name: '스크립트 API 활성화', exact: true }).click();
  await expect(page.locator('#product-browser-api')).toHaveAttribute('data-browser-api-status', 'ready');
}
async function readSnapshot(page: Page): Promise<RuntimeSnapshot> {
  return page.evaluate(() => (window as unknown as ApiWindow).PendulumLab.state.snapshot());
}
async function commandDownload(page: Page, id: string) {
  const pending = page.waitForEvent('download');
  await page.evaluate((command) => (window as unknown as ApiWindow).PendulumLab.commands.run(command), id);
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return JSON.parse(await readFile((await file.path())!, 'utf8'));
}

test.describe('S28 explicit native browser public namespace', () => {
  for (const system of ['double', 'compound-double', 'triple']) {
    test(`${system}: connects state patches, actual scheduler and commands to the live workspace and exports native manifest`, async ({
      page
    }) => {
      await open(page, system);
      const before = await readSnapshot(page);
      expect(before.systemType).toBe(system);
      expect(before.state).toHaveLength(system === 'triple' ? 6 : 4);
      const patch = {
        parameters: { ...before.parameters, m1: 1.75 },
        dt: 0.003,
        tolerance: 1e-8,
        mode: 'research' as const,
        stepsPerFrame: 17,
        simTime: 3,
        seed: 42
      };
      const after = await page.evaluate(
        (value) => (window as unknown as ApiWindow).PendulumLab.state.applyPatch(value),
        patch
      );
      expect(after.parameters.m1).toBe(1.75);
      expect(after.simTime).toBe(3);
      expect(after.mode).toBe('research');
      expect(after.stepsPerFrame).toBe(17);
      expect(after.seed).toBe(42);
      await expect(page.locator('#lab-time')).toHaveAttribute('data-time', '3');
      await expect(page.locator('#playback-mode')).toHaveValue('research');
      await expect(page.locator('#playback-budget')).toHaveValue('17');
      expect(await readSnapshot(page)).toEqual(after);
      const rejected = await page.evaluate(() => {
        const api = (window as unknown as ApiWindow).PendulumLab;
        try {
          api.state.applyPatch({ dt: -1 });
          return '';
        } catch (error) {
          return String(error);
        }
      });
      expect(rejected).toContain('검증 실패');
      expect(await readSnapshot(page)).toEqual(after);
      const rejectedTiming = await page.evaluate(() => {
        try {
          (window as unknown as ApiWindow).PendulumLab.state.applyPatch({ stepsPerFrame: 61 });
          return '';
        } catch (error) {
          return String(error);
        }
      });
      expect(rejectedTiming).not.toBe('');
      expect(await readSnapshot(page)).toEqual(after);
      await page.evaluate(() => (window as unknown as ApiWindow).PendulumLab.commands.run('simulation.toggle'));
      await expect.poll(async () => (await readSnapshot(page)).simTime).toBeGreaterThan(3);
      await page.evaluate(() => (window as unknown as ApiWindow).PendulumLab.commands.run('simulation.toggle'));
      await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'paused');
      const paused = await readSnapshot(page);
      const manifest = await commandDownload(page, 'index.exportSubmissionManifest');
      expect(manifest.schemaVersion).toBe('pendulum-submission/v10-ts');
      expect(manifest.runtime).toEqual(paused);
      expect(manifest.limitations.length).toBeGreaterThan(0);
      await page.evaluate(() => (window as unknown as ApiWindow).PendulumLab.commands.run('simulation.reset'));
      expect((await readSnapshot(page)).simTime).toBe(3);
      expect(
        await page.evaluate(
          () =>
            (window as unknown as ApiWindow).PendulumLabIndex.physics ===
            (window as unknown as ApiWindow).PendulumLab.physics
        )
      ).toBe(true);
    });
  }

  test('keeps direct native physics, native validation reports and genuine module-worker commands', async ({
    page
  }) => {
    const workerRequests: string[] = [];
    page.on('worker', (worker) => workerRequests.push(worker.url()));
    await open(page);
    const input = [0.3, -0.2, 0.1, -0.05];
    const p = { m1: 1.2, m2: 0.8, l1: 1.1, l2: 0.7, g: 9.81 };
    const result = await page.evaluate(
      ({ input, p }) =>
        Array.from(
          (window as unknown as ApiWindow).PendulumLab.physics.derivative(
            'double',
            new Float64Array(input),
            p,
            0.04,
            new Float64Array(4)
          )
        ),
      { input, p }
    );
    expect(result).toEqual(Array.from(rhsDouble(new Float64Array(input), p, 0.04, new Float64Array(4))));
    const validation = await commandDownload(page, 'index.validationReport');
    expect(validation).toEqual(runAllValidationChecks());
    await page.evaluate(async () => {
      const api = (window as unknown as ApiWindow).PendulumLab;
      const timings: number[] = [];
      const off = api.events.on('worker:latency', (entry) => timings.push(entry.latencyMs));
      await api.commands.run('index.workerSmoke');
      off();
      Object.assign(window, { __s28ApiWorkerTimings: timings });
    });
    const timings = await page.evaluate(
      () => (window as unknown as Window & { __s28ApiWorkerTimings: number[] }).__s28ApiWorkerTimings
    );
    expect(timings).toHaveLength(1);
    expect(timings.every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
    expect(workerRequests.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => Object.isFrozen((window as unknown as ApiWindow).PendulumLab))).toBe(true);
  });

  test('unbinds old workspaces on navigation and refuses unknown user namespaces without mutation', async ({
    page
  }) => {
    await open(page);
    await page.getByRole('link', { name: '배우기', exact: true }).first().click();
    await expect(page.locator('#product-main')).toHaveAttribute('data-product-state', 'ready');
    const missing = await page.evaluate(() => {
      try {
        (window as unknown as ApiWindow).PendulumLab.state.snapshot();
        return '';
      } catch (error) {
        return String(error);
      }
    });
    expect(missing).toContain('실험실');
    await page.goto('/next.html#/lab/compound-double');
    await page.reload();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await page.evaluate(() =>
      Object.defineProperty(window, 'PendulumLab', { configurable: true, value: { user: 'keep-original' } })
    );
    await page.locator('#product-browser-api > summary').click();
    await page.getByRole('button', { name: '스크립트 API 활성화', exact: true }).click();
    await expect(page.locator('#product-browser-api')).toHaveAttribute('data-browser-api-status', 'error');
    expect(await page.evaluate(() => (window as Window & { PendulumLab: unknown }).PendulumLab)).toEqual({
      user: 'keep-original'
    });
    expect(await page.evaluate(() => 'PendulumLabIndex' in window)).toBe(false);
  });
});
