# S29 기본 앱 전환

- 기준 HEAD 및 fetch로 확인한 원격 HEAD는 `8b0b0a8ef0898c8b936241482def099a653b186d`다.
- 실행 범위는 Learn/Lab 기본 진입점, 과거 주소 복구, PWA 및 단일 파일 배포, 기존 앱 격리와 복구 빌드다. S30 안정화 및 별도 배포 승인이 필요한 작업은 범위 밖이다.
- 물리·카오스·연구 엔진, 런타임과 워커 계약, 공개 API, 원본 사용자 데이터와 S28의 과거 증거를 보존한다.

## 체크포인트

| 체크포인트 | 변경 경로 | 검증 및 상태 |
|---|---|---|
| S29-start | `status.json`, 이 기록 | plan, preflight 29, S28 live certification 134/134 통과. 사용자 요청으로 승인 28 기록. `8b2e6909dafb9d921fa46faf58007bdf454f3561`의 정상 push와 동일한 원격 HEAD 확인 |
| S29-cutover | `app.html`, `next.html`, `legacy.html`, `src/product/`, Vite/PWA/standalone, 검증 도구 및 테스트 | 최종 대상 검사 통과. 호스팅·단일 파일과 별도 복구 빌드를 검증했고 기존 제품 HTML의 원본 Git blob을 보존했다. |
| S29-verify | 검증 및 [복구 기록](S29-rollback.md) | 호스팅·단일 파일 예산 12/12 통과. 전체 브라우저 회귀 검증이 남아 `nextStage`는 29다. 의존성 감사 결과는 아래에 기록했다. |

S28의 교육 86/86 source-checked 및 0/86 사람 검토 상태를 제품과 보고서에 표시한다. 이전 보안 감사와 lazy worker 예산 초과는 S29 실행 결과와 구분한다. 두 Desktop 전달본의 SHA-256은 저장소 원본과 일치한다.

## 첫 실행에서 확인한 제한

- 새 단일 파일은 `file://`에서 학습→실험실 이동, 계산 워커 실행, 새로고침과 실험 내보내기를 통과했다. 복구 단일 파일의 기존 실행 및 워커 fallback smoke도 통과했다.
- 기존 `npm run budget` 검사 결과는 실패다. 새 단일 파일은 raw 5,893,912, gzip 3,072,899, Brotli 2,782,979바이트다. [ADR 0003](../../adr/0003-standalone-budget-headroom.md)의 상한은 각각 1,484,800, 445,440, 368,640바이트다. 호스팅의 최대 lazy 청크도 3개 지표에서 상한을 초과했다. 예산은 유지했다.
- 같은 lockfile에 대한 `npm audit` 두 응답은 각각 31건(critical 1, high 12, moderate 18)과 32건(critical 1, high 15, moderate 16)을 보고했다. 결과 파일을 각각 유지한다. 위험 조치 및 수락은 미결이다.
- 모델 선택 UI의 실제 상태는 확인할 수 없었다.

## 로컬 증거 경로

- `tmp/S29-verification/standalone-exact-bytes.json`에 두 파일 빌드의 정확한 크기와 SHA-256을 기록했다. 두 smoke의 실제 종료 코드는 `standalone-file-exit.json`에 있다.
- `tmp/S29-standalone-budget-TOHdKs/reports/bundle-budget.json`과 `standalone-byte-attribution.json`은 측정한 호스팅 및 단일 파일 산출물과 결속된 예산 증거다.
- `tmp/S29-verification/npm-audit.json`과 `npm-audit-bounded.json`은 npm에서 실제 반환한 서로 다른 감사 결과다.
- `npm audit signatures`는 레지스트리 서명 361개와 출처 증명 138개를 검증하고 종료 코드 0을 반환했다. 기록은 `tmp/S29-verification/npm-audit-signatures.log`에 있다.
- Chromium과 Pixel 5 에뮬레이션에서 기본 주소, 이전 주소 복구와 공유 주소를 각각 3/3 통과했다. 전체 브라우저 실행의 진단은 `tmp/S29-cutover-browser-final/`에 있다. 일반 Playwright 실행은 네트워크 차단을 명확하게 시험하도록 서비스 워커 차단을 사용하고, 실제 오프라인 설치와 업데이트는 별도 PWA 실행에서 검증한다. [Playwright 네트워크 검증](https://playwright.dev/docs/network#missing-network-events-and-service-workers)
- 프로덕션 PWA에서 새 앱의 첫 설치와 캐시, 재방문, 오프라인 과정과 실험실을 확인했다. 같은 빌드의 새 앱·기존 앱 업데이트 사례는 시간 제한을 유지한 별도 재실행에서 2/2 통과했다. 호스팅 복구 빌드에서도 기존 앱의 첫 실행, 복구 manifest, 오프라인 `/app.html` 및 `/next.html`을 확인했다. PWA 관련 단위 테스트 40/40이 통과했다. 원문은 `tmp/S29-pwa-preview-r3.json`, `tmp/S29-pwa-preview-r4.json`, `tmp/S29-pwa-rollback-r3-browser.log`에 있다.
- `npm run typecheck`와 `npm run lint`가 통과했다. 최신 소스로 인벤토리 입력 883개를 재현한 별도 검사에서 원본 S01 JSON·Markdown이 정확히 일치했다. `legacy.html`의 Git blob은 S28 `app.html`의 `965d6af9428cd6f00e5abce963a8641c23943a6e`와 일치한다.
- 현재 추적되는 2,815개 파일 중 텍스트 2,411개와 새 미추적 경로 7개를 알려진 자격 증명 패턴으로 검사했다. 발견은 0건이었다. 추적 범위 원문 보고서는 `tmp/S29-verification/known-pattern-tracked-secret-scan.json`에 있다.

첫 전체 Vitest 실행은 예산 실패 후 중단했다. 초기 복구 helper fixture 누락을 수정한 뒤 2개 파일을 다시 실행해 54/58건이 통과했고, 실패 4건은 시간 제한을 초과했다. 첫 Firefox 및 WebKit 계열 전환 검사에서도 브라우저 시작 또는 페이지·요소 대기 실패가 9건 발생했다. 재개 검증과 PWA 업데이트 재실행의 결과는 아래에 기록했다.

## 재개 검증

- `origin/codex/redesign`을 다시 fetch했고 로컬·원격·`FETCH_HEAD`가 모두 `8b2e6909dafb9d921fa46faf58007bdf454f3561`임을 확인했다. 계획 검사는 통과했다. 별도의 clean worktree 사전 검사는 이전 실행에서 보존한 S29 체크포인트를 감지해 중단했다. 그 체크포인트를 그대로 이어서 작업했다.
- 호스팅 워커의 출력은 초기화 순서를 보존하는 ES 모듈 청크로 분할했다. 동일한 예산 검사에서 가장 큰 지연 로드 JavaScript가 raw 948,332, gzip 301,257, Brotli 236,167바이트에서 각각 388,628, 121,627, 98,647바이트로 줄었다. 호스팅 9개 지표가 기존 상한을 통과했다. `tmp/S29-hosted-worker-final/reports/bundle-budget.json`을 보존한다.
- 실제 호스팅 빌드에서 Chromium, Firefox, WebKit, Pixel 5 에뮬레이션, iPhone 13 에뮬레이션의 기본 주소·기존 주소·공유 주소 전환 검사 15/15가 통과했다. 기존 시간 제한과 재시도 설정을 사용했다. `tmp/S29-hosted-cutover-all5/results.json`에 빌드 및 검사 입력 해시를 연결했다.
- 원본 서버를 차단한 Chromium에서 6.1·8.7 단원 계산, 이중진자 실행과 에너지 진단, 연구 ZIP 캡처·내보내기·가져오기·채택이 분할 워커에서 동작했다. 앱 응답 317건을 모두 서비스 워커가 제공했다. `tmp/S29-hosted-worker-pwa-verify-evidence-r2.json` 및 `tmp/S29-hosted-worker-pwa-verify-evidence-r3.json`.
- 단일 HTML에서 워커를 제외한 실험도 약 911KB gzip이었다. 무손실 공유 모듈, 재압축, 큰 사전 Brotli 및 LZMA 실험도 기존 상한을 충족하지 못했다. 용량 결정을 위임받아 전체 오프라인 기능과 단일 파일을 유지하는 범위에서 중복을 줄이고, 실측한 Learn/Lab 산출물에 별도 상한을 적용하기로 했다. 기존 복구 파일에는 원래 상한을 적용한다.
- 최종 단일 HTML은 워커 25개가 공유하는 바이트 배열 구간을 재사용한다. 빌드가 각 워커의 원래 바이트와 복원한 바이트를 비교한다. 최적화 후 raw 4,147,328, gzip 1,756,979, Brotli 1,493,722바이트다. [ADR 0003](../../adr/0003-standalone-budget-headroom.md)의 새 Learn/Lab 상한은 각각 4,200,000, 1,780,000, 1,510,000바이트다.
- 최종 예산 검사는 12/12를 통과했다. 첫 S29 산출물의 `tmp/S29-standalone-budget-TOHdKs/reports/standalone-byte-attribution.json`과 최적화 후 `tmp/S29-budget-final-r2/reports/standalone-byte-attribution.json`에 각 HTML의 전체 바이트 귀속 및 SHA-256이 있다. 최종 검사 원문은 `tmp/S29-budget-final-r2/budget.log`에 있다.
- Chromium, Firefox, WebKit에서 격리된 폴더의 단일 파일을 열고 6.1 단원 워커 계산, Lab 상태 전달, 다시 열기와 JSON 내보내기를 확인했다. 기존 복구 단일 파일은 원래 용량 상한과 워커 fallback 검사를 통과했다. 동일 호스팅 설정의 복구 빌드에서도 오프라인 기존 앱 실행과 오프라인 6.1 단원 워커 계산을 확인했다. `tmp/S29-verification/standalone-optimized-bytes.json`, `tmp/S29-verification/standalone-optimized-cross-engine.json`, `tmp/S29-hosted-split-rollback-pwa-evidence-r2.json`.
- 로컬 Chromium에서 경로마다 독립 컨텍스트 3개로 첫 방문과 새로고침을 측정했다. 준비 표시까지 걸린 시간의 중앙값은 배우기 821/433ms, 이중진자 Lab 1,259/977ms, 기존 앱 981/432ms였다. 각 화면의 준비 표시는 서로 다른 동작을 측정한다. 18개 표본의 전송량과 JS 힙을 `tmp/S29-resume-verification/startup-memory.json`에 기록했다.
- 기존 npm 감사의 치명적 항목은 개발 도구의 간접 의존성 `cross-spawn@7.0.6`이었다. 두 감사에서 높음 이상으로 분류된 항목은 개발 의존성이며, 설치된 프로덕션 패키지 목록에는 하위 의존성이 없었다. 개발·CI 위험의 조치와 수락은 S30에서 다룬다. [GitHub 보안 권고](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
- 전체 브라우저 실행 첫 실패는 기존 `experimentGoal` 선택기의 접근성 이름 누락이었다. 이전·현재 호스팅 산출물 모두에서 동일하게 재현했다. 한국어·영어 이름을 추가한 후 기존 axe 검사 4/4가 통과했고 언어 전환에서 선택값을 유지했다. 복구 단일 파일은 로컬 실행에 쓰이지 않는 소셜 미리보기 메타데이터를 제거해 1,472,207 raw, 445,293 gzip, 346,979 Brotli바이트로 원래 세 상한을 지킨다. 기존 HTML 원본과 이전 산출물을 보존했다. `tmp/S29-verification/legacy-a11y-four-case-report.json`, `tmp/S29-resume-verification/standalone-final-bytes.json`.
- 첫 전체 Vitest 실행은 7,309건 중 7,293 통과, 4 실패, 12 실행 대기였다. 현재 Vite CSP와 동결된 S22 입력을 각각 검사하도록 수정했다. S01/S24 인벤토리 재현과 S28 증거 재검증에는 측정된 33–62초 실행을 수용하는 120초 한도를 적용한다. 수치·브라우저 단언 및 제한은 유지했다. `tmp/S29-resume-verification/vitest-full.json`.
- 실제 화면을 대조해 Lab·Learn 스냅샷 18개를 갱신했다. 새 셸의 기존 앱 바로가기 제거와 S28에서 도입된 가져오기 패널·단위 컨트롤을 반영했다. 단원의 초기각은 `1.2 rad`와 `0.6 rad`로 일치했고 수치 기준을 보존했다. 갱신을 끈 재검증에서 Chromium·Pixel 5의 시각·접근성 검사 16/16이 통과했다. `tmp/S29-hosted-visual-candidate/review.md`, `tmp/S29-hosted-visual-final/results.json`.
- 학생 모드의 선로딩을 확인한 결과 S28 프로덕션은 시작 DOM 1,808개, 분할 전후 S29는 1,809개였다. 본문 DOM, 폼 컨트롤 295개, 지연 컨트롤러 0개는 같았다. 복구 페이지에는 HTML 모듈 선로딩 힌트를 붙이지 않도록 변경했고 실제 1,800개 예산과 정상 모듈 로딩을 유지했다. 힙 검사는 호스트 중단으로 첫 시도에서 페이지 생성에 실패했으며 같은 30초 한도로 단독 재실행해 통과했다. `tmp/S29-verification/legacy-startup-dom-hosted-diagnostic.json`, `tmp/S29-hosted-checkpoint/results.json`.
- 동일한 보호 정책으로 S28 감사 결과를 다시 검사해 S29의 새 복구 CLI 4개를 예상된 변경으로 확인했다. 다른 선언되지 않은 변경은 계속 거부한다. 감사 JSON 직렬화 검사에서 서로 다른 진단 문자열을 중복으로 취급하던 오류를 수정하고 실제 중복 거부 검사를 유지했다. 해당 단위 검사 12/12가 통과했다. `tmp/S29-resume-verification/vitest-parity-r3.json`.
- 현재 CI와 동일한 `npm run audit:deps`는 32개 항목(치명적 1, 높음 15, 보통 16)으로 종료 코드 1을 반환했다. `tmp/S29-resume-verification/audit-deps-required.json`에 원본을 보존했다. 검증 워크플로가 이 단계에서 시작하므로 호스팅 CI로 전체 브라우저 검증을 대체할 수 없다.
- 게시 후보의 동일한 호스팅 산출물 407개로 브라우저 5개 프로필의 전환 검사 15/15와 Chromium 지연 로딩·성능 검사 4/4를 통과했다. 같은 빌드의 PWA 수명주기 3/3도 재시도 없이 한 번에 통과했다. `tmp/S29-final-checkpoint-cross-engine/results.json`, `tmp/S29-final-checkpoint-performance/results.json`, `tmp/S29-verification/hosted-checkpoint-pwa-suite.json`. 게시 후보 예산 원문은 `tmp/S29-hosted-checkpoint/reports/bundle-budget.json`에 있다.
- 직전 전체 Vitest에서 7,308/7,309건이 통과했다. 한 건은 같은 S28 증거를 두 번 읽는 감사 검사에서 30초를 초과했다. 아카이브 비교에만 같은 120초 한도를 사용한 뒤 해당 감사 파일을 다시 실행해 기존 단언 12/12를 통과했다. `tmp/S29-resume-verification/vitest-checkpoint.json`, `tmp/S29-resume-verification/vitest-parity-checkpoint.json`.

## 게시된 구현과 완료 게이트

- 구현 커밋 `c769ea5f16370a60d54a3f945c1d95460126315b`를 `origin/codex/redesign`에 정상 게시했다. `git ls-remote`에서 같은 해시를 확인했고 깨끗한 브랜치에서 S29 preflight가 통과했다. `tmp/S29-resume-verification/implementation-push-receipt.json`.
- 위 구현 커밋에서 전체 Vitest 7,309/7,309가 통과했다. 추적 파일 2,822개 중 텍스트 2,418개를 알려진 자격 증명 패턴으로 검사했고 발견은 0건이었다. `tmp/S29-resume-verification/vitest-published.json`, `tmp/S29-resume-verification/known-pattern-published.json`.
- 같은 호스팅 빌드의 전체 Playwright는 4,195건 가운데 27건 통과 후 V4 공유 주소 검사에서 30초를 초과해 중단됐다. 4,167건은 실행되지 않았다. 동일한 빌드와 제한 시간의 단독 재실행은 15.8초에 통과했다. `tmp/S29-browser-release-published/results.json`, `tmp/S29-published-share-replay/results.json`.
- 게시된 빌드로 Chromium 기능 회귀의 다음 30건을 실행해 모두 통과했다. 키보드 탐색, 모바일 배치, 3D 진자, 워커, 오디오, 분기·카오스 진단과 Research+를 포함한다. 검사 ID와 게시 빌드 407개 파일의 SHA-256을 확인했다. `tmp/S29-r3-functional-chromium-02/receipt.json`.
- 같은 빌드에서 Firefox, WebKit, iPhone 13 에뮬레이션이 각각 10/10을 통과했다. 기본·기존·공유 주소, Lab 320px 키보드 조작과 200% 확대, Learn 키보드 탐색·수식 이름, axe를 확인했다. 실행 앞뒤에 호스팅 파일 407개와 테스트 입력 해시가 일치했다. `tmp/S29-published-cross-functional-2GDhiL/summary.json`.
- 게시된 호스팅 파일 407개의 SHA-256을 측정 전후 대조했다. Chromium 149에서 18개 시작 표본의 첫 방문/재방문 준비 시간 중앙값은 배우기 372.6/149.7ms, 이중진자 Lab 319.9/203.6ms, 기존 앱 427.6/198.9ms였다. 브라우저 힙 중앙값 10,000,000바이트는 기존 한도 13,440,000바이트를 충족했다. `tmp/S29-published-perf-iUBkAo/summary.json`.
- Windows에서 제품 기준 이미지는 Chromium과 Pixel 5 에뮬레이션용 260장이다. Firefox, WebKit, iPhone 13 에뮬레이션에는 각 56건의 시각 비교에 사용할 기준 이미지가 없다. Lab 시각 검사 표본을 기준 이미지 갱신 없이 실행한 결과 세 프로필에서 기준 이미지 누락으로 실패했다. `tmp/S29-r3-visual-profile-proof/results.json`.
- 전체 수집 목록을 프로젝트·파일·검사 제목으로 고정하고, 실행 여건이 다른 개발 서버 전용 접근성 검사, 실제 WebGPU 검사, 기존 기준 이미지가 있는 시각 비교와 없는 시각 비교를 나눴다. `tmp/S29-R-browser-ledger-v2/ledger.json` 및 `classification-delta.json`에 검사 ID와 분류 근거를 보존했다.
- 같은 검사에서 WebKit의 CSP 진단은 Playwright의 스크린샷 준비가 `<style>body {}</style>`을 삽입하는 시점에 발생했다. 보존된 S28 `/next.html`과 게시된 S29 `/next.html`, `/app.html`에서 재현했다. 스크린샷 전 탐색·필터·axe 검사에서는 CSP 오류와 axe 위반이 없었다. `tmp/S29-webkit-screenshot-csp-i4whTq/results.json`.
- 시각 회귀 환경 선택을 위임받아 기존 기준 이미지가 있는 Chromium·Pixel 5에서 픽셀을 비교하고, 다섯 프로필에서 기능·키보드·접근성을 검사하기로 했다. 기존 Chromium과 Pixel 5의 픽셀 허용 기준은 유지한다.
- 시각 비교만 분리한 격리 소스에서 전체 테스트 4,195건과 기준 이미지가 없던 세 프로필의 해당 검사 168건이 그대로 수집됐다. 먼저 재현한 Lab 검사 3건은 모두 통과했다. WebKit 계열에서도 탐색·axe와 브라우저 로그 검사를 실행했다. `tmp/S29-r3-scope-overlay/full-list.txt`, `smoke.log`.
- 기존 기준과 어긋난 S19, S21, S10 두 화면, S11의 동일 검사는 보존된 S28 호스팅 빌드에서 5/5가 통과했다. S28 빌드 파일 348개를 동결된 SHA-256과 대조했다. S29에는 셸의 미리보기 표지와 기존 앱 바로가기 제거에 따른 레이아웃 차이 및 일부 좁은 화면의 1px 차이가 있다. `tmp/S29-r3-visual-s28-control/results.json`.
- 실제 WebGPU 첫 실행은 Pixel 5 에뮬레이션에서 Lyapunov, CLV·FTLE, N-chain oracle 3건을 통과했다. 나머지 5건은 GPU 호출 전 Vite 개발 페이지의 `load`를 기다리다 30초를 초과했다. 이 실행은 WebGPU 원인 판정이 가능한 상태까지 도달한 세 검사만 통과로 기록한다. `tmp/S29-r3-native-gpu/results.json`.
- S29의 R 프로필은 의존성·비밀정보·공급망 감사와 높음·치명적 판정 기록을 요구한다. 실제 CI는 높음 이상의 의존성 항목에서 중단된다. 감사 항목 해결 또는 승인된 보류와 전체 CI 통과는 실행 계획에서 S30의 완료 조건으로 지정한다.
- 전체 Playwright 검증이 남아 단계 완료 status를 게시하지 않았다. 원격 `status.json`의 진행은 `S29-verify`이며 다음 유효 단계는 29다.

## WebKit 워커 회귀 수정

- 보존된 S28과 최초 게시된 S29에서 동일한 WebKit과 입력으로 직접 실행했다. S28의 Poincaré와 2-run 비교가 완료됐고, 최초 S29에서는 분할 진입점이 초기화 함수를 찾지 못해 같은 계산이 실패했다. 로더를 우회해 동일한 요청을 분할 모듈에 전달하면 원래 계산 결과가 나왔다. `tmp/S29-worker-module-diagnostic/run-G1SJ1I/results.json`.
- 워커 진입 모듈을 의존성 그룹에서 제외하고 작은 의존성도 그룹에 포함해 진입 파일로 되돌아가는 import 순환을 9개에서 0개로 줄였다. 워커의 원본 수치 코드·메시지·CSP·초기화 순서와 단일 HTML을 보존했다. 결과는 `tmp/S29-r3-worker-entry-isolation/regression-static-evidence.json`에 있다.
- 동일한 데스크톱 WebKit과 iPhone 13 에뮬레이션의 대상 검사 6개 중 5개가 첫 실행에서 통과했다. 한 건은 계산을 마친 후 axe에서 기존 30초 제한을 초과했다. 같은 빌드와 시간 제한의 단독 재실행은 9.7초에 통과했다. `tmp/S29-r3-scope-overlay/s29-entry-isolation-results.json`, `s29-entry-iphone-replay-results.json`.
- 정식 `npm run build` 및 공개 산출물 감사가 통과했다. 빌드 442개 파일을 고정하고, `assets/`의 바이트가 브라우저에서 검증한 격리 후보와 정확히 일치함을 확인했다. 기존 용량 검사 12/12가 통과했다. `tmp/S29-r4-final-candidate/build.json`, `tmp/S29-r3-worker-entry-isolation/reports/bundle-budget.json`.
- 레거시 실험실의 각도 단위 선택기는 S29 전에 도입된 기능이다. 고정 캡처에서 아래로 밀린 세 번째 각속도와 물리 매개변수 제목을 DOM 검증에 포함했다. Pixel 5의 레거시 메뉴 후보에는 오프라인 초기화 토스트가 겹쳤다. 토스트가 사라진 뒤 기존 PNG를 그대로 사용한 Chromium·Pixel 5 메뉴 검사 2/2가 통과했다. `tmp/S29-r4-final-candidate/rail-results.json`.
- 정식 442파일 빌드에서 5개 프로필의 기본·복구·공유 주소 검사 15/15와 Chromium PWA 설치·오프라인·업데이트 검사 3/3이 통과했다. 같은 빌드에서 서버를 차단하고 교육 단원·이중진자 진단 계산과 연구 ZIP을 검사했다. 오프라인 앱 응답 111개와 오류 0개가 기록됐다. 호스팅 롤백에서는 이전 기본 앱과 오프라인 복구를 재실행했다. `tmp/S29-r4-final-candidate/{cutover-results,pwa-results,pwa-offline-workers,rollback-offline-results}.json`.
- Chromium·Pixel 5 후보를 기록한 검사 112/112가 완료됐다. 셸과 작업 공간의 기존 앱 링크 제거, S29 이전부터 있던 단위 선택기, 좁은 캡처의 렌더링 차이를 대조했다. 원본과 후보 해시를 확인한 126장만 반영했다. Pixel 5 메뉴 이미지는 기존 파일을 유지했다. 갱신을 끈 재검증에서 현재 기준을 검사한다. `tmp/S29-r3-visual-candidates/desktop-complete/desktop-review-bindings.json`, `mobile-complete/mobile-review-bindings.json`.
- 첫 정식 호스팅 수정본의 WebKit 집중 검사 첫 실행은 30/36이었다. 두 검사는 전체 시간 제한을 초과했고, Focus 검사에서는 실제 적분이 진행 중인 상태에서 5초 대기에 걸렸다. 해당 시각 여정의 실험별 완료 대기를 15초로 정하고 기존 60초 전체 제한에서 실제 완료와 결과를 검사한다. 연구 편집 화면 두 검사는 320px 너비를 넘겼으며 동일한 문제가 보존된 S28에서도 재현됐다. `tmp/S29-r4-final-candidate/native-recovery-results.json`, `tmp/S29-s24-webkit-reflow/results.json`.
- 좁은 연구 화면에서 긴 소스 식별자를 가진 네이티브 선택란의 페인트 영역을 그 요소 안으로 제한했다. 동일한 320px 시험에서 문서 스크롤 너비가 480px에서 320px로 줄었으며 선택란 옵션과 키보드·axe 검증을 통과했다. 이 변경 전후에 워커와 공유 런타임 자산 118개의 SHA-256이 일치했다. 최종 442개 파일로 고정한 빌드에서 WebKit 다중 실험·Poincaré·Lyapunov, WebKit과 iPhone 13 에뮬레이션의 Focus 및 연구 화면 대상 검사 6/6이 통과했다. `tmp/S29-r5-final-candidate/{build,critical-results}.json`.
- 최종 빌드에서 이미지 갱신을 끈 시각 검사 112건 중 109건이 첫 실행에서 통과했다. 로딩과 계산 대기에 걸린 3건을 브라우저 한 개로 분리해 동일한 제한으로 다시 실행한 결과 모두 통과했다. `tmp/S29-r5-final-candidate/{visual-results,visual-replay-results}.json`.
- V4 공유 검사 두 실행의 추적에서 복원값과 의미 커밋 1회, 입력·변경 이벤트 0회를 확인했다. 브라우저 준비와 두 컨텍스트의 생성·정리가 기존 전체 30초 제한을 넘겨 해당 사례의 전체 제한을 60초로 잡았다. 단독 실행에서 모든 기존 단언을 54.6초에 통과했다. `tmp/S29-r5-functional-queue/epochs/candidate-01/attempts/chromium-functional-01--YRenSy/receipt.json`, `tmp/S29-r5-final-candidate/{timing-replay-results,share-restored-results}.json`.
- 320px 연구 화면 수정을 포함한 최종 단일 파일의 크기는 raw 4,147,365, gzip 1,756,992, Brotli 1,493,992바이트다. 호스팅과 단일 파일의 용량 검사 12/12 및 단일 파일 SHA-256 동기화 검사를 통과했다. 최종 파일을 격리해 Learn/Lab 이동·계산 워커·다시 열기·내보내기를 확인했고 복구 단일 파일의 기존 앱과 워커 fallback도 통과했다. `standalone-manifest.json`, `tmp/S29-r5-final-candidate/reports/bundle-budget.json`, `standalone-smoke.log`, `standalone-rollback-smoke.log`.
- 최종 소스에서 TypeScript, 린트, S01 원본 재현·S24 연결 검사 21/21과 계획 검사를 완료했다. 전체 Playwright 4,195개 식별자를 기능 대기열 3,795개와 별도 검증 400개로 중복 없이 분류했다. 브라우저 회귀는 계속 진행 중이다. `tmp/S29-r5-final-candidate/matrix-remainder/summary.json`.

## 게시 이후 회귀 검사

- 원격 `aa4f2fb59c19a035562c13a65b645580f5d5f855`에서 S29 preflight가 통과했다. 이 소스의 Vitest 첫 보고서는 7,295건 통과를 기록했다. 보고서에서 빠진 런타임 예산 검사 파일을 단독 실행해 14/14를 확인했다. 두 보고서의 416개 파일·7,309개 검사 결과를 이전 수집 목록과 대조했다. `tmp/S29-r5-final-candidate/published-unit-and-startup-receipt.json`.
- 같은 배포 파일로 시작 시간을 측정했다. 첫 방문/재방문의 준비 시간 중앙값은 배우기 454.9/214ms, 이중진자 Lab 573.2/321.1ms, 기존 앱 702.2/396.5ms였다. 측정 전후 442개 파일의 SHA-256이 일치했고 힙 10,000,000바이트는 상한 13,440,000바이트를 충족했다. `tmp/S29-final-perf-run-mK0c9z/{summary,startup-memory}.json`.
- 로컬 Vite 개발 서버는 WebGPU 검사 전에 준비 제한 120초를 초과했고 저장소 `webgpu` 전용 러너는 오프라인이었다. 별도 환경에서 정확한 배포 파일과 Vite로 빌드한 네 런타임 진입점을 사용했다. 데스크톱 Chrome과 Pixel 5 에뮬레이션 모두에서 물리 Intel Arc 140V의 장치 생성 및 기존 수치 검사 8/8을 확인했다. `tmp/S29-r5-native-gpu-warm/run-dkjosN/dev-readiness.json`, `tmp/S29-r5-hosted-gpu/numerical-AJchB3/{adapter,summary}.json`.
- 기능 회귀에서 발견한 갤러리 두 사례를 수정했다. 갤러리 테마는 해당 화면에 적용하고 Learn/Lab은 저장된 테마를 읽는다. 승인된 `1,5` 입력은 적용하고 `1,5,0` 같은 잘못된 입력은 거부하도록 검사했다. 다섯 프로필의 대상 검사 10건 중 9건이 첫 실행에서 통과했고, 30초를 초과한 WebKit 한 건은 같은 제한의 단독 재실행에서 23.9초에 통과했다. 기존 이미지 12장을 비교한 시각 검사 8건은 갱신 없이 통과했다. `tmp/S29-r6-gallery-draft/{gallery-results,gallery-idle-replay-results,gallery-visual-results}.json`.
- 갤러리 검사를 통과한 후보의 자산 373개가 정식 호스팅 빌드와 일치했고, 워커·공유 런타임 118개 바이트가 R5 빌드와 일치했다. 새 정식 호스팅 빌드의 PWA 수명주기 3/3과 실제 오프라인 워커가 통과했다. `tmp/S29-r6-final-candidate/{gallery-build-continuity,pwa-results,pwa-offline-workers}.json`.
- 갤러리 수정까지 반영한 단일 HTML은 raw 4,147,404, gzip 1,757,022, Brotli 1,494,248바이트이며 호스팅·단일 파일 용량 12/12를 충족했다. 단일 파일 해시 동기화와 파일 직접 열기, 워커 계산, 새로고침, 내보내기가 통과했다. `tmp/S29-r6-final-candidate/reports/bundle-budget.json`, `tmp/S29-r6-final-candidate/standalone-smoke.log`.
- 갤러리 수정본에서 TypeScript와 린트, 디자인 시스템·S01 원본 재현·S24 연결 검사 7개 파일의 136건을 통과했다. 최신 정식 빌드의 교육·물리 진단·연구 내보내기 오프라인 분석에는 서비스 워커 응답 111개와 오류 0개가 기록됐다. `tmp/S29-r6-final-candidate/{targeted-unit,pwa-offline-workers}.json`.
- 별도 Vite 개발 캐시로 정식 WebGPU 경로를 다시 준비했다. `/legacy.html`과 Vite 클라이언트는 응답했으며 첫 레거시 CSS가 120초 준비 제한 안에 처리되지 않아 테스트 프로세스가 시작되지 않았다. `tmp/S29-r6-native-gpu-warm/run-l8Qa4h/dev-readiness.json`.
- 전체 수집 목록의 WebGPU 엔진 가드 12건을 실행했다. Firefox와 WebKit 계열은 가드 실행 전에 페이지 fixture가 Chrome 채널을 시작하면서 12건 모두 실패했다. 파일 수준 가드로 옮긴 뒤 같은 프로필과 사례 12건이 모두 Chromium 전용 사유로 건너뛰었고 실행 오류는 0건이었다. 네 수치 검사 본문과 Chromium 설정을 보존했으며 수정 파일 린트와 S01·S24 인벤토리 재현 21/21이 통과했다. `tmp/S29-r6-final-candidate/{gpu-guards,gpu-guards-fixed}/results.json`, `tmp/S29-r6-final-candidate/gpu-guard-inventory.json`.

## 최신 정식 빌드 재검증

- 갤러리 구현 `12a74524ee0e9a7cdd3fe7c8031691c5a1e5714d`와 WebGPU 테스트 가드 `c91b56b2390f625310eb3ab934f0f601e379baf4`를 순차 게시했다. `git ls-remote`에서 매번 동일한 해시를 확인했고 마지막 커밋의 계획 검사와 S29 preflight가 통과했다.
- 마지막 커밋에서 정식 배포 파일 442개를 전후 대조하고 Chromium 시작·메모리를 측정했다. 18개 표본의 첫 방문/재방문 준비 시간 중앙값은 Learn 537.0/258.6ms, 이중진자 Lab 598.6/421.3ms, 기존 앱 999.1/648.0ms였다. 브라우저 힙 중앙값 10,000,000바이트는 상한 13,440,000바이트 이내였다. `tmp/S29-final-perf-run-rnvDLL/{summary,startup-memory}.json`.
- 같은 정식 파일에서 다섯 프로필의 전환·공유 15건, 갤러리 기능 10건과 기존 시각 기준 8건, WebKit 계열 계산·320px 회귀 6건을 실행했다. 첫 보고서에서 38건이 통과했고 연결 중단과 겹친 iPhone 13 Focus 검사 한 건은 axe와 컨텍스트 정리에서 제한을 초과했다. 같은 파일, 동일한 60초 제한으로 재실행해 31.3초에 통과했다. 두 실행의 산출물 해시가 일치했으며 기준 이미지를 갱신하지 않았다. `tmp/S29-r6-final-candidate/{priority,priority-replay}/results.json`.
- 일반 기능 후보 3,795개를 134개 묶음으로 나누고 `c91b56b` 및 동일한 442개 배포 파일에 결속했다. `tmp/S29-r6-functional-queue/epochs/published-02/plan.json`.
- 지원되는 Node 24에서 정식 Vite 개발 서버를 재시도했다. 준비 보고서가 생성되지 않아 218.9초 뒤 해당 프로세스를 종료했다. GitHub API의 최신 조회는 사용 가능한 저장소 러너 목록 0건을 반환했다. 별도 실행에서 정식 파일 442개의 해시, 수치 소스 32개와 네 수치 검사 본문의 동일성을 확인하고 로컬 Intel Arc 140V로 데스크톱 Chrome과 Pixel 5 에뮬레이션의 8/8을 통과했다. `tmp/S29-r6-final-candidate/supplementals/canonical-gpu-watchdog.json`, `tmp/S29-r6-hosted-gpu/numerical-WnAFUb/{summary,adapter}.json`.
- 개발 전용 S05 접근성 검사는 Vite가 변환한 원본 TypeScript와 바이트가 동일한 HTML·CSS를 제공하는 격리 서버에서 실행했다. 518개 입력 해시를 대조하고 기존 다섯 프로필, 사례별 시간 제한, 키보드·포커스 단언을 적용해 30/30을 통과했다. 정식 개발 서버 준비 제한 결과도 기록에 남겼다. `tmp/S29-r6-source-fixture/test-compiled-aRx5db/{summary,playwright-results}.json`, `tmp/S29-r6-final-candidate/supplementals/summary.json`.
- Chromium의 일반 기능 회귀는 첫 30건을 시작했다. 4,195개 전체 수집 목록이 아직 검증 중이므로 원격 상태의 다음 단계는 S29다. `tmp/S29-r6-functional-queue/epochs/published-02/attempts/`.

## 기존 진단 창의 WebKit 포커스 복귀

- 일반 Windows WebKit 회귀에서 Escape로 진단 창을 닫은 뒤 포커스가 버튼으로 돌아오지 않았다. 정식 S29 파일과 해시로 고정한 S28 보존본에서 동일한 포커스 단언을 재현했다. 창 열기와 닫기, 강제 색상, 움직임 감소 단언은 통과했다. `tmp/S29-r6-final-candidate/drawer-replay/results.json`, `tmp/S29-r7-drawer-archive/results.json`.
- `src/app/trustDrawer.ts`에서 열기 호출 요소를 받을 수 있게 하고 토글과 `src/app/TheoryTab.ts`의 링크가 자신을 전달하도록 했다. 기존 공개 호출 형태와 이미 열린 창의 첫 호출 요소를 보존했다. 후보의 기존 WebKit 접근성 검사는 14.3초에 통과했고 Theory 링크에서 같은 포커스 순환도 통과했다. `tmp/S29-r7-drawer-draft/{validation,theory-validation}/results.json`.
- 실행 환경 중단 뒤 일반 호스팅 4,145개를 최대 10건씩 재개하도록 나눴다. 최신 소스 비교에 앞서 이전 산출물로 진행하던 두 검사 대기열을 멈추고 통과·실패 보고서를 보존했다. 총 4,195건 검증과 단계 완료 게이트가 남아 있다.
- 격리 후보와 정식 빌드의 파일 442개가 일치했고 이전 정식 빌드의 워커·공유 런타임 자산 118개와 해시가 같았다. 정식 빌드에서 진단 창의 다섯 프로필 검사 5/5와 WebKit Theory 링크 포커스 검사 1/1을 통과했다. 정식 및 호스팅 복구 빌드의 공개 산출물 감사와 용량 검사 12/12도 통과했다. `tmp/S29-r7-drawer-final/build.json`, `tmp/S29-r7-drawer-final/{drawer,theory}/results.json`.
- 제품 단일 HTML의 gzip은 1,757,022바이트이며 이전 정식 파일과 해시가 같았다. 같은 소스에서 재생성한 복구 단일 HTML은 gzip 445,315바이트로 기존 상한 445,440바이트를 충족했다. `standalone-manifest.json`, `tmp/S29-r7-drawer-final/bundle-budget.log`.
- 정식 산출물의 PWA 수명주기 검사 3/3에서 오프라인 탐색, 업데이트 안내와 실행 중 데이터의 저장·복원을 확인했다. 파일 직접 열기에서는 새 제품의 계산·새로고침·내보내기와 복구 파일의 렌더링·워커 대체 경로가 통과했다. `tmp/S29-r7-drawer-final/{pwa-results.json,standalone-smoke.log,standalone-rollback-smoke.log}`.
- 타입 검사와 린트가 통과했다. S01과 S24의 원본 재현, 이전 UI 계약 및 PWA 계약을 포함한 5개 파일의 Vitest 검사 71/71이 통과했다. `tmp/S29-r7-drawer-final/{typecheck.log,lint.log,targeted-unit.json}`.

## 기존 앱의 키보드 조작과 좁은 화면 회귀

- 게시 커밋 `0ab52511d4fc82205a26c74fce2c69c234c5d5ca`의 Vitest를 24개 묶음으로 검증했다. 실행 환경 중단과 경합으로 시간 제한에 걸린 사례는 기존 시간 제한으로 단독 재실행했다. 초기 목록의 중복 제목을 포함한 416개 파일 7,309건의 통과를 대조했다. 같은 산출물의 다섯 프로필 전환·복구·공유 검사 15/15, 실제 Intel Arc 수치 검사 8/8과 Chromium 전용 WebGPU 가드 12건도 검증했다. `tmp/S29-r7-drawer-final/continuous/vitest-coverage-after-replays.json`, `tmp/S29-r7-drawer-final/cutover/results.json`, `tmp/S29-r7-hosted-gpu/numerical-5IR42X/summary.json`.
- 동일 lockfile의 의존성 재검사는 전체 34건을 보고했다. 개발 의존성 범위의 치명적 2건과 높음 13건을 기록했고 프로덕션 범위의 보고 항목은 0건이었다. 조치와 수락 상태는 미결이다. `tmp/S29-r7-audit/summary.json`.
- iPhone WebKit에서 기존 진단 창의 스크롤 본문이 Tab 순서에 없었다. S28 보존본에서도 같은 axe 단언을 재현했다. 진단 창을 초기화할 때 스크롤 영역을 Tab 순서에 넣었고 좁은 화면의 기존 스크롤·Escape 검사와 axe가 통과했다. 보존본 HTML과 스타일시트는 같은 바이트로 유지했다. `tmp/S29-r8-drawer-scroll-draft/{archive,validation}/results.json`.
- WebKit의 명령 팔레트는 클릭한 버튼의 포커스를 브라우저에 의존했다. 고정 레일 버튼과 기존 Commands 버튼이 자신을 전달하고, 접히는 서브메뉴로 열었으면 현재 화면에 남는 레일 버튼으로 돌아가도록 했다. Ctrl+K, 검색, Escape, 바깥 클릭과 기존 명령 실행을 확인했다. `tmp/S29-r10-keyboard-draft/{desktop,other-launchers}/results.json`.
- 컴팩트 화면에서 설정 버튼이 명령 버튼에 겹쳤다. 기존 설정 버튼 왼쪽에 명령 버튼을 배치했다. iPhone·Pixel 5에서 클릭·Escape가 동작했고, 레일 위의 위치를 상하 좌표로 확인하는 단언과 두 컨트롤의 비겹침 검사도 세 프로필에서 통과했다. Pixel 5의 레거시 기준 이미지 3장을 갱신 없이 비교했다. `tmp/S29-r10-keyboard-draft/{mobile,pixel,geometry}/results.json`.
- 정식 호스팅 파일 442개는 수정 후보와 해시가 모두 일치했고, 이전 정식 파일의 워커·공유 런타임 자산 118개를 보존했다. 정식·롤백 빌드, 타입·린트, 용량 검사 12/12, 대상 Vitest 71/71과 최신 세 프로필 레이아웃 검사가 통과했다. `tmp/S29-r10-keyboard-final/{build.json,worker-continuity.json,targeted-unit.json,geometry-final/results.json}`.
- 새 제품의 단일 HTML은 gzip 1,757,022바이트이며 기록된 SHA-256과 일치했다. 같은 소스의 복구 단일 HTML은 gzip 445,383바이트로 상한 445,440바이트를 충족했다. 두 파일을 직접 열어 계산·내보내기 또는 기존 렌더링·워커 대체 경로를 검증했다. `tmp/S29-r10-keyboard-final/{standalone-file-proof.json,standalone-smoke.log,standalone-rollback-smoke.log}`.
- PWA 첫 실행은 2/3이었다. 세 번째 사례의 업데이트 워커 스크립트와 사전 캐시 URL 384개는 HTTP 200을 반환했고 설치 상태 대기가 기존 15초 제한을 초과했다. 동일한 빌드와 제한에서 그 사례를 단독 실행해 데이터 저장·업데이트·일시 정지 상태 복원까지 통과했다. `tmp/S29-r10-keyboard-final/{pwa-results.json,pwa-replay-results.json}`.

### 구면 진자 내보내기와 정밀 입력 후속 검증

- Windows의 데스크톱 WebKit과 iPhone 에뮬레이션 프로필에서 구면 진자 스냅숏이 요청한 두 파일 중 진단 JSON만 내려받았다. 기존 버튼이 원래 이름의 PNG와 JSON을 포함한 `pendulum_3d_snapshot.zip` 하나를 내려받도록 바꿨다. 진단 스키마, JSON 직렬화, 물리 보존과 카메라 단언을 유지했다. 외부 자동화에서 개별 파일이 필요하면 ZIP을 풀어 사용할 수 있다. 이전 실패 보고서와 ZIP의 파일명·시그니처·진단 데이터를 검증한 다섯 프로필 통과 결과를 보존했다. `tmp/S29-r11-export-draft/sphere-export/results.json`.
- Firefox가 첫 각도를 `2.0`으로 읽는 경우에도 초기 정규값을 기존 설정 함수와 같은 숫자 문자열 형식으로 저장한다. Firefox 정밀 입력 전체 5개 사례가 기존 단언과 제한으로 통과했다. 팔레트의 배경 클릭 검사는 실제 배경이 클릭 대상인지 확인하며 다섯 프로필에서 통과했다. `tmp/S29-r11-export-draft/{precision,palette-backdrop}/results.json`.
- 첫 정식 호스팅 빌드의 442개 파일은 검증 후보와 모두 일치했다. 직전 파일 442개 중 392개가 같은 경로와 해시를 유지했다. 계산 워커와 공유 런타임 118개, CSS 41개의 바이트가 일치했다. 기존 앱의 정밀 입력과 3D 내보내기 외에 변경된 JavaScript 43개는 빌드가 생성한 파일명 참조만 갱신했다. `tmp/S29-r11-export-final-initial/build.json`.
- 첫 후보는 타입 검사, 린트, 일반 용량 검사 12/12를 통과했다. 복구 HTML의 초기 수치는 gzip 레벨 9로 측정했다. 정식 스모크와 같은 기본 압축으로는 445,456바이트여서 기존 상한 445,440바이트를 초과했다. 기존 버튼과 완료 문구를 유지하고 PNG를 ZIP 항목으로 바로 기록했다. 정식 재빌드의 기본 gzip은 445,434바이트였으며 파일 직접 열기와 기존 워커 대체 경로도 통과했다. `tmp/S29-r11-export-final/{compact-rollback-size.json,compact-rollback-smoke.log}`.
- 용량 수정 후 정식 호스팅 파일 442개를 브라우저 검사 전후로 대조했다. Chromium, Firefox, WebKit, Pixel 5와 iPhone 13 프로필에서 구면 진자 내보내기 5/5가 통과했다. 타입 검사, 린트, 원본 인벤토리·정밀 입력·ZIP·PWA 대상 검사 51/51, 호스팅·단일 HTML 용량 검사 12/12, 기본·복구 단일 HTML 스모크가 통과했다. 기본 단일 HTML의 SHA-256은 기존 매니페스트와 같았다. `tmp/S29-r11-export-final/{build.json,sphere-export/receipt.json,targeted-unit.json,reports/bundle-budget.json}`.
- 이전 정식 Vite 구성에서 HTML보다 첫 CSS를 먼저 요청해도 120초 제한 안에 응답하지 않았다. 이전 브라우저 실행 증빙을 보존했고, 검증 대상 빌드를 새 체크포인트로 바꾸므로 최신 커밋에 결속된 전체 Playwright 결과를 다시 수집한다. `tmp/S29-r10-canonical-css-first/run-xWXuIm/{requests.ndjson,summary.json}`.

### 정식 개발 서버 준비와 감시 범위

- 게시 커밋 `eb75255ae59cfaae365caf4573de8b1a7da679c6`에서 Vitest 24개 묶음의 416개 파일과 7,309개 통과를 대조했다. 동일한 442개 배포 파일에서 전환·복구·공유 15건, 구면 진자 내보내기 5건, Firefox 정밀 입력 5건, PWA 3건과 시작·벤치마크·메모리 검사가 통과했다. PWA 레거시 복원은 첫 실행에서 60초 제한을 넘겼고 같은 제한의 단독 재실행에서 51.5초에 통과했다. 브라우저 전수 재검증의 기존 결과와 중단된 묶음은 보존했다. `tmp/S29-r11-export-final/continuous/{vitest-coverage-after-quiet-replay,pwa-aggregate,hosted-status-before-r12}.json`, `tmp/S29-r11-targeted/run-76pTwZ/`, `tmp/S29-final-perf-run-jZzvHU/summary.json`.
- 같은 Vite 최적화 캐시에서 기본 감시는 첫 CSS 응답을 120초 준비 제한 안에 완료하지 못했다. 저장소의 `tmp`만 제외한 두 실행은 24개 요청에 모두 응답했다. 일반 경로의 감시와 이웃 경로가 유지되도록 저장소 루트 기준으로 `tmp`와 그 하위 경로만 제외했다. `tmp/S29-r11-dev-watcher-probe/`.
- 격리 작업 트리에서 수정본의 정식 `npm run dev` 명령이 24개 요청을 모두 처리했다. 일반 파일 변경 이벤트가 전달되고 `src/main.ts` 감시가 활성화됐으며 `tmp` 변경 이벤트는 전달되지 않았다. 정식 빌드 입력을 동일하게 맞추고 출력 442개의 경로와 SHA-256을 대조한 결과 차이는 0개였다. 배포 매니페스트 SHA-256은 `d396b347d417e091d26884a265d6e49d47543be42cc4a2e39553c8779c06bf42`다. `tmp/S29-r12-source/tmp/S29-r12-verification/{canonical-parallel-essential-jAeRbK/summary.json,watch-boundary-replay.log,compare-hosted.log}`.
- 변경된 Vite 구성은 기존 인벤토리 정규화 함수를 적용한 해시로 기록했다. 타입 검사와 린트, S01 원본 재현·S24 보존·S22 미디어 정책·PWA 계약을 포함한 대상 Vitest 57/57이 통과했다. `tmp/S29-r12-source/tmp/S29-r12-verification/{typecheck,lint,targeted-unit-replay}.log`.

### WebKit 자기 인력권 시각 검사의 검증 범위

- 게시 커밋 `c47c26b64124473e3e72eed46d6c67c44b88cae3`의 전체 Vitest 7,309/7,309, 전환·구면 내보내기·Firefox 정밀 입력·PWA 28/28, 정식 Vite 개발 서버의 접근성 30/30과 WebGPU 수치 8/8이 통과했다. Chromium 전용 가드 12건은 명시된 사유로 건너뛰었다. 기본·복구 단일 파일 스모크, 호스팅 복구 빌드, 시작·벤치마크·메모리와 번들 예산 12개도 통과했다. `tmp/S29-r12-continuous/{runs,release-20261222-081929198-35860}/`, `tmp/S29-r12-targeted/run-RUOSC2/`, `tmp/S29-r12-hosted-gpu/guard-wzVxQT/summary.json`.
- WebKit 데스크톱·iPhone의 2×2 격자와 셀당 최대 10,000단계 계산을 비교했다. S28 보관본 완료는 14.613·14.550초, S29 게시본 완료는 14.584·14.139초였다. 네 실행에서 네 좌표와 수렴 2개·미수렴 2개가 일치했고, CSV SHA-256도 모두 같았다. 비선형 진자는 두 WebKit 프로필에서 각각 기존 30초 제한의 단일 사례 실행을 통과했다. `tmp/S29-r13-candidate/{basin-measure-EM8EG6/summary.json,nonlinear-webkit-SLj9gw/receipt.json,nonlinear-mobile-webkit-C5OBKm/receipt.json}`.
- S15의 네 네트워크 화면과 자기 인력권 화면을 별도 사례로 나눴다. 기존 입력, 수렴 마스크, 캡션, 기준 이미지 단언과 검사별 30초 제한을 유지했다. 실측상 약 15초가 걸리는 해당 격자의 완료 단언에만 20초를 적용했다. 변경 후보의 다섯 프로필 시각·취소·CSV 검사 15/15와 파일 린트가 통과했다. `tmp/S29-r13-candidate/s15-split-QzPjWg/receipt.json`.
- 검증을 위한 정식 재빌드의 442개 파일은 경로와 SHA-256까지 직전 게시본과 같았다. 호스팅 목록은 다섯 프로필에서 분리한 두 사례를 모두 포함해 4,150건이다. 기존 사례의 원본 증거를 보존하고 새 목록으로 전수 검증을 이어간다. `tmp/S29-r12-source/tmp/S29-r13-split-build/build.json`, `tmp/S29-r13-hosted-queue/migration.json`.

### 브라우저별 OGY 거리와 패널 열기 전환

- 게시 커밋 `f18f06d905f121a7cff365460cc794282852c53b`의 전체 Vitest 7,309건이 416개 파일과 24개 묶음에서 통과했다. 호스팅 산출물 442개를 고정한 전환·내보내기·정밀 입력·PWA 28건, 정식 개발 서버 접근성 30건, 실제 WebGPU 수치 8건, 명시된 엔진 가드 12건과 시각 검사 285건을 대조했다. 시각 검사는 Chromium과 Pixel 5에서 기존 기준 이미지를 비교했으며, 다섯 프로필에서 해당 시각 사례의 구조와 접근성 단언을 검증했다. 기준 이미지는 갱신하지 않았다. `tmp/S29-r13-continuous/{runs,companions-20261222-102736113-30656}/`.
- Firefox와 WebKit의 OGY 결과에서 Node 참조와 다른 값은 거리 열의 마지막 비트 여섯 개였다. 반복 번호, 상태 좌표, 제어 입력과 결과 요약은 정확히 같았다. 거리 기대값은 워커와 같은 브라우저 엔진에서 계산한다. 고정점과 기존 참조 데이터를 유지하고 두 계열의 모든 행을 허용 오차 없이 비교한다. [ECMAScript의 `Math.hypot` 명세](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math.hypot)
- WebKit에서 패널이 열리는 220ms 동안 적용된 CSS 전환 값이 뒤늦은 조회 전에 사라졌다. 열기 버튼을 누르기 전에 관찰을 시작해 두 열기 클래스가 함께 있을 때 계산된 `transition-property`를 기록한다. 기존 표시 여부, 전환 종료와 서랍 애니메이션 단언도 유지했다.
- 두 수정 사례를 다섯 프로필에서 검증했다. 첫 실행은 9건을 통과했고 iPhone 패널 사례는 전환 검사에 앞선 차트 스크롤에서 30초 제한을 넘겼다. 같은 30초 제한의 단독 재실행에서 26.1초에 통과했다. 원본 보고서와 산출물 해시를 보존했다. `tmp/S29-r14-reference-candidate/{targeted-oeGhGI,targeted-yWIq7i}/`.
- S01 원본 재현과 S24 인벤토리 투영 검사 21건이 통과했다. 격리 재빌드에서 기존 공개 보고서 한 개가 LF 줄바꿈으로 복사됐다. 문서 내용을 대조한 뒤 게시본과 같은 CRLF 입력으로 패키징하자 호스팅 파일 442개의 경로와 SHA-256이 모두 일치했다. 패키징 후 공개 산출물 개인정보 검사도 통과했다. `tmp/S29-r14-reference-candidate/targeted-inventory.log`, `tmp/S29-r12-source/tmp/S29-r14-candidate-build/{proof.json,public-artifacts-final.log}`.
- 게시 커밋의 별도 호스팅 롤백에서 Chromium으로 `/`, `/app.html`, `/next.html` 첫 방문을 확인했다. 오프라인에서 `/app.html`의 기존 실험실과 `/next.html`의 Focus 6.1을 다시 열어 계산을 확인했다. 명시적 새로고침 요청은 기존 서비스 워커의 네트워크 경로를 사용해 오프라인에서는 연결 오류를 반환했다. 롤백 빌드 442개 파일과 실행 전후 해시를 보존했다. `tmp/S29-r13-continuous/hosted-rollback-rehearsal-gJEJVU/receipt.json`.

### WebKit에서 Learn 색인 새로고침 복구

- 실제 로컬 서버가 8.12 모듈에 한 번 `503`과 `Cache-Control: no-store`를 반환하도록 검증했다. 이전 게시본의 데스크톱 WebKit과 iPhone 프로필은 문서를 새로고침하고 8.11까지 읽은 뒤 8.12를 다시 요청하지 않았다. 두 프로필에서 같은 색인 오류가 나타났다. `tmp/S29-r15-index-candidate/targeted-Y1C9vP/receipt.json`. [WebKit의 모듈 사전 로딩 오류 기록](https://bugs.webkit.org/show_bug.cgi?id=270357)
- 호스팅 Learn 번들이 해당 단원에 직접 추가하던 `modulepreload` 힌트를 제거했다. 단원 자체는 기존 URL에서 지연 로드하고, 의존 파일은 사전 로딩한다. Vite가 이 힌트를 바꾼 뒤에도 배포 파일명이 바뀌도록 규칙을 Learn 번들의 해시에 반영했다. 이전 호스팅 파일 442개 중 435개는 바이트와 경로가 같다. 나머지는 Learn 번들, 새 파일명을 참조하는 진입 파일과 서비스 워커다. `tmp/S29-r12-source/tmp/S29-r15-preload-final/comparison.json`.
- 색인 오류 복구 검사는 8.12에 오류를 설정한 뒤 해당 요청과 오류 문구를 확인하고, 실제 새로고침 뒤 성공 응답을 기다린다. 색인 94개, 기존 개인 진도, 5초 단언과 검사 전체 30초 제한을 유지했다. 실제 서버 503을 사용한 검사와 저장소의 Playwright 검사가 각각 다섯 프로필에서 통과했다. `tmp/S29-r15-preload-final-candidate/targeted-uZcXbH/receipt.json`, `tmp/S29-r16-index-candidate/targeted-NIeq1u/receipt.json`.
- 서식을 맞춘 후보를 재빌드해 진단에 사용한 442개의 SHA-256 `fa6b71aad961da8d0155b3533084436a08dd88c02fe787d12ec2ac2f0c623206`과 일치함을 확인했다. 계획, 타입, 린트, 인벤토리 21건과 공개 산출물 개인정보 검사를 통과했다. 게시본의 동일한 PWA 테스트 소스로 새 산출물의 첫 방문·오프라인, 업데이트 알림, 기존 연구의 저장·복원을 검증해 3/3이 통과했다. `tmp/S29-r16-export-final/build.json`, `tmp/S29-r16-targeted/run-amNVhu/pwa--JdYGm1/receipt.json`.
- 이전 호스팅 산출물의 집계는 통과 1,502건, 실패 88건, 선언된 건너뛰기 15건, 미보고 2,545건이다. 배치 경계에서 원본 결과를 저장하고 종료했다. 새 호스팅 산출물은 전수 검증을 새로 수집한다. `tmp/S29-r13-continuous/serial-release-park-20261222-191845786-32184/retired-f18-status.json`.

### WebKit의 앱 시작, 실험실, Focus 오류 복구

- 게시본 `61bb67e068593d8867096e2cc771bd8c88b77659`의 호스팅 검사를 배치 경계에서 멈췄다. 원본 집계는 통과 938건, 실패 12건, 명시된 건너뛰기 5건, 미보고 3,195건이다. 같은 빌드에서 추가로 실행한 데스크톱 및 iPhone WebKit의 S04 검사 4건은 시작 또는 실험실 모듈을 읽지 못한 뒤 새로고침해도 복구되지 않았다. `tmp/S29-r16-continuous/hosted-boundary-park-20261222-230112110-44196/{parked-receipt,status-before-s04,status-after-s04}.json`.
- 실제 서버가 앱 시작 모듈, 실험실 모듈 또는 2.3 Focus 모듈에 한 번 `503`과 `Cache-Control: no-store`를 반환하도록 했다. 첫 문서와 새로고침 문서는 모두 `200`이었으며, 이전 빌드에서는 실패한 모듈을 다시 요청하지 않았다. `tmp/S29-r17-shell-http-candidate/targeted-hp2v7j/`, `tmp/S29-r17-focus-http-candidate/targeted-xqtVNr/`.
- `entry`, `application`, `learn`에서 동적으로 가져올 JavaScript 파일 자체를 해당 사전 로딩 목록에서 제외했다. 변환된 직접 import 104개를 비교해 자체 힌트 18개가 제거되고 나머지 힌트 841개와 순서가 동일함을 확인했다. CSS 힌트 17개도 여기에 포함된다. 세 소유 번들의 파일명 해시에 규칙을 반영했다. 배포 파일 442개 중 435개가 기존과 바이트 단위로 일치한다. 새 매니페스트 SHA-256은 `7aba01a906c19365ebe883b14b25eb7e18bd4d27c4a1bfd4adf4d933d0d6bd71`이다. `tmp/S29-r17-reload-validation/emitted-closure.json`, `tmp/S29-r17-export-final/build.json`.
- 두 WebKit 프로필에서 앱 시작과 실험실 4건, 세 종류의 Focus 6건이 실제 `503` 뒤 같은 모듈의 `200` 응답을 받았다. 새로고침 후 주소와 세션을 보존했고 Focus의 이론과 실제 계산을 확인했다. 다섯 프로필에서 기존 S04·S09·S25·S26 검사 45건도 통과했다. S26은 기존 진단 설정을 여는 화면에 보이는 오류가 0개인지 검사하고, 저장·새로고침 및 계산 결과 비교를 그대로 수행한다. `tmp/S29-r17-shell-http-candidate/targeted-2u7Az6/receipt.json`, `tmp/S29-r17-focus-http-candidate/targeted-e0BqDl/receipt.json`, `tmp/S29-r17-reload-route-candidate/targeted-5oOYbZ/receipt.json`.
- S01 7건과 S24 14건, 카탈로그 정의 135개, 공개 보고서 텍스트 23개 검사를 통과했다. 동시 실행 중 시간 제한을 넘긴 재현 검사 2건은 브라우저 종료 후 같은 120초 제한으로 실행해 각각 27.7초와 29.6초에 통과했다. 바이너리 보고서 1개에는 텍스트 검사를 적용하지 않았다. `tmp/S29-r17-reload-validation/{receipt.json,retry-normal/receipt.json}`.
- 위 매니페스트에 대해 릴리스 검증과 호스팅 전수 검사를 이어간다. S29의 완료 상태는 전수 검증과 복구 리허설 결과를 확인한 뒤 기록한다.

### 초기 앱 주소 검증과 브라우저 자료 가져오기

- 게시본 `bfd632031a4b4ccc77cf6f99069a60270da1893e`의 호스팅 전수 검사를 배치 경계에서 종료했다. 원본 집계는 통과 1,504건, 실패 26건, 명시된 건너뛰기 5건, 미보고 2,615건이다. S04·S28 검사에서 초기 앱이 잘못된 주소를 판정하기 전에 레거시 `app-tabs`, `chaos`, `physics`, `research`, `research-ui`를 요청했다. 요청과 원본 결과는 `tmp/S29-r17-continuous/hosted-boundary-park-20261223-051752065-40020/retired-status.json`과 `tmp/S29-r19-export-final/shell-closure.json`에 있다.
- 주소 판정에 사용하는 숫자 필드 ID 17개를 의존성이 없는 모듈로 옮겼다. 기존 파서의 공개 내보내기와 입력 문법을 보존했다. 정식 빌드의 정적 import 및 사전 로딩 목록에서 초기 앱의 위 다섯 레거시 요청이 사라졌다. 다섯 프로필에서 잘못된 주소와 기존 저장소를 보존하고 계산 엔진을 요청하지 않는지 확인했다. 새 산출물 441개의 매니페스트 SHA-256은 `7a44fb9d6c0b2f1035cdae07bb201a1fe4355461e842f18ef952b8c84199e1cf`이다. 별도로 생성되는 공개 Vitest 집계 파일은 이 빌드 시점에 없었다. `tmp/S29-r19-export-final/{build,shell-closure}.json`, `tmp/S29-r19-candidate/invalid-route-20261223-051410803/receipt.json`.
- 카메라와 영상이 지원되는 프로필은 실제 프레임 추출을 검사했다. Windows WebKit 두 프로필에서는 실제 카메라 API 부재와 같은 VP8 입력의 네이티브 디코딩 오류에 대한 복구 안내를 검사했다. IMU와 기존 저장소 검사는 별도로 실행했다. 공개 설정 가져오기는 취소를 누를 때 실제 모듈의 모든 보류 요청을 함께 해제하고, 늦은 결과가 화면에 나타나지 않으며 다시 불러올 수 있는지 검사한다. 원래 30초 제한을 유지했다.
- 동일한 큰 작업공간 자료의 첫 미리보기는 두 WebKit 프로필에서 각각 7.031초와 7.063초에 완료됐다. 저장 후 다시 여는 경로도 같은 원본을 검증한다. 해당 사례의 두 미리보기 단언에 15초를 적용했다. 전체 90초 제한, 정확한 part 수, 원본 다운로드 바이트, 재열기, 기존 저장소 단언을 유지했다. `tmp/S29-r19-workspace-preview/preview-SjX8QJ/receipt.json`.
- S01 원본 883개 입력은 바이트 단위로 재현했다. 현재 스캔에 추가된 숫자 ID 파일 한 개는 경로와 SHA-256을 지정했고 누락·미등록 경로를 검사했다. S01 7건, S24 14건, 수치 파싱 21건, 레거시·설정 160건, 카탈로그 정의 135개, 공개 산출물 검사를 통과했다. `tmp/S29-r19-candidate/non-browser-20261223-052057784-40376/result.json`.
- 동일한 산출물에서 대상 Playwright 135건을 확인했다. 첫 검사 132/135와 중간 재실행 28/30의 원본을 보존했다. 마지막 변경 사례 10건은 다섯 프로필 모두 통과했다. 전체 여정의 WebKit 시간은 데스크톱 28.5초, iPhone 27.0초였다. 같은 사례·산출물 기준으로 중복 없이 135건의 통과를 확인했다. `tmp/S29-r19-candidate/{combined-LOYW2W,combined-AdijVn,combined-PrnwgF}/receipt.json`.
- 최종 게시 소스의 전체 Vitest와 호스팅 브라우저, 오프라인·롤백·성능 검증을 이어간다.

### S29 추가 관측의 보존 감사

- 게시본 `5369a796f6a539663622218980078cf4a03cdb0f`의 전체 Vitest에서 24개 묶음의 결과를 대조했다. 7,309건 중 7,307건이 통과했고 S28 보존 감사 단언 두 건이 실패했다. 동일 검사 단독 재실행에서도 두 결과가 반복됐다. `tmp/S29-r19-continuous/final-source-5369a79-vitest/run-20261223-101705423-18908/result.json`.
- S29 대조 목록에 새 모듈의 두 AST 항목을 정확한 경로와 ID로 기록했다. 보존 감사는 추가 파일의 기존 SHA-256을 대조하고 세 관측을 기존 S28 예외에 포함하지 않는다. S01 원본 883개 입력, S28의 134개 실행 행, 과거 인증 근거와 현재 소스의 인증 조건을 보존했다.
- 보존 감사와 S01·S24 대상 Vitest 33건을 통과했다. 수정 후보의 정식 빌드 441개 파일은 이전 빌드와 경로·바이트가 모두 일치했다. 공개 산출물 검사도 통과했다. 새 게시 소스에서 산출물을 다시 만들고 전수 검증한다. `tmp/S29-r20-parity-target-20261223-102833742-38548/receipt.json`.

### 단일 HTML 배포 매니페스트 동기화

- 게시본 `cb6a48f370b11e08bb5a546c8c4f1178e2777c9a`의 전체 Vitest 7,309건, 전환·내보내기·정밀 입력·PWA 28건, 접근성 30건, 실제 WebGPU 수치 8건, 엔진 가드 12건을 통과했다. 릴리스 보조 검사 9개 중 단일 HTML 매니페스트 동기화 한 건이 실패했다. 단일 HTML 실행, 두 롤백 빌드 및 예산 12건은 통과했다. 원본은 `tmp/S29-r20-continuous/{final-source-cb6a48f-vitest/result.json,r20-release-20261223-105159404-2056/receipt.json}`에 있다.
- 공식 생성 명령으로 단일 HTML의 4,147,423바이트와 SHA-256 `a5420d1f379a82646157602333df11a2fe9ccac6176ccc5790d745cecbc742e6`를 매니페스트에 기록했다. 동일한 파일의 gzip은 1,757,007바이트, Brotli는 1,493,735바이트로 기존 상한을 충족했다. S29 보존 대조 목록에 공식 생성 매니페스트 자체의 SHA-256도 반영했다.
- 격리 후보에서 매니페스트 동기화, 오프라인 파일로 Learn/Lab 이동·실제 워커 실행·새로 열기·내보내기, 보존 감사와 S01·S24 대상 Vitest 33건을 통과했다. 공식 호스팅 빌드 441개 파일의 경로와 바이트가 직전 빌드와 일치했다. `tmp/S29-r21-standalone-target-20261223-105707373-47360/receipt.json`.

### 오프라인 검토 파일과 장시간 브라우저 검사

- 게시본 `6a0d5c069e8ff63bca7e21a3238646fff7016f19`의 호스팅 검사를 브라우저가 닫힌 배치 경계에서 종료했다. 결과는 통과 1,551건, 실패 18건, 조건부 건너뛰기 4건, 미보고 2,577건이다. 절전과 실행기 오류를 겪은 원본도 보존했다. `tmp/S29-r21-continuous/hosted-boundary-park-20261224-094952389-26376/{parked-receipt,retired-status}.json`.
- S27의 8.12는 실제 JSON·ZIP, 프로젝트 상태와 해시 검증을 통과했다. 테스트가 컨텍스트를 오프라인으로 전환한 뒤 합성 HTTP 주소를 열 때 두 WebKit 프로필에서 내부 오류가 재현됐다. S24의 실제 로컬 파일도 같은 설정에선 문서를 읽기 전에 실패했다. HTTP(S)를 차단한 별도 컨텍스트에서는 두 프로필 모두 기존 ZIP에서 추출한 파일과 포함 이미지를 열었다. 제어용 루프백 요청은 차단됐고 서버 수신 건수는 0이었다. `tmp/S29-r21-continuous/s27-offline-diagnostic-20261224-094627769-23264/receipt.json`, `tmp/S29-r22-reviewer-check/file-probe-RQFX9M/receipt.json`.
- S24·S27은 다운로드에서 추출한 검토 HTML의 원본 바이트를 파일로 열고 HTTP(S)를 차단한다. 원래의 결과·해시·내용·접근성 검사를 유지했다. S24는 사용자 텍스트가 실행되지 않고 내장 이미지가 나타나는지, S27은 원본과 과정 표기가 나타나는지도 검증한다. 다섯 프로필의 관련 Playwright 20건이 모두 통과했다. `tmp/S29-r22-reviewer-check/reviewer-sJfAr8/receipt.json`.
- 원래 제한으로 단독 재실행한 14건은 6건 통과, Windows WebKit 오디오 조건부 건너뛰기 1건, 반복 실패 7건이었다. S19의 12개 계산과 파일 왕복, S11의 여러 axe 검사, S21의 200회 취소·부분저장·복원·재개 등 네 여정의 전체 제한을 60초로 정했다. S21의 재개 계산은 별도로 30초 이내에 완료해야 한다. S18은 취소할 때만 유효한 180초 Lyapunov 계산을 사용하고 이후의 실제 0.1초 진행 검사를 보존한다. S09는 1.8의 계산 완료 단언에 15초를 적용하고 취소 후 재시작의 전체 제한을 60초로 정했다. `tmp/S29-r22-reviewer-check/earlier-exact-ZWe2Q5/receipt.json`.
- 위 여섯 시나리오를 다섯 프로필에서 실행해 30건을 통과했다. 12개 진단과 200회 재개·내보내기, 실제 워커 취소, 원본 파일 일치, 확대와 접근성 단언을 검증했다. 기존 사례 이름과 수를 보존했다. 정식 후보 빌드 441개 파일의 경로와 바이트는 직전 게시 빌드와 같다. `tmp/S29-r22-reviewer-check/timing-0yAV53/receipt.json`, `tmp/S29-r22-candidate-build-20261224-101806900-49100/receipt.json`.
