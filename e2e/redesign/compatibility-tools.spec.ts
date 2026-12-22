import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { executeOgyRequest } from '../../src/product/lab/compatibility-tools/ogy';
import type { OgyArtifact, OgyRow } from '../../src/product/lab/compatibility-tools/contracts';

async function open(page: Page) {
  await page.goto('/next.html#/lab/double');
  await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
  await page.locator('#compatibility-tools > summary').click();
  await expect(page.getByRole('button', { name: '소리 활성화', exact: true })).toBeVisible();
}
async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}
const workerUrl = (url: URL) =>
  /\/src\/product\/lab\/compatibility-tools\/ogy\.worker\.ts$|\/assets\/ogy\.worker-[^/]+\.js$/.test(url.pathname);

test.describe('S28 native sonification and independent OGY tools', () => {
  test('OGY uses real workers and exact native outputs, preserves source and exports full finite records', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await open(page);
    await expect(page.locator('#compatibility-tools')).toContainText(
      '현재 선택한 진자의 운동방정식이나 제어기를 바꾸지 않습니다'
    );
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'completed');
    await expect(page.locator('.compatibility-ogy-result')).toContainText('조기 이탈 · 수렴 판정 안 함');
    const artifact = JSON.parse(await download(page, 'OGY 설정·결과 JSON')) as OgyArtifact;
    const native = executeOgyRequest(artifact.request);
    expect(artifact.benchmark).toBe('independent-henon-map');
    expect(artifact.controlled).toEqual(native.controlled);
    expect(artifact.uncontrolled).toEqual(native.uncontrolled);
    expect(artifact.fixedPoint).toEqual(native.fixedPoint);
    // Math.hypot is implementation-approximated. Use the worker's engine
    // for distances while keeping the native reference coordinates exact.
    const expectedRows = await page.evaluate(
      ({ controlledRows, uncontrolledRows, fixedPoint, offsetX, offsetY }) => {
        const [fixedX, fixedY] = fixedPoint;
        const withBrowserDistances = (rows: readonly OgyRow[]): OgyRow[] =>
          rows.map(([iteration, x, y, deltaA]) => [
            iteration,
            x,
            y,
            deltaA,
            iteration === 0 ? Math.hypot(offsetX, offsetY) : Math.hypot(x - fixedX!, y - fixedY!)
          ]);
        return {
          controlledRows: withBrowserDistances(controlledRows),
          uncontrolledRows: withBrowserDistances(uncontrolledRows)
        };
      },
      {
        controlledRows: native.controlledRows,
        uncontrolledRows: native.uncontrolledRows,
        fixedPoint: native.fixedPoint,
        offsetX: native.request.settings.offsetX,
        offsetY: native.request.settings.offsetY
      }
    );
    expect(artifact.controlledRows).toEqual(expectedRows.controlledRows);
    expect(artifact.uncontrolledRows).toEqual(expectedRows.uncontrolledRows);
    expect(artifact.request.source.systemId).toBe('system:double');
    expect(artifact.controlled.captured).toBe(true);
    expect(artifact.uncontrolled.captured).toBe(false);
    expect(artifact.controlledRows).toHaveLength(1025);
    const csv = (await download(page, 'OGY 비교 기록 CSV')).trim().split('\r\n');
    expect(csv).toHaveLength(1 + artifact.controlledRows.length + artifact.uncontrolledRows.length);
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await expect(page.locator('#lab-time')).toHaveAttribute('data-time', '0');
    await page.getByRole('tab', { name: '내보내기', exact: true }).click();
    expect(JSON.parse(await download(page, '상태 JSON 다운로드'))).toEqual(artifact.request.source);
    expect(errors).toEqual([]);
  });

  test('cancels a pending native worker, rejects non-saddle/invalid settings and permits a fresh retry', async ({
    page
  }) => {
    await open(page);
    let unblock: (() => void) | undefined;
    let observed: (() => void) | undefined;
    let finished: (() => void) | undefined;
    const waiting = new Promise<void>((resolve) => {
      observed = resolve;
    });
    const blocked = new Promise<void>((resolve) => {
      unblock = resolve;
    });
    const handled = new Promise<void>((resolve) => {
      finished = resolve;
    });
    await page.route(workerUrl, async (route) => {
      observed!();
      await blocked;
      await route.abort();
      finished!();
    });
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await waiting;
    await page.getByRole('button', { name: 'OGY 계산 취소', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'empty');
    await expect(page.getByRole('button', { name: 'OGY 설정·결과 JSON', exact: true })).toBeDisabled();
    unblock!();
    await handled;
    await page.unroute(workerUrl);
    await page.getByLabel('Hénon a · 명목 제어 매개변수 (1)', { exact: true }).fill('0.1');
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'error');
    await expect(page.locator('#compatibility-tools [role=alert]')).toContainText('saddle');
    await page.getByLabel('Hénon a · 명목 제어 매개변수 (1)', { exact: true }).fill('1.4');
    await page.getByLabel('OGY 최대 반복 수 (1)', { exact: true }).fill('3001');
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'error');
    await expect(page.getByRole('button', { name: 'OGY 비교 기록 CSV', exact: true })).toBeDisabled();
    await page.getByLabel('OGY 최대 반복 수 (1)', { exact: true }).fill('1024');
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'completed');
    await page.getByLabel('OGY 선형 제어 반경 (1)', { exact: true }).fill('0.06');
    await expect(page.getByRole('button', { name: 'OGY 설정·결과 JSON', exact: true })).toBeDisabled();
  });

  test('reports worker startup failure without stale export and recovers by a new calculation', async ({ page }) => {
    await open(page);
    await page.route(workerUrl, (route) => route.abort());
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'error');
    await expect(page.getByRole('button', { name: 'OGY 설정·결과 JSON', exact: true })).toBeDisabled();
    await page.unroute(workerUrl);
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).click();
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'completed');
  });

  test('creates the real Web Audio graph only after opt-in, silences on pause and closes on route exit', async ({
    page,
    browserName
  }) => {
    test.skip(
      browserName === 'webkit' && process.platform === 'win32',
      'Existing Windows WebKit native AudioContext host limitation'
    );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const counts = { created: 0, closed: 0, oscillators: 0, targets: [] as number[] };
      Object.assign(window, { __compatibilityAudioProbe: counts });
      const Native = window.AudioContext;
      window.AudioContext = class extends Native {
        constructor() {
          super();
          counts.created++;
        }
        override createOscillator() {
          counts.oscillators++;
          return super.createOscillator();
        }
        override createGain() {
          const node = super.createGain();
          const target = node.gain.setTargetAtTime.bind(node.gain);
          node.gain.setTargetAtTime = (value, time, constant) => {
            counts.targets.push(value);
            if (counts.targets.length > 256) counts.targets.shift();
            return target(value, time, constant);
          };
          return node;
        }
        override close() {
          counts.closed++;
          return super.close();
        }
      };
    });
    const probe = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __compatibilityAudioProbe: { created: number; closed: number; oscillators: number; targets: number[] };
            }
          ).__compatibilityAudioProbe
      );
    await open(page);
    expect((await probe()).created).toBe(0);
    await page.getByRole('button', { name: '실행', exact: true }).click();
    await page.getByRole('button', { name: '소리 활성화', exact: true }).click();
    await expect(page.getByRole('button', { name: '소리 끄기', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await probe()).targets.some((value) => value > 0)).toBe(true);
    expect((await probe()).created).toBe(1);
    expect((await probe()).oscillators).toBe(2);
    await page.getByRole('button', { name: '일시정지', exact: true }).click();
    await expect.poll(async () => (await probe()).targets.slice(-2)).toEqual([0, 0]);
    await page.locator('#native-setup > summary').click();
    const fullSetupText = await download(page, '전체 설정 JSON 다운로드');
    const fullSetup = JSON.parse(fullSetupText);
    await test.info().attach('s28-audio-full-setup.json', { body: fullSetupText, contentType: 'application/json' });
    expect(Object.keys(fullSetup).sort()).toEqual(['controls', 'experiment', 'schema']);
    expect(Object.keys(fullSetup.controls).sort()).toEqual(['angleUnit', 'ensemble', 'playback', 'render', 'workflow']);
    await page.getByRole('tab', { name: '내보내기', exact: true }).click();
    const canonicalText = await download(page, '상태 JSON 다운로드');
    const canonical = JSON.parse(canonicalText);
    await test.info().attach('s28-audio-canonical.json', { body: canonicalText, contentType: 'application/json' });
    expect(fullSetup.experiment).toEqual(canonical);
    for (const artifact of [fullSetup, canonical])
      expect(JSON.stringify(artifact)).not.toMatch(
        /"[^"\n]*(?:audioContext|mediaStream|stream|permission|audioActivation|audioConsent)[^"\n]*"\s*:/i
      );
    await page.getByRole('tab', { name: '작업 공간', exact: true }).click();
    await expect(page.getByRole('button', { name: '소리 끄기', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await page.locator('#compatibility-tools > summary').click();
    await expect(page.getByRole('button', { name: '소리 활성화', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect((await probe()).created).toBe(0);
    expect((await probe()).oscillators).toBe(0);
    await page.getByRole('button', { name: '소리 활성화', exact: true }).click();
    expect((await probe()).created).toBe(1);
    await page.getByLabel('소리 크기 · master gain (1)', { exact: true }).fill('0.3');
    await expect(page.getByRole('button', { name: '소리 활성화', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await expect(page.getByLabel('소리 크기 · master gain (1)', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    await page.getByRole('link', { name: '시스템 라이브러리', exact: true }).click();
    await expect.poll(async () => (await probe()).closed).toBe(1);
    expect(errors).toEqual([]);
    test.info().annotations.push({
      type: 's28-audio-session-omission',
      description: JSON.stringify({
        realGraph: true,
        reloadedConsent: false,
        reloadedContexts: 0,
        fullSetupSchema: fullSetup.schema,
        canonicalEqualsSetupExperiment: true,
        runtimeHandlesAndPermissionsOmitted: true
      })
    });
  });

  test('keeps keyboard, 320px and 200% controls accessible without starting sound', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page);
    await page.getByRole('button', { name: 'OGY 제어·대조군 계산', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#compatibility-tools')).toHaveAttribute('data-compatibility-ogy-status', 'completed');
    await expect(page.getByRole('button', { name: '소리 활성화', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axe.violations.map((entry) => entry.id)).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'OGY 설정·결과 JSON', exact: true })).toBeEnabled();
  });
});
