# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: redesign\legacy-tabs.spec.ts >> S28 legacy tab canonical preserves its source and opens 정준 좌표 진단
- Location: e2e\redesign\legacy-tabs.spec.ts:104:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('#legacy-migration > summary')

```

# Page snapshot

```yaml
- main [ref=e3]:
  - heading "Pendulum Lab" [level=1] [ref=e4]
  - status [ref=e5]: 화면을 여는 중입니다. 오래 걸리면 브라우저에서 새로고침해 현재 주소로 다시 시도해 주세요.
  - paragraph [ref=e6]:
    - link "기존 앱 열기" [ref=e7] [cursor=pointer]:
      - /url: ./app.html
```

# Test source

```ts
  12  |   value?: string;
  13  |   plainSection?: boolean;
  14  |   action?: 'compare' | 'expansion' | 'validation';
  15  | }
  16  | // Independent semantic expectations for every preserved native tab identifier.
  17  | const destinations: readonly Destination[] = [
  18  |   { tab: 'lab', label: '작업 공간' },
  19  |   { tab: 'compare', label: '기준·근접 궤적 비교', action: 'compare' },
  20  |   {
  21  |     tab: 'lyap',
  22  |     label: 'Lyapunov 분석',
  23  |     panel: 'core-diagnostics',
  24  |     selector: 'core-diagnostic-kind',
  25  |     value: 'lyapunov'
  26  |   },
  27  |   { tab: 'sweep', label: '매개변수 sweep', panel: 'batch-experiments', selector: 'batch-kind', value: 'grid' },
  28  |   {
  29  |     tab: 'bifurc',
  30  |     label: '분기·연속추적',
  31  |     panel: 'stability-workflow',
  32  |     selector: 'stability-kind',
  33  |     value: 'continuation'
  34  |   },
  35  |   { tab: 'phase3d', label: '3D 위상공간', panel: 'native-phase-space' },
  36  |   { tab: 'density', label: '위상 방문 누적', panel: 'native-phase-density' },
  37  |   { tab: 'expansion', label: '확장 모델 전체 suite', action: 'expansion' },
  38  |   { tab: 'matrix', label: '실험 조건·결과 행렬', panel: 'batch-experiments', selector: 'batch-kind', value: 'grid' },
  39  |   { tab: 'validate', label: '수치 검증', action: 'validation' },
  40  |   { tab: 'golden', label: '기준 수치 검증', action: 'validation' },
  41  |   {
  42  |     tab: 'zeroone',
  43  |     label: '0–1 chaos test',
  44  |     panel: 'core-diagnostics',
  45  |     selector: 'core-diagnostic-kind',
  46  |     value: 'zero-one'
  47  |   },
  48  |   {
  49  |     tab: 'clv',
  50  |     label: '공변 Lyapunov 벡터',
  51  |     panel: 'advanced-diagnostics',
  52  |     selector: 'advanced-diagnostic-kind',
  53  |     value: 'clv'
  54  |   },
  55  |   {
  56  |     tab: 'basin',
  57  |     label: '인력권 분석',
  58  |     panel: 'advanced-diagnostics',
  59  |     selector: 'advanced-diagnostic-kind',
  60  |     value: 'basin'
  61  |   },
  62  |   {
  63  |     tab: 'rqa',
  64  |     label: '재귀 정량화',
  65  |     panel: 'advanced-diagnostics',
  66  |     selector: 'advanced-diagnostic-kind',
  67  |     value: 'rqa'
  68  |   },
  69  |   {
  70  |     tab: 'ftle',
  71  |     label: '유한시간 Lyapunov',
  72  |     panel: 'advanced-diagnostics',
  73  |     selector: 'advanced-diagnostic-kind',
  74  |     value: 'ftle'
  75  |   },
  76  |   { tab: 'architecture', label: '실행 backend와 구조', panel: 'runtime-acceleration', plainSection: true },
  77  |   { tab: 'research', label: '연구 프로젝트', panel: 'research-project-workflow' },
  78  |   { tab: 'lab3d', label: '3D 구속 진자', route: '#/lab/spherical-chain' },
  79  |   { tab: 'canonical', label: '정준 좌표 진단', panel: 'structure-diagnostics', plainSection: true },
  80  |   { tab: 'aplus', label: '추가 수치 검증', action: 'validation' },
  81  |   { tab: 'docs', label: '배우기 문서', route: '#/learn' },
  82  |   { tab: 'theory', label: '식과 이론', route: '#/learn' }
  83  | ];
  84  | const bounds = JSON.parse(readFileSync('tests/characterization/numerical-golden.fixture.json', 'utf8')).tolerance
  85  |   .numeric as { absolute: number; relative: number };
  86  | function compareNative(actual: unknown, expected: unknown) {
  87  |   if (typeof expected === 'number') {
  88  |     expect(typeof actual).toBe('number');
  89  |     expect(Math.abs(Number(actual) - expected)).toBeLessThanOrEqual(
  90  |       bounds.absolute + bounds.relative * Math.max(Math.abs(Number(actual)), Math.abs(expected))
  91  |     );
  92  |   } else if (Array.isArray(expected)) {
  93  |     expect(Array.isArray(actual)).toBe(true);
  94  |     expect((actual as unknown[]).length).toBe(expected.length);
  95  |     expected.forEach((entry, i) => compareNative((actual as unknown[])[i], entry));
  96  |   } else if (expected && typeof expected === 'object') {
  97  |     expect(actual && typeof actual === 'object').toBeTruthy();
  98  |     expect(Object.keys(actual as object).sort()).toEqual(Object.keys(expected).sort());
  99  |     for (const key of Object.keys(expected))
  100 |       compareNative((actual as Record<string, unknown>)[key], (expected as Record<string, unknown>)[key]);
  101 |   } else expect(actual).toEqual(expected);
  102 | }
  103 | for (const destination of destinations) {
  104 |   test(`S28 legacy tab ${destination.tab} preserves its source and opens ${destination.label}`, async ({
  105 |     page
  106 |   }, info) => {
  107 |     const errors: string[] = [];
  108 |     page.on('pageerror', (error) => errors.push(error.message));
  109 |     const source = `?tab=${destination.tab}&th1=0.125&workflowStep=measure&ensembleCount=2`;
  110 |     await page.goto('/next.html#/lab');
  111 |     await page.evaluate((text) => localStorage.setItem('s28-original-tab-source', text), source);
> 112 |     await page.locator('#legacy-migration > summary').click();
      |                                                       ^ Error: locator.click: Test timeout of 30000ms exceeded.
  113 |     await page.getByLabel('기존 JSON 또는 공유 링크', { exact: true }).fill(source);
  114 |     await page.locator('#legacy-query-base').check();
  115 |     await page.getByLabel('새 관찰 시간 (s)', { exact: true }).fill('0.02');
  116 |     await page.getByRole('button', { name: '가져오기 미리보기', exact: true }).click();
  117 |     await page.getByRole('button', { name: '호환 작업공간에서 전달 설정 확인', exact: true }).click();
  118 |     await expect(page.locator('#legacy-link-context')).toBeVisible();
  119 |     const pending = page.waitForEvent('download');
  120 |     await page.getByRole('button', { name: '원본과 전체 호환 설정 다운로드', exact: true }).click();
  121 |     const file = await pending;
  122 |     expect(await file.failure()).toBeNull();
  123 |     const bytes = await readFile((await file.path())!);
  124 |     const envelope = JSON.parse(bytes.toString('utf8'));
  125 |     expect(envelope.sourceText).toBe(source);
  126 |     expect(envelope.sourceKind).toBe('legacy-url');
  127 |     expect(envelope.decoded.tab).toBe(destination.tab);
  128 |     await info.attach(`tab-${destination.tab}-original-envelope`, { body: bytes, contentType: 'application/json' });
  129 |     await page.reload();
  130 |     const navigation = page.locator('#legacy-navigation');
  131 |     await expect(navigation).toBeVisible();
  132 |     await navigation.getByRole('button', { name: `이동 목적 열기 · ${destination.label}`, exact: true }).click();
  133 |     if (destination.route) {
  134 |       await expect(page).toHaveURL((url) => url.hash === destination.route);
  135 |       await expect(page.locator('#product-main')).toHaveAttribute('data-product-state', 'ready');
  136 |     } else if (destination.action === 'compare') {
  137 |       await expect(page.locator('#legacy-link-context .legacy-run-list')).toHaveAttribute('data-queue-status', 'ready');
  138 |     } else if (destination.action === 'expansion') {
  139 |       await expect(page.locator('#legacy-link-context .legacy-expansion-native')).toHaveAttribute(
  140 |         'data-suite-status',
  141 |         'ready'
  142 |       );
  143 |       await expect(page.locator('#legacy-link-context [role=status]').first()).toContainText('기본값');
  144 |     } else if (destination.action === 'validation') {
  145 |       const compute = navigation.getByRole('button', { name: '수치 검증 실행', exact: true });
  146 |       await expect(compute).toBeVisible();
  147 |       expect(await navigation.locator('pre').textContent()).toBe('');
  148 |       await compute.click();
  149 |       await expect(navigation.locator('pre')).toContainText('"problems"');
  150 |       const download = page.waitForEvent('download');
  151 |       await navigation.getByRole('button', { name: '수치 검증 보고서 JSON 다운로드', exact: true }).click();
  152 |       const result = await download;
  153 |       const reportBytes = await readFile((await result.path())!);
  154 |       const report = JSON.parse(reportBytes.toString('utf8'));
  155 |       compareNative(report, runAllValidationChecks());
  156 |       expect(report.ok).toBe(true);
  157 |       await info.attach('actual-native-validation-report', { body: reportBytes, contentType: 'application/json' });
  158 |     } else if (destination.panel) {
  159 |       const panel = page.locator(`#${destination.panel}`);
  160 |       if (destination.plainSection) {
  161 |         await expect(panel).toBeVisible();
  162 |         await expect(panel.getByRole('heading').first()).toBeFocused();
  163 |       } else await expect(panel).toHaveAttribute('open', '');
  164 |       if (destination.selector) await expect(page.locator(`#${destination.selector}`)).toHaveValue(destination.value!);
  165 |     } else
  166 |       await expect(page.getByRole('tab', { name: '작업 공간', exact: true })).toHaveAttribute('aria-selected', 'true');
  167 |     expect(await page.evaluate(() => localStorage.getItem('s28-original-tab-source'))).toBe(source);
  168 |     expect(errors).toEqual([]);
  169 |   });
  170 | }
  171 | 
```