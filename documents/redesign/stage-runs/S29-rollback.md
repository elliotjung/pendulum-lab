# S29 전환 후보 복구 절차

호스팅 산출물의 `/`, `/index.html`과 `/app.html`은 Learn/Lab을 연다. `/next.html`도 같은 해시와 공유 형식을 사용한다. 기존 물리 query, `#experiment=`와 `#expansion=` 주소는 실험실의 가져오기 화면에 원문을 표시한다. 적용은 미리보기와 사용자 확인을 거친다. 기존 사용자 등급은 새 화면의 기능 사용 권한에 관여하지 않는다.

## 호스팅 복구

1. 기존 앱만 열려면 `/legacy.html`을 사용한다. 이전 링크의 query와 fragment를 그대로 붙이면 기존 앱에서 원래 계약으로 해석한다. 기존 주소를 열어 가져오기 화면에 도착했다면 `기존 앱에서 원본 복구하기` 링크가 주소를 전달한다.
2. 기본 앱까지 되돌려야 할 때 `npm run build:rollback`을 실행한다. Vite의 `legacy-rollback` 모드는 기존 셸을 `tmp/hosted-rollback/app.html`과 `index.html`에 배치한다. 새 제품은 이 복구 패키지에서도 `next.html`에 남아 있다. 설치 앱의 바로가기는 이전 실험실과 연구 공간을 열고, 서비스 워커는 이 빌드의 캐시 버전을 사용한다.
3. `npm run preview -- --outDir tmp/hosted-rollback`으로 별도 포트에서 검증한다. 저장 중인 작업을 먼저 내보내고 동일 origin의 탭을 닫은 뒤 다시 열어 PWA 갱신을 적용한다. 실제 배포 교체는 별도 승인 작업이다.

## 파일로 열기

- `npm run build:standalone`은 새 제품을 `standalone/index.html`로 출력한다. `npm run smoke:standalone`은 이 경로에서 파일 URL로 열고 학습, 실험, 계산 및 내보내기를 검증한다.
- `npm run build:standalone:rollback`은 `tmp/standalone-rollback/index.html`에 기존 제품을 출력한다. `npm run smoke:standalone:rollback`은 이전 실행과 워커 대체 동작을 검증한다.

## 저장과 검토

복구 전에 기존 공유 주소와 세션 파일, 작업공간 내보내기, IndexedDB 아카이브를 별도로 보관한다. 파일 경로나 origin이 바뀌면 원래 저장소에 자동으로 접근할 수 없으므로 가져오기·내보내기를 사용한다. S28에서 사용한 원본과 동등성 인증은 당시 실행 시점에 결속된 증거로 보존한다.

교육과정 86개 단원은 자동 검증과 출처 대조 상태를 표시한다. 기록된 사람·물리 전문가 검토는 0/86이다.
