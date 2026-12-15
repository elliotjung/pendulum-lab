# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: redesign\core-diagnostics.spec.ts >> S18 common core diagnostics >> loads the diagnostic chunk only on demand and ignores a late load after route disposal
- Location: e2e\redesign\core-diagnostics.spec.ts:71:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: expect(locator).toBeVisible() failed

Locator: locator('.lab-library')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('.lab-library')

```

```yaml
- link "본문으로 건너뛰기":
  - /url: "#product-main"
- banner:
  - link "Pendulum Lab":
    - /url: "#/learn"
  - text: 새 공간 미리보기
  - navigation "주요 공간":
    - link "배우기":
      - /url: "#/learn"
    - link "실험실":
      - /url: "#/lab"
  - text: 화면 테마
  - combobox "화면 테마":
    - option "밝게" [selected]
    - option "어둡게"
    - option "기기 설정"
  - link "기존 앱 열기":
    - /url: ./app.html
- main:
  - heading "화면을 불러오지 못했습니다" [level=1]
  - alert: 연결이 끊겼거나 앱이 업데이트되었을 수 있습니다. 연결을 확인한 뒤 다시 시도해 주세요. 다른 공간으로 이동할 수도 있습니다.
  - button "다시 시도"
  - link "배우기로 이동":
    - /url: ./next.html#/learn
  - link "실험실로 이동":
    - /url: ./next.html#/lab
  - link "기존 앱 열기":
    - /url: ./app.html
- contentinfo:
  - paragraph: Pendulum Lab · 움직임을 이해하고, 질문을 실험으로.
  - link "컴포넌트 갤러리":
    - /url: ./next.html?gallery=components
  - button "명령 검색 (Ctrl/⌘ K)"
  - text: 표시 언어
  - combobox "표시 언어":
    - option "한국어" [selected]
    - option "English"
  - group: 브라우저 스크립트 API
```

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  -  1
+ Received  + 10

- Array []
+ Array [
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+   "Failed to load resource: net::ERR_NETWORK_IO_SUSPENDED",
+ ]
```

# Test source

```ts
  1   | import AxeBuilder from '@axe-core/playwright';
  2   | import { expect, test, type Page } from '@playwright/test';
  3   | import { readFile } from 'node:fs/promises';
  4   | import { CORE_DIAGNOSTIC_KINDS } from '../../src/product/adapters/analysis/core/contracts';
  5   | 
  6   | const families = {
  7   |   planar: ['double', 'compound-double'],
  8   |   chain: ['triple', 'chain'],
  9   |   constraint: ['spring', 'rope', 'double-string'],
  10  |   spatial: ['spherical', 'spherical-chain', 'spherical-embedded', 'spherical-embedded-chain'],
  11  |   driven: ['driven', 'coupled', 'inverted', 'cartpole', 'parametric'],
  12  |   nonlinear: ['duffing', 'van-der-pol', 'kapitza', 'mathieu', 'friction', 'pyragas'],
  13  |   network: ['magnetic', 'pendulum-network', 'huygens-phase-pair', 'kuramoto', 'chimera-exploration'],
  14  |   field: ['langevin', 'fput', 'lattice-fk-limit', 'sine-gordon', 'frenkel-kontorova'],
  15  |   discrete: ['standard-map', 'quantum-kicked-rotor', 'unitary-floquet']
  16  | } as const;
  17  | 
  18  | async function open(page: Page, slug = 'double') {
  19  |   await page.goto(`/next.html#/lab/${slug}`);
  20  |   await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'ready');
  21  | }
  22  | async function dock(page: Page) {
  23  |   await page.getByRole('tab', { name: '분석', exact: true }).click();
  24  |   await page.locator('#core-diagnostics > summary').click();
  25  |   await expect(page.locator('#core-diagnostic-compatibility li')).toHaveCount(11);
  26  | }
  27  | async function download(page: Page) {
  28  |   const pending = page.waitForEvent('download');
  29  |   await page.getByRole('button', { name: '진단 artifact JSON 다운로드', exact: true }).click();
  30  |   const file = await pending;
  31  |   expect(await file.failure()).toBeNull();
  32  |   return readFile((await file.path())!, 'utf8');
  33  | }
  34  | async function calculate(page: Page, kind: string) {
  35  |   await page.locator('#core-diagnostic-kind').selectOption(kind);
  36  |   await page.getByRole('button', { name: '핵심 진단 계산', exact: true }).click();
  37  |   await expect(page.locator('#core-diagnostics')).toHaveAttribute('data-core-diagnostic-status', 'completed');
  38  |   await expect(page.locator('#core-diagnostic-progress')).toHaveAttribute('value', '100');
  39  |   return JSON.parse((await page.locator('.core-diagnostic-json').textContent())!);
  40  | }
  41  | async function audit(page: Page) {
  42  |   const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  43  |   expect(report.violations.map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) }))).toEqual(
  44  |     []
  45  |   );
  46  | }
  47  | async function reflow(page: Page) {
  48  |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  49  | }
  50  | async function runShortPlanar(page: Page) {
  51  |   await page.getByRole('tab', { name: '조건', exact: true }).click();
  52  |   await page.getByLabel('관찰 시간 · duration (s)', { exact: true }).fill('0.128');
  53  |   await page.getByText('상세 조건 펼치기', { exact: true }).click();
  54  |   await page.getByLabel('시간 간격 · step (s)', { exact: true }).fill('0.001');
  55  |   await page.getByRole('button', { name: '실행', exact: true }).click();
  56  |   await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'completed');
  57  | }
  58  | 
  59  | test.describe('S18 common core diagnostics', () => {
  60  |   const errors = new WeakMap<Page, string[]>();
  61  |   test.beforeEach(async ({ page }) => {
  62  |     const list: string[] = [];
  63  |     errors.set(page, list);
  64  |     page.on('pageerror', (error) => list.push(error.message));
  65  |     page.on('console', (message) => {
  66  |       if (message.type() === 'error') list.push(message.text());
  67  |     });
  68  |   });
> 69  |   test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
      |                                                               ^ Error: expect(received).toEqual(expected) // deep equality
  70  | 
  71  |   test('loads the diagnostic chunk only on demand and ignores a late load after route disposal', async ({ page }) => {
  72  |     const requested: string[] = [];
  73  |     page.on('request', (request) => requested.push(request.url()));
  74  |     await open(page, 'triple');
  75  |     expect(requested.some((url) => /diagnostics-panel|core\.worker/.test(url))).toBe(false);
  76  |     let release!: () => void;
  77  |     const delayed = new Promise<void>((resolve) => {
  78  |       release = resolve;
  79  |     });
  80  |     await page.route(
  81  |       (url) => url.pathname.includes('diagnostics-panel'),
  82  |       async (route) => {
  83  |         await delayed;
  84  |         await route.continue();
  85  |       }
  86  |     );
  87  |     await page.getByRole('tab', { name: '분석', exact: true }).click();
  88  |     await page.locator('#core-diagnostics > summary').click();
  89  |     await expect(page.locator('#core-diagnostics')).toContainText('도구를 불러옵니다');
  90  |     await page.getByRole('link', { name: '시스템 라이브러리', exact: true }).click();
  91  |     release();
  92  |     await expect(page.locator('.lab-library')).toBeVisible();
  93  |     await expect(page.locator('#core-diagnostics')).toHaveCount(0);
  94  |     await expect.poll(() => requested.some((url) => url.includes('diagnostics-panel'))).toBe(true);
  95  |   });
  96  | 
  97  |   for (const [family, slugs] of Object.entries(families)) {
  98  |     test(`${family}: every route exposes all eleven diagnostics and an explicit compatibility reason`, async ({
  99  |       page
  100 |     }) => {
  101 |       for (const slug of slugs) {
  102 |         await open(page, slug);
  103 |         await dock(page);
  104 |         await expect(page.locator('#core-diagnostic-kind option')).toHaveCount(11);
  105 |         for (const kind of CORE_DIAGNOSTIC_KINDS) {
  106 |           const entry = page.locator(`#core-diagnostic-compatibility li[data-diagnostic-kind="${kind}"]`);
  107 |           await expect(entry).toHaveCount(1);
  108 |           expect((await entry.textContent())!.split(': ').slice(1).join(': ').trim().length).toBeGreaterThan(0);
  109 |         }
  110 |         if (['unitary-floquet', 'lattice-fk-limit', 'frenkel-kontorova'].includes(slug)) {
  111 |           await expect(page.locator('#core-diagnostic-rejection')).toBeVisible();
  112 |           await expect(page.getByRole('button', { name: '핵심 진단 계산', exact: true })).toBeDisabled();
  113 |         }
  114 |       }
  115 |     });
  116 |   }
  117 | 
  118 |   for (const slug of [
  119 |     'double',
  120 |     'triple',
  121 |     'spring',
  122 |     'spherical',
  123 |     'driven',
  124 |     'duffing',
  125 |     'pendulum-network',
  126 |     'fput',
  127 |     'standard-map'
  128 |   ]) {
  129 |     test(`${slug}: a real recorded trajectory produces a worker artifact with declared axes and units`, async ({
  130 |       page
  131 |     }) => {
  132 |       await open(page, slug);
  133 |       await page.getByRole('button', { name: '한 단계', exact: true }).click();
  134 |       await expect(page.locator('.lab-workspace')).toHaveAttribute('data-lab-status', 'paused');
  135 |       await expect(page.locator('.lab-workspace')).not.toHaveAttribute('data-busy', 'true');
  136 |       await dock(page);
  137 |       const started = page.waitForEvent('worker');
  138 |       const artifact = await calculate(page, 'state-time');
  139 |       expect((await started).url()).toMatch(/core\.worker/);
  140 |       expect(artifact.schema).toBe('pendulum-core-diagnostic/v1');
  141 |       expect(artifact.request.experiment.systemId).toBe(`system:${slug}`);
  142 |       expect(artifact.result.rows.length).toBeGreaterThanOrEqual(2);
  143 |       expect(artifact.request.series.axisUnit).toBe(
  144 |         slug === 'standard-map' ? 'iteration' : ['duffing', 'fput'].includes(slug) ? 'normalized-time' : 's'
  145 |       );
  146 |       expect(artifact.result.units).toEqual([artifact.request.series.axisUnit, artifact.request.series.units[0]]);
  147 |       expect(artifact.result.rows.every((row: number[]) => row.every(Number.isFinite))).toBe(true);
  148 |       await expect(page.locator('#core-diagnostic-output svg')).toHaveAttribute('role', 'img');
  149 |       expect(JSON.parse(await download(page))).toEqual(artifact);
  150 |     });
  151 |   }
  152 | 
  153 |   test('all eleven diagnostics execute through the common worker and artifact reload preserves the current experiment', async ({
  154 |     page
  155 |   }) => {
  156 |     await open(page);
  157 |     await runShortPlanar(page);
  158 |     await dock(page);
  159 |     for (const kind of CORE_DIAGNOSTIC_KINDS) {
  160 |       const artifact = await calculate(page, kind);
  161 |       expect(artifact.result.kind).toBe(kind);
  162 |       expect(artifact.result.columns.length).toBe(artifact.result.units.length);
  163 |       expect(artifact.result.rows.every((row: number[]) => row.every(Number.isFinite))).toBe(true);
  164 |       expect(artifact.algorithmVersion).toBe('core-diagnostics-v1');
  165 |       expect(artifact.request.series.times).toHaveLength(129);
  166 |     }
  167 |     const exported = await download(page);
  168 |     const sourceTime = await page.locator('#lab-time').getAttribute('data-time');
  169 |     await page.reload();
```