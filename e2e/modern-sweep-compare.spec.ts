import { expect, test } from '@playwright/test';
import { openModernTab } from './shell';

function canvasSum(id: string): number {
  const c = document.getElementById(id) as HTMLCanvasElement | null;
  if (!c) return -1;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 277) {
    s = (s + d[i]! + d[i + 1]! + d[i + 2]! + d[i + 3]!) % 2147483647;
  }
  return s;
}

test('modern Sweep tab paints a chaos map and exports', async ({ page }) => {
  await page.goto('/legacy.html');
  await openModernTab(page, 'sweep', '#tab-sweep');

  // Small/fast sweep for the test.
  await page.evaluate(() => {
    (document.getElementById('sweepRes') as HTMLInputElement).value = '24';
    (document.getElementById('sweepT') as HTMLInputElement).value = '5';
  });
  await page.evaluate(() => document.getElementById('sweepStart')?.click());
  await page.waitForFunction(
    () => (document.getElementById('sweepStatus')?.textContent ?? '').includes('done'),
    undefined,
    { timeout: 30000 }
  );

  // The chaos map canvas is non-blank.
  expect(await page.evaluate(canvasSum, 'sweepCanvas')).toBeGreaterThan(0);

  // CSV export downloads.
  const dl = page.waitForEvent('download');
  await page.evaluate(() => document.getElementById('sweepExportCSV')?.click());
  expect((await dl).suggestedFilename()).toContain('.csv');
});

test('modern Compare tab overlays integrators and benchmarks', async ({ page }) => {
  await page.goto('/legacy.html');
  await openModernTab(page, 'compare', '#tab-compare');
  await expect(page.locator('#tab-compare')).not.toHaveAttribute('aria-busy', 'true');
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __modernTabs?: { compare?: unknown } }).__modernTabs?.compare)
  );

  const before = await page.evaluate(canvasSum, 'cmpCanvas');
  await page.locator('#cmpStart').click();
  await expect.poll(() => page.evaluate(canvasSum, 'cmpCanvas')).not.toBe(before);

  // Benchmark fills the per-method fields.
  await page.evaluate(() => document.getElementById('cmpBenchBtn')?.click());
  await page.waitForFunction(
    () => (document.getElementById('bRK4')?.textContent ?? '').includes('steps/ms'),
    undefined,
    { timeout: 20000 }
  );
  await expect(page.locator('#bEuler')).toContainText('steps/ms');

  await page.evaluate(() => document.getElementById('cmpStop')?.click());
});
