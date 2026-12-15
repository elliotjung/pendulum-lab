import { expect, test } from '@playwright/test';
import { createExperimentRoute } from '../../src/product/persistence/share-route';
import { defaultPlanarConfig, toCanonicalPlanar } from '../../src/product/adapters/physics/planar';
import { waitForModernShell } from '../shell';

test.use({ storageState: { cookies: [], origins: [] } });

test('a new visitor can learn or run an experiment from every default entry without choosing an audience', async ({
  page
}) => {
  for (const path of ['/', '/app.html', '/index.html']) {
    await page.goto(path);
    await expect(page.locator('#product-main')).toHaveAttribute('data-product-state', 'ready');
    await expect(page).toHaveURL(/#\/learn$/);
    await expect(page.locator('.rail')).toHaveCount(0);
    await expect(page.locator('.product-header a[href*="legacy.html"]')).toHaveCount(0);
  }
  const navigation = page.getByRole('navigation', { name: '주요 공간' });
  const lab = navigation.getByRole('link', { name: '실험실' });
  await lab.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '질문을 직접 시험하는 실험실' })).toBeVisible();
  await page.goto('/app.html#/lab/double');
  await page.getByRole('button', { name: '한 단계', exact: true }).click();
  await expect(page.locator('#lab-time')).not.toHaveAttribute('data-time', '0');
  expect(await page.evaluate(() => localStorage.getItem('pendulum-lab/ui/audience-mode'))).toBeNull();
});

test('old query and hash URLs expose the original in migration and can be opened in the legacy app', async ({
  page
}) => {
  const query = '?audience=research&tab=lab&w1=0.125';
  for (const oldPath of [`/app.html${query}`, `/${query}#experiment=old-invalid-share`, '/index.html#expansion=old']) {
    await page.goto(oldPath);
    const incoming = page.url();
    await expect(page.getByRole('heading', { name: '질문을 직접 시험하는 실험실' })).toBeVisible();
    await expect(page.getByLabel('기존 JSON 또는 공유 링크')).toHaveValue(incoming);
    await expect(page.getByRole('button', { name: '확인하고 새 실험실에서 열기' })).toBeDisabled();
    expect(page.url()).toBe(incoming);
    expect(await page.evaluate(() => localStorage.getItem('pendulum-lab/ui/audience-mode'))).toBeNull();
  }
  await page.goto(`/app.html${query}`);
  await page.getByRole('link', { name: '기존 앱에서 원본 복구하기' }).click();
  await waitForModernShell(page);
  await expect(page).toHaveURL(/\/legacy\.html\?.*iw1=0\.125/);
  await expect(page.locator('#iw1')).toHaveValue('0.125');
});

test('next.html and app.html both load a previously published product share', async ({ page }) => {
  const experiment = toCanonicalPlanar(defaultPlanarConfig());
  if (!experiment.ok) throw new Error('Could not create the experiment fixture');
  const result = createExperimentRoute(experiment.value);
  if (!result.ok) throw new Error('Could not create the shared experiment fixture');
  for (const entry of ['next.html', 'app.html']) {
    await page.goto(`/${entry}?audience=beginner${result.value}`);
    await expect(page.getByRole('heading', { name: '점질량 이중 진자' })).toBeVisible();
    await expect(page.locator('.core-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await expect(page.getByRole('button', { name: '한 단계', exact: true })).toBeEnabled();
    await expect(page.locator('.rail')).toHaveCount(0);
  }
});
