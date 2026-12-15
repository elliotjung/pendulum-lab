import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { chromium, expect } from '@playwright/test';

async function verifyProduct(page) {
  const directory = await mkdtemp(join(tmpdir(), 'pendulum-portable-'));
  const path = join(directory, 'pendulum-lab.html');
  const target = pathToFileURL(path);
  try {
    await copyFile('standalone/index.html', path);
    const workers = [];
    page.on('worker', (worker) => workers.push(worker.url()));
    await page.goto(target.href);
    await expect(page.locator('#product-main')).toHaveAttribute('data-product-state', 'ready', { timeout: 20_000 });
    await expect(page.getByRole('link', { name: '배우기', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: '실험실', exact: true })).toBeVisible();
    await expect(page.locator('link[rel=manifest]')).toHaveCount(0);

    target.hash = '#/learn/course-6/6.1';
    await page.goto(target.href);
    await expect(page.locator('.focus-mount')).toHaveAttribute('data-focus-load', 'ready');
    await page.getByRole('button', { name: '실험 실행', exact: true }).click();
    await expect(page.locator('.focus-experiment')).toHaveAttribute('data-focus-status', 'completed');
    await expect(page.locator('[data-focus-results]')).not.toBeEmpty();
    assert.ok(
      workers.some((url) => url.startsWith('blob:')),
      'Learn calculation did not start an embedded worker'
    );
    await page.getByRole('button', { name: '실험실에서 계속', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    assert.ok(page.url().startsWith(`${target.href.split('#')[0]}#/lab/`), 'Learn/Lab transfer left the portable file');
    await page.reload();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
    await page.getByRole('tab', { name: '내보내기', exact: true }).click();
    const pendingDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: '상태 JSON 다운로드', exact: true }).click();
    const download = await pendingDownload;
    const experiment = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(experiment.schema, 'pendulum-experiment/v1');
    assert.equal(experiment.provenance.source.id, 'learn:course-6:6.1:v1');
  } finally {
    await page.close();
    await rm(path, { force: true });
    await rmdir(directory);
  }
}

async function verifyRollback(page) {
  const path = resolve('tmp/standalone-rollback/index.html');
  const html = await readFile(path);
  assert.ok(html.length <= 1_484_800, 'Standalone rollback exceeds its raw byte limit');
  assert.ok(gzipSync(html).length <= 445_440, 'Standalone rollback exceeds its gzip byte limit');
  assert.ok(brotliCompressSync(html).length <= 368_640, 'Standalone rollback exceeds its Brotli byte limit');
  await page.goto(pathToFileURL(path).href);
  await page.waitForFunction(() => Boolean(window.__modernShell), undefined, { timeout: 20_000 });
  // The original app's file:// worker fallback is part of the rollback contract.
  const fallback = await page.evaluate(async () => {
    const runtime = window.PendulumLab;
    if (!runtime?.commands?.run) throw new Error('runtime command API unavailable');
    let event = null;
    window.addEventListener('pendulum-lab:worker-fallback', (rawEvent) => (event = rawEvent.detail), { once: true });
    await runtime.commands.run('index.workerSmoke');
    return { rendered: document.getElementById('toast')?.textContent ?? '', event };
  });
  assert.equal(fallback.event?.protocol, 'file:');
  assert.equal(fallback.event?.mainThread, true);
  assert.match(fallback.rendered, /Web Worker unavailable over file:\/\/; using main thread\./);
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 0);
}

const args = process.argv.slice(2);
const rollback = args.length === 1 && args[0] === '--rollback';
if (!rollback && args.length > 0) throw new Error('Usage: verify-standalone.mjs [--rollback]');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const pageErrors = [];
  const networkRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  if (!rollback) {
    page.on('console', (message) => {
      if (message.type() === 'error') pageErrors.push(message.text());
    });
  }
  await page.route(/^https?:/, async (route) => {
    networkRequests.push(route.request().url());
    await route.abort();
  });
  if (rollback) await verifyRollback(page);
  else await verifyProduct(page);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(networkRequests, []);
  console.log(
    rollback
      ? 'Standalone rollback boots, draws and displays the original file:// worker fallback.'
      : 'Isolated standalone HTML opens Learn/Lab, runs a real worker and exports the reloaded experiment offline.'
  );
} finally {
  await browser.close();
}
