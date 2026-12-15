# S29 기본 앱 전환

- 기준 HEAD 및 fetch로 확인한 원격 HEAD는 `8b0b0a8ef0898c8b936241482def099a653b186d`다.
- 실행 범위는 Learn/Lab 기본 진입점, 과거 주소 복구, PWA 및 단일 파일 배포, 기존 앱 격리와 복구 빌드다. S30 안정화 및 별도 배포 승인이 필요한 작업은 범위 밖이다.
- 물리·카오스·연구 엔진, 런타임과 워커 계약, 공개 API, 원본 사용자 데이터와 S28의 과거 증거를 보존한다.

## 체크포인트

| 체크포인트 | 변경 경로 | 검증 및 상태 |
|---|---|---|
| S29-start | `status.json`, 이 기록 | plan, preflight 29, S28 live certification 134/134 통과. 사용자 S29 실행 요청으로 S28 검토 승인 기록 |
| S29-cutover | `app.html`, `next.html`, legacy 진입점, `src/product/`, Vite/PWA/standalone, 검증 도구 및 테스트 | 기본·호환 주소, 복구 빌드, hosted 및 file 오프라인, 기존 앱 회귀를 검증할 예정 |
| S29-verify | 검증 및 운영 복구 기록 | R 전체 및 원격 구현 커밋 확인 후 완료 상태를 별도 게시할 예정 |

S28의 교육 86/86 source-checked 및 0/86 사람 검토 상태를 제품과 보고서에 표시한다. 이전 보안 감사와 lazy worker 예산 초과는 S29 실행 결과와 구분한다. 두 Desktop 전달본의 SHA-256은 저장소 원본과 일치한다.
