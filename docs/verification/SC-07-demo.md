# SC-07 1차 데모 검증 기록

**대상:** [SC-07 로컬 데모](https://github.com/esl-0604/alf/blob/cc16da0aef1a0e77f8642445c1880b5f27467eaa/examples/sc07-demo/README.md)(ALF-0012에서 [`app/`](../../app/README.md)으로 이동)와 가상 제품 `Orbit 북마크`. 2026-11-29, macOS, Node.js v26.5.0, SQLite 3.53.3에서 확인했다. 데모 구현의 동작 확인이며 ALF 제품의 SyVE/SyVA나 기준선 승인을 대신하지 않는다.

## 자동 테스트: `npm test` 13개 통과

| 범위 | 확인 내용 | 결과 |
| --- | --- | --- |
| 제품·초안 | 저장소 없이 제품 생성, 샘플·빈 제품, 재시작 후 데이터 유지 | 통과 |
| 승인 조건 | 필수 항목 누락, 미승인 상위 개정, 다른 제품 참조, 구성요소 할당 누락을 거부하고 상태 유지 | 통과 |
| 권한 | 제품 책임자만 승인·발행. 작성자·에이전트는 초안만, 열람자는 쓰기 불가 | 통과 |
| 동시 변경 | 오래된 초안·기준선 요청 거부. 같은 발행 요청을 병렬 재전송해도 티켓·성공 감사 각 1건 | 통과 |
| 발행·추적 | 정확한 개정 추적, 상위 개정 교체 후 기존 티켓 근거 유지, 새 SyRS와 이전 아키텍처 조합 거부 | 통과 |
| 감사·보안 | 감사 저장 실패 시 발행 롤백(503), 외부 출처의 쓰기 요청 거부 | 통과 |

## 브라우저 점검

1. 승인 전 DEV 발행 요청: 409. 선행 SyRS 승인과 누락 항목을 표시하고 티켓을 만들지 않았다.
2. URS 승인 → SyRS에 현재 URS 연결·저장·승인 → 아키텍처 동일 → 자동 채우기로 `DEMO-DEV-001` 발행. 추적: `SR-01 ← UR-01 → CORE-01`, `SR-02 ← UR-02 → UX-01, CORE-01`.
3. 에이전트 역할로 승인 요청: 403. 승인 상태는 바뀌지 않았다.
4. SyRS 개정 2를 승인하자 아키텍처가 `승인 무효 (상위 변경)`로 바뀌었고 DEV 발행은 409 `REVISION_MISMATCH`로 거부됐다. 기존 티켓 근거는 `SYRS@1`, `ARCH@1` 그대로다.
5. 1280px와 390px 폭에서 확인했다. 390px에서 가로 스크롤이 없다.

**화면 증적 (점검 4):** [SyRS 개정 후 아키텍처 승인 무효와 DEV 단계 차단](evidence/sc07-demo/alf-demo-revision-block.png) · [발행 요청 거절(409 REVISION_MISMATCH)과 기존 DEV 유지](evidence/sc07-demo/alf-demo-alert-view.png) · [승인 이력과 DEMO-DEV-001의 근거(SYRS@1, ARCH@1)](evidence/sc07-demo/alf-demo-ticket-view.png) · [DEV 게이트 차단 사유와 승인 이력(부분 캡처)](evidence/sc07-demo/alf-demo-ticket-trace.png)

**한계:** 역할 선택은 로컬 페르소나이며 인증이 아니다. 외부 Git·CI·배포 연동, 제품 SyVE/SyVA 실행, 실제 기준선 승인은 범위 밖이다. SyRS v0.4에 추가한 DEV 후보(SYRS-022)는 아직 구현하지 않았으며, 데모의 DEV는 직접 작성해 발행한다.
