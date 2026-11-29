# 작업 기록

ALF 설계·개발 세션의 요청, 응답, 화면을 남긴다. 기록은 당시 상태를 보존할 뿐 기준선 승인이나 검증 결과가 아니다. 현재 기준은 각 명세와 검토 PR이다.

| 기록 | 내용 |
| --- | --- |
| [2026-11-28 ~ 29 세션](aside-session-2026-11-28.md) | 저장소 이관부터 ADR-0002 반영까지 요청 26건과 응답 정리본 |
| [images](images/) | 응답에 첨부한 GitHub·개발 워크스페이스 화면 |
| [visuals](visuals/) | 응답에 포함한 시각화: [ALF를 쓰는 곳과 관리 범위](visuals/alf-usage-scope.png) ([HTML](visuals/alf-usage-scope.html)) |

## 기록 원칙

- 요청과 응답은 당시 표현을 유지한다. 특정 회사·고객 정보, 개인 로컬 경로, 자격 증명은 일반 표현으로 바꾸거나 뺀다.
- 원본 대화 덤프, 외부 채팅 세션의 내용·링크, 사내 자료는 싣지 않는다.
- 로컬 실행 주소는 링크를 풀고, 해당 도구는 [tools](../../tools/README.md)에 둔다. 제품 검증의 화면 증적은 [검증 기록](../verification/SC-07-demo.md) 옆 `evidence`에 둔다.
- 공개 전 `node tools/checks/check-docs.mjs`로 경로·링크·금지 표기를 점검한다.
