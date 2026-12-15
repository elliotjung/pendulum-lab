import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import unit from '../../content/learn/course-1/1.1';

const key = 'pendulum-lab/product/locale/v1';
async function ready(page: Page) {
  await expect(page.locator('#product-main')).toHaveAttribute('data-product-state', 'ready');
}
async function stateJson(page: Page, attachment?: string) {
  const en = (await page.locator('#product-locale').inputValue()) === 'en';
  await page.getByRole('tab', { name: en ? 'Export' : '내보내기', exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: en ? 'Download state JSON' : '상태 JSON 다운로드', exact: true }).click();
  const file = await pending;
  const text = await readFile((await file.path())!, 'utf8');
  if (attachment) await test.info().attach(attachment, { body: text, contentType: 'application/json' });
  return JSON.parse(text);
}

test.describe('S28 independent product locale preference', () => {
  test('combines locale and theme changes without serializing view preferences into canonical or full setup', async ({
    page
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pendulum-lab/ui/color-theme', 'light');
      localStorage.setItem('s28-theme-user-original', '{"opaque":1.234567890123}');
      Object.assign(window, { __s28ThemeAudioContexts: 0 });
      const Native = window.AudioContext;
      if (Native)
        window.AudioContext = class extends Native {
          constructor() {
            super();
            const state = window as unknown as { __s28ThemeAudioContexts: number };
            state.__s28ThemeAudioContexts++;
          }
        };
    });
    await page.goto('/next.html#/lab/double');
    await ready(page);
    const before = await stateJson(page, 's28-locale-theme-canonical-before.json');
    await page.locator('#product-locale').selectOption('en');
    await page.locator('#product-theme').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('pendulum-product/theme/v1'))).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('pendulum-lab/ui/color-theme'))).toBe('light');
    expect(await stateJson(page, 's28-locale-theme-canonical-dark-en.json')).toEqual(before);
    await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
    await page.locator('#native-setup > summary').click();
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: '전체 설정 JSON 다운로드', exact: true }).click();
    const file = await pending;
    expect(await file.failure()).toBeNull();
    const setupText = await readFile((await file.path())!, 'utf8');
    const setup = JSON.parse(setupText);
    await test.info().attach('s28-locale-theme-full-setup.json', { body: setupText, contentType: 'application/json' });
    expect(setup.experiment).toEqual(before);
    for (const artifact of [before, setup])
      expect(JSON.stringify(artifact)).not.toMatch(/"[^"\n]*(?:locale|theme)[^"\n]*"\s*:/i);
    await page.reload();
    await ready(page);
    await expect(page.locator('#product-locale')).toHaveValue('en');
    await expect(page.locator('#product-theme')).toHaveValue('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await stateJson(page, 's28-locale-theme-canonical-reloaded.json')).toEqual(before);
    await page.locator('#product-theme').selectOption('light');
    await page.locator('#product-locale').selectOption('ko');
    expect(await stateJson(page, 's28-locale-theme-canonical-light-ko.json')).toEqual(before);
    expect(
      await page.evaluate(() => (window as unknown as { __s28ThemeAudioContexts: number }).__s28ThemeAudioContexts)
    ).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('s28-theme-user-original'))).toBe(
      '{"opaque":1.234567890123}'
    );
    test.info().annotations.push({
      type: 's28-locale-theme-omission',
      description: JSON.stringify({
        canonicalUnchanged: true,
        fullSetupPreferencesOmitted: true,
        reloadedLocale: 'en',
        reloadedTheme: 'dark',
        themePersistence: 'own-product-key'
      })
    });
  });
  test('keeps initial storage untouched, uses a separate preference and preserves original science language', async ({
    page
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pendulum-lab/ui/nav-locale', 'en');
      localStorage.setItem('s28-user-original', '{"notes":"실행","value":1.234567890123}');
      Object.assign(window, {
        __s28LocaleStorageBefore: Object.fromEntries(
          Object.keys(localStorage).map((name) => [name, localStorage.getItem(name)])
        )
      });
    });
    await page.goto('/next.html#/learn');
    await ready(page);
    await expect(page.locator('#product-locale')).toHaveValue('ko');
    expect(
      await page.evaluate(() =>
        Object.fromEntries(Object.keys(localStorage).map((name) => [name, localStorage.getItem(name)]))
      )
    ).toEqual(
      await page.evaluate(() => (window as unknown as { __s28LocaleStorageBefore: unknown }).__s28LocaleStorageBefore)
    );
    await page.getByLabel('표시 언어', { exact: true }).selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(
      page
        .getByRole('navigation', { name: 'Main spaces', exact: true })
        .getByRole('link', { name: 'Learn', exact: true })
    ).toBeVisible();
    await expect(page.locator('#product-locale-notice')).toHaveText('Untranslated explanations remain in Korean.');
    await expect(page.getByRole('heading', { name: '움직임을 이해하는 배우기', exact: true })).toHaveAttribute(
      'lang',
      'ko'
    );
    expect(await page.evaluate((name) => localStorage.getItem(name), key)).toBe('en');
    expect(await page.evaluate(() => localStorage.getItem('pendulum-lab/ui/nav-locale'))).toBe('en');
    expect(await page.evaluate(() => localStorage.getItem('s28-user-original'))).toBe(
      '{"notes":"실행","value":1.234567890123}'
    );
    await page.reload();
    await ready(page);
    await expect(page.getByLabel('Language', { exact: true })).toHaveValue('en');
  });

  test('translates a loaded actual unit and accessible math while preserving formulas and lab state across language changes', async ({
    page
  }) => {
    await page.goto('/next.html?lang=en#/learn/course-1/1.1');
    await ready(page);
    await expect(page.locator('[data-content-state=ready]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(unit.title.en);
    await expect(page.locator(`[data-translation-key="${unit.summary.key}"]`)).toHaveText(unit.summary.en);
    await expect(page.locator('[role=math]').first()).toHaveAttribute(
      'aria-label',
      unit.equations[0]!.accessibleText.en
    );
    const expressions = await page.locator('.learn-formula [aria-hidden=true]').allTextContents();
    expect(expressions).toEqual(unit.equations.map((equation) => equation.expression));
    await page.getByLabel('Language', { exact: true }).selectOption('ko');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(unit.title.ko);
    expect(await page.locator('.learn-formula [aria-hidden=true]').allTextContents()).toEqual(expressions);
    await page.reload();
    await ready(page);
    await expect(page.locator('#product-locale')).toHaveValue('ko');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(unit.title.ko);
    await page.goto('/next.html#/lab/double');
    await ready(page);
    const before = await stateJson(page);
    await page.getByLabel('표시 언어', { exact: true }).selectOption('en');
    expect(await stateJson(page)).toEqual(before);
    await page.getByRole('tab', { name: 'Workspace', exact: true }).click();
    await page.getByRole('button', { name: 'One step', exact: true }).click();
    await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'paused');
    const time = await page.locator('#lab-time').getAttribute('data-time');
    await page.getByLabel('Language', { exact: true }).selectOption('ko');
    await expect(page.locator('#lab-time')).toHaveAttribute('data-time', time!);
    await expect(page.getByRole('button', { name: '한 단계', exact: true })).toBeVisible();
  });

  test('supports keyboard/320px language changes, keeps authored input and fallback user prose untouched, and passes axe', async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/next.html#/lab');
    await ready(page);
    await page.locator('#legacy-migration > summary').click();
    await page.getByLabel('기존 JSON 또는 공유 링크', { exact: true }).fill('실행 1.234567890123 θ² = g/l');
    await page.evaluate(() => {
      const original = document.createElement('p');
      original.id = 's28-user-visible-text';
      original.setAttribute('data-user-content', '');
      original.textContent = '실행';
      document.getElementById('product-main')!.append(original);
    });
    await page.getByLabel('표시 언어', { exact: true }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Language', { exact: true })).toHaveValue('en');
    await expect(page.locator('#legacy-migration-source')).toHaveValue('실행 1.234567890123 θ² = g/l');
    await expect(page.locator('#s28-user-visible-text')).toHaveText('실행');
    await expect(page.locator('#s28-user-visible-text')).toHaveAttribute('lang', 'ko');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(
      result.violations.map((entry) => ({ id: entry.id, targets: entry.nodes.map((node) => node.target) }))
    ).toEqual([]);
  });
});
