import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile, readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { createChainSimulation, defaultChainConfig, toCanonicalChain } from '../../src/product/adapters/physics/chain';
import { defaultLegacyMigrationBase } from '../../src/product/persistence/legacy-migration';

const read = promisify(readFile);
const bounds = JSON.parse(readFileSync('tests/characterization/numerical-golden.fixture.json', 'utf8')).tolerance
  .numeric as {
  absolute: number;
  relative: number;
};
const customConfig = {
  ...defaultChainConfig('system:triple'),
  parameters: { masses: [1.3, 0.7, 2.1], lengths: [0.8, 1.1, 0.65], g: 9.7 },
  gamma: 0.04,
  initialState: [0.4, -0.25, 0.15, 0.125, -0.0625, 0.02],
  integratorId: 'integrator:gauss2' as const,
  tolerance: 1e-9,
  step: 0.002,
  duration: 0.02,
  startTime: 3.5
};
const converted = toCanonicalChain(customConfig);
if (!converted.ok) throw new Error('Invalid canonical base fixture');
const customBase = converted.value;
const inputFile = (name = 'custom-triple.json', text = JSON.stringify(customBase)) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.from(text)
});
async function open(page: Page) {
  await page.goto('/next.html#/lab');
  await page.locator('#legacy-migration > summary').click();
  await page.locator('#legacy-migration-source').fill('?sysType=triple&th1=0.125&tab=lab');
  await page.locator('#legacy-migration-duration').fill('0.02');
}
async function fileMode(page: Page) {
  await page.locator('#legacy-query-base').check();
  await page.locator('#legacy-base-mode').selectOption('file');
}
async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  const bytes = await read((await file.path())!);
  await test.info().attach(file.suggestedFilename(), {
    body: bytes,
    contentType: file.suggestedFilename().endsWith('.csv') ? 'text/csv' : 'application/json'
  });
  return bytes.toString('utf8');
}

test('S28 explicitly selects each default query family while preserving the original double checkbox path', async ({
  page
}) => {
  await open(page);
  await page.locator('#legacy-migration-source').fill('?th1=0.125&tab=lab');
  await expect(page.locator('#legacy-base-system')).not.toBeVisible();
  await page.locator('#legacy-query-base').check();
  await expect(page.locator('#legacy-base-system')).toHaveValue('system:double');
  for (const system of ['system:double', 'system:compound-double', 'system:triple'] as const) {
    await page.locator('#legacy-base-system').selectOption(system);
    await page.getByRole('button', { name: '가져오기 미리보기', exact: true }).click();
    const envelope = JSON.parse(await download(page, '전체 호환 설정 JSON 다운로드'));
    expect(envelope.canonical.systemId).toBe(system);
    expect(envelope.resolved.baseExperiment).toEqual(defaultLegacyMigrationBase(system));
    expect(envelope.sourceText).toBe('?th1=0.125&tab=lab');
  }
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('pendulum-product/legacy-link/v1/'))
    )
  ).toEqual([]);
  await expect(page).toHaveURL(/#\/lab$/);
});

test('S28 uploaded nondefault triple base preserves exact source settings through confirmation, native execution and exports', async ({
  page
}) => {
  await open(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.evaluate(() => localStorage.setItem('s28-original-base', 'read-only original sentinel'));
  await fileMode(page);
  await page.locator('#legacy-base-file').setInputFiles(inputFile());
  await expect(page.locator('#legacy-base-status')).toContainText(
    'custom-triple.json · system:triple · integrator:gauss2'
  );
  await expect(page.getByRole('button', { name: '확인하고 새 실험실에서 열기', exact: true })).toBeDisabled();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('pendulum-product/legacy-link/v1/'))
    )
  ).toEqual([]);
  await page.getByRole('button', { name: '가져오기 미리보기', exact: true }).click();
  await expect(page.getByLabel('가져오기 미리보기', { exact: true })).toContainText('1e-9');
  const envelope = JSON.parse(await download(page, '전체 호환 설정 JSON 다운로드'));
  expect(envelope.resolved.baseExperiment).toEqual(customBase);
  expect(envelope.canonical.parameters).toEqual(customBase.parameters);
  expect(envelope.canonical.integrator).toEqual(customBase.integrator);
  expect(envelope.canonical.initialConditions.theta.values).toEqual([0.125, -0.25, 0.15]);
  expect(envelope.canonical.initialConditions.omega).toEqual(customBase.initialConditions.omega);
  expect(envelope.canonical.runtime).toEqual({ ...customBase.runtime, start: { value: 0, unit: 's' } });
  await page.getByRole('button', { name: '호환 작업공간에서 전달 설정 확인', exact: true }).click();
  await expect(page.locator('.chain-workspace')).toHaveAttribute('data-lab-status', 'ready');
  await expect(page.locator('#legacy-link-context')).toBeVisible();
  await page.getByRole('tab', { name: '내보내기', exact: true }).click();
  const actual = JSON.parse(await download(page, '상태 JSON 다운로드'));
  expect(actual).toEqual(envelope.canonical);
  await page.getByRole('tab', { name: '작업 공간', exact: true }).click();
  await page.getByRole('button', { name: '한 단계', exact: true }).click();
  await expect(page.locator('.chain-workspace')).toHaveAttribute('data-busy', 'false');
  await expect(page.locator('#lab-time')).toHaveAttribute('data-time', '0.002');
  await page.getByRole('tab', { name: '내보내기', exact: true }).click();
  const csv = await download(page, '궤적 CSV 다운로드');
  const row = csv.trim().split(/\r?\n/).at(-1)!.split(',').map(Number);
  const expected = createChainSimulation({
    ...customConfig,
    startTime: 0,
    initialState: [0.125, -0.25, 0.15, 0.125, -0.0625, 0.02]
  }).step();
  expect(row[0]).toBe(expected.time);
  let maxAbsoluteError = 0;
  expected.state.forEach((value, index) => {
    const error = Math.abs(row[index + 1]! - value);
    maxAbsoluteError = Math.max(maxAbsoluteError, error);
    expect(error).toBeLessThanOrEqual(
      bounds.absolute + bounds.relative * Math.max(Math.abs(value), Math.abs(row[index + 1]!))
    );
  });
  test
    .info()
    .annotations.push({ type: 'native-cross-runtime-max-absolute-error', description: String(maxAbsoluteError) });
  await page.reload();
  await expect(page.locator('#legacy-link-context')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('s28-original-base'))).toBe('read-only original sentinel');
  expect(errors).toEqual([]);
});

test('S28 canonical base files reject missing, malformed, oversized and unsupported inputs with keyboard and 320px access', async ({
  page
}) => {
  await open(page);
  await fileMode(page);
  await page.getByRole('button', { name: '가져오기 미리보기', exact: true }).click();
  await expect(page.locator('#legacy-migration [role=alert]')).toContainText('파일을 먼저 선택');
  const unsupported = toCanonicalChain(defaultChainConfig('system:chain'));
  if (!unsupported.ok) throw new Error('fixture');
  for (const [name, buffer, message] of [
    ['unknown-family.json', Buffer.from(JSON.stringify(unsupported.value)), '이중·복합·삼중'],
    ['oversize.json', Buffer.alloc(256 * 1024 + 1, 32), '256 KiB'],
    ['duplicate.json', Buffer.from('{"schema":"x","schema":"x"}'), 'canonical base JSON'],
    ['utf8.json', Buffer.from([0xc3, 0x28]), '올바른 UTF-8 JSON']
  ] as const) {
    await page.locator('#legacy-base-file').setInputFiles({ name, mimeType: 'application/json', buffer });
    await expect(page.getByRole('button', { name: '가져오기 미리보기', exact: true })).toBeEnabled();
    await expect(page.locator('#legacy-migration [role=alert]')).toBeVisible();
    if (message) await expect(page.locator('#legacy-base-status')).toContainText(message);
    await expect(page.getByRole('button', { name: '확인하고 새 실험실에서 열기', exact: true })).toBeDisabled();
  }
  await page.setViewportSize({ width: 320, height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const fileAudit = await new AxeBuilder({ page })
    .include('#legacy-migration')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(fileAudit.violations).toEqual([]);
  await page
    .locator('#legacy-migration')
    .screenshot({ path: `test-results/s28-query-base-file-${test.info().project.name}.png` });
  await page.locator('#legacy-base-mode').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .include('#legacy-migration')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  await page
    .locator('#legacy-migration')
    .screenshot({ path: `test-results/s28-query-base-${test.info().project.name}.png` });
  await expect(page).toHaveURL(/#\/lab$/);
});

test('S28 canceled, edited, replaced and disposed canonical base reads cannot restore stale previews', async ({
  page
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const pending = new Map<string, () => void>();
    (window as unknown as { releaseBase(name: string): void; pendingBases: Map<string, () => void> }).pendingBases =
      pending;
    (window as unknown as { releaseBase(name: string): void }).releaseBase = (name) => {
      pending.get(name)?.();
      pending.delete(name);
    };
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      const reading = original.call(this);
      return this.name.startsWith('deferred-')
        ? new Promise<ArrayBuffer>((resolve, reject) => {
            reading.then((bytes) => pending.set(this.name, () => resolve(bytes)), reject);
          })
        : reading;
    };
  });
  await open(page);
  await fileMode(page);
  async function begin(name: string) {
    await page.locator('#legacy-base-file').setInputFiles(inputFile(name));
    await expect(page.locator('#legacy-base-status')).toContainText('읽는 중');
    await expect
      .poll(() =>
        page.evaluate(
          (key) => (window as unknown as { pendingBases: Map<string, () => void> }).pendingBases.has(key),
          name
        )
      )
      .toBe(true);
    await expect(page.getByRole('button', { name: '가져오기 미리보기', exact: true })).toBeDisabled();
  }
  async function release(name: string) {
    await page.evaluate((key) => (window as unknown as { releaseBase(name: string): void }).releaseBase(key), name);
  }
  for (const action of ['cancel', 'edit', 'mode'] as const) {
    const name = `deferred-${action}.json`;
    await begin(name);
    if (action === 'cancel') await page.getByRole('button', { name: '미리보기 취소', exact: true }).click();
    if (action === 'edit') await page.locator('#legacy-migration-source').fill('?sysType=triple&th1=0.2');
    if (action === 'mode') await page.locator('#legacy-base-mode').selectOption('default');
    await release(name);
    if (action === 'mode') await page.locator('#legacy-base-mode').selectOption('file');
    await expect(page.locator('#legacy-base-status')).toContainText('취소');
    await page.getByRole('button', { name: '가져오기 미리보기', exact: true }).click();
    await expect(page.locator('#legacy-migration [role=alert]')).toContainText('파일을 먼저 선택');
  }
  await begin('deferred-replaced.json');
  await page.locator('#legacy-base-file').setInputFiles(inputFile('replacement.json'));
  await expect(page.locator('#legacy-base-status')).toContainText('replacement.json');
  await release('deferred-replaced.json');
  await expect(page.locator('#legacy-base-status')).toContainText('replacement.json');
  await begin('deferred-disposed.json');
  await page.evaluate(() => {
    location.hash = '#/lab/triple';
  });
  await expect(page.locator('.chain-workspace')).toHaveAttribute('data-lab-status', 'ready');
  await release('deferred-disposed.json');
  await page.evaluate(() => {
    location.hash = '#/lab';
  });
  await page.locator('#legacy-migration > summary').click();
  await fileMode(page);
  await expect(page.locator('#legacy-base-status')).toContainText('파일을 선택');
  await expect(page.getByRole('button', { name: '확인하고 새 실험실에서 열기', exact: true })).toBeDisabled();
  expect(errors).toEqual([]);
});
