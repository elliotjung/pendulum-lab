import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { compareVisualBaseline } from './visual-baseline';

const browserErrors = new WeakMap<Page, string[]>();

async function openSystem(page: Page, slug = 'double') {
  await page.goto(`/next.html#/lab/${slug}`);
  await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
}
async function panel(page: Page, name: string) {
  await page.getByRole('tab', { name, exact: true }).click();
}
async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(result.violations.map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) }))).toEqual(
    []
  );
}
async function withinViewport(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test.describe('S06 system-first laboratory', () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    browserErrors.set(page, errors);
  });
  test.afterEach(async ({ page }) => {
    expect(browserErrors.get(page)).toEqual([]);
  });
  test('filters systems, handles empty results, favorites and recent selection in two choices', async ({ page }) => {
    await page.goto('/next.html#/lab');
    await page.getByLabel('시스템 검색', { exact: true }).fill('double point');
    await expect(page.locator('.lab-system-grid article')).toHaveCount(1);
    await page.getByRole('button', { name: '점질량 이중 진자 즐겨찾기', exact: true }).click();
    await page.getByLabel('목록 보기').selectOption('favorites');
    await expect(page.locator('.lab-system-grid article')).toHaveCount(1);
    await page.getByRole('link', { name: '점질량 이중 진자 선택하고 설정하기', exact: true }).click();
    await expect(page.getByRole('button', { name: '실행', exact: true })).toBeEnabled();
    await page.getByRole('link', { name: '시스템 라이브러리', exact: true }).click();
    await page.getByLabel('목록 보기').selectOption('recent');
    await expect(page.locator('.lab-system-grid article')).toHaveCount(1);
    await page.getByLabel('시스템 검색', { exact: true }).fill('no-such-system');
    await expect(page.getByRole('heading', { name: '조건에 맞는 시스템이 없습니다' })).toBeVisible();
    await page.getByRole('button', { name: '필터 초기화' }).click();
    await page.getByLabel('시스템 패밀리').selectOption('discrete-quantum');
    await expect(page.locator('.lab-system-grid article')).toHaveCount(3);
    await page.reload();
    await page.getByLabel('목록 보기').selectOption('favorites');
    await expect(page.locator('.lab-system-grid article')).toHaveCount(0);
  });

  test('edits schema fields, prevents invalid execution and restricts system-specific controls', async ({ page }) => {
    await openSystem(page);
    await panel(page, '조건');
    const mass = page.getByLabel('첫 번째 질량 · m1 (kg)', { exact: true });
    await mass.fill('-1');
    await expect(mass).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('button', { name: '실행', exact: true })).toBeDisabled();
    await audit(page);
    await mass.fill('2');
    await expect(mass).toHaveAttribute('aria-invalid', 'false');
    await page.getByText('상세 조건 펼치기', { exact: true }).click();
    await page.getByLabel('시간 간격 · step (s)', { exact: true }).fill('0.02');
    await page.getByRole('button', { name: '한 단계', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'paused');
    await panel(page, '작업 공간');
    await expect(page.locator('#lab-time')).toHaveAttribute('data-time', '0.02');
    await openSystem(page, 'standard-map');
    await panel(page, '조건');
    await expect(page.locator('#discrete-iterations')).toBeVisible();
    await expect(page.locator('#lab-field-m1, #lab-field-step, #lab-field-duration, #lab-integrator')).toHaveCount(0);
    await openSystem(page, 'quantum-kicked-rotor');
    await panel(page, '조건');
    await expect(page.locator('#lab-field-step, #lab-integrator')).toHaveCount(0);
  });

  // S17 promotes the final mock family. Keep these lifecycle assertions against
  // the real worker; historical mock unit fixtures and PNGs remain preserved.
  test('runs, pauses, steps, cancels, resets and recovers a real discrete worker error', async ({ page }) => {
    await page.addInitScript(() => {
      const Original = window.Worker;
      let fail = true;
      window.Worker = class extends Original {
        constructor(url: string | URL, options?: WorkerOptions) {
          if (fail) {
            fail = false;
            throw new Error('fixture worker startup error');
          }
          super(url, options);
        }
      };
    });
    await openSystem(page, 'quantum-kicked-rotor');
    await panel(page, '조건');
    await page.locator('#discrete-iterations').fill('2048');
    await page.getByRole('button', { name: '조건 적용', exact: true }).click();
    await page.getByRole('button', { name: '실행', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'error');
    await expect(page.getByRole('alert')).toContainText('error');
    await audit(page);
    await page.getByRole('button', { name: '실행', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'running');
    await page.getByRole('button', { name: '일시정지', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'paused');
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-busy', 'false');
    const before = Number(await page.locator('#discrete-iteration').getAttribute('data-iteration'));
    await page.getByRole('button', { name: '한 단계', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-busy', 'false');
    expect(Number(await page.locator('#discrete-iteration').getAttribute('data-iteration'))).toBe(before + 1);
    await page.getByRole('button', { name: '실행 취소', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'cancelled');
    await page.getByRole('button', { name: '처음으로', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '0');
    await panel(page, '조건');
    await page.locator('#discrete-iterations').fill('3');
    await page.getByRole('button', { name: '조건 적용', exact: true }).click();
    await page.getByRole('button', { name: '실행', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'completed');
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '100');
    await panel(page, '분석');
    await expect(page.locator('#discrete-analysis svg')).toBeVisible();
  });

  test('blocks continuous tools and exports a restorable real discrete tray snapshot', async ({ page }) => {
    await openSystem(page, 'standard-map');
    await panel(page, '분석');
    await expect(page.locator('#discrete-plot-kind')).toBeVisible();
    await expect(page.locator('.lab-analysis-choice')).toHaveCount(0);
    await expect(page.locator('#discrete-analysis svg')).toBeVisible();
    await panel(page, '조건');
    await page.locator('#discrete-iterations').fill('3');
    await page.getByRole('button', { name: '조건 적용', exact: true }).click();
    await panel(page, '보관함');
    await page.getByRole('button', { name: '현재 설정 보관', exact: true }).click();
    await expect(page.locator('.lab-tray-entry')).toHaveCount(1);
    await panel(page, '조건');
    await page.locator('#discrete-iterations').fill('4');
    await page.getByRole('button', { name: '조건 적용', exact: true }).click();
    await panel(page, '보관함');
    await page.getByRole('button', { name: /설정 복원$/ }).click();
    await panel(page, '조건');
    await expect(page.locator('#discrete-iterations')).toHaveValue('3');
    await panel(page, '내보내기');
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: '상태 JSON 다운로드', exact: true }).click();
    const download = await pending;
    const payload = JSON.parse(await readFile((await download.path())!, 'utf8'));
    expect(payload).toMatchObject({
      schema: 'pendulum-experiment/v1',
      systemId: 'system:standard-map',
      runtime: { domain: 'iteration', iterations: 3 },
      integrator: { kind: 'internal' }
    });
    expect(payload.analyses).toEqual([]);
    await panel(page, '보관함');
    await page.getByRole('button', { name: /보관 해제$/ }).click();
    await expect(page.locator('.lab-tray-entry')).toHaveCount(0);
    await openSystem(page, 'quantum-kicked-rotor');
    await panel(page, '분석');
    await expect(page.locator('.lab-analysis-choice')).toHaveCount(0);
    await expect(page.locator('#discrete-plot-kind option').filter({ hasText: '푸앵카레' })).toHaveCount(0);
    await expect(page.locator('#discrete-analysis svg')).toBeVisible();
  });

  test('preserves each system draft and cancels execution when navigating away', async ({ page }) => {
    await openSystem(page);
    await panel(page, '조건');
    await page.getByLabel('첫 번째 질량 · m1 (kg)', { exact: true }).fill('7');
    await page.getByRole('button', { name: '실행', exact: true }).click();
    await page.getByRole('link', { name: '시스템 라이브러리', exact: true }).click();
    await page.getByRole('link', { name: '균일 막대 복합 이중 진자 선택하고 설정하기', exact: true }).click();
    await panel(page, '조건');
    await expect(page.getByLabel('첫 번째 질량 · m1 (kg)', { exact: true })).toHaveValue('1');
    await page.goBack();
    await page.getByRole('link', { name: '점질량 이중 진자 선택하고 설정하기', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'cancelled');
    await panel(page, '조건');
    await expect(page.getByLabel('첫 번째 질량 · m1 (kg)', { exact: true })).toHaveValue('7');
  });

  // Each panel keeps the normal timeout and its complete axe/viewport checks.
  for (const name of ['작업 공간', '조건', '분석', '보관함', '내보내기']) {
    test(`supports keyboard panel navigation and 320px reflow: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await openSystem(page, 'quantum-kicked-rotor');
      const workspace = page.getByRole('tab', { name: '작업 공간', exact: true });
      await workspace.focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('tab', { name: '조건', exact: true })).toBeFocused();
      await panel(page, name);
      await withinViewport(page);
      await audit(page);
      await expect(page.getByRole('tabpanel')).toHaveCount(1);
    });
  }

  // Keep every reflow/axe assertion, but give independent viewport journeys
  // their own normal test budget instead of accumulating seven axe runs.
  test('supports 200% zoom and 640px reflow with no axe violations', async ({ page }) => {
    await openSystem(page, 'quantum-kicked-rotor');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    await panel(page, '조건');
    await withinViewport(page);
    await audit(page);
    await page.evaluate(() => {
      document.documentElement.style.zoom = '';
    });
    await page.setViewportSize({ width: 640, height: 900 });
    await withinViewport(page);
    await audit(page);
  });

  test('reviews the complete library and real quantum workspace light/dark visuals', async ({ page }) => {
    await page.goto('/next.html#/lab');
    await page.getByLabel('시스템 패밀리').selectOption('classical');
    await audit(page);
    await compareVisualBaseline('redesign', 's17-lab-library-light.png', (baselineName) =>
      expect(page).toHaveScreenshot(baselineName, { fullPage: true })
    );
    // Every earlier PNG remains historical evidence. New actual QKR views use S17 names.
    await openSystem(page, 'quantum-kicked-rotor');
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await compareVisualBaseline('redesign', 's17-quantum-workspace-light.png', (baselineName) =>
      expect(page).toHaveScreenshot(baselineName, { fullPage: true })
    );
    await page.locator('#product-theme').selectOption('dark');
    await panel(page, '조건');
    await audit(page);
    await compareVisualBaseline('redesign', 's17-quantum-inspector-dark.png', (baselineName) =>
      expect(page).toHaveScreenshot(baselineName, { fullPage: true })
    );
  });
});
