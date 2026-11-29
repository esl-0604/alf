# 프로젝트 작업 지침

- Phase 0 프로젝트다. 첫 범위의 승인된 기준선([ALF-0011](docs/changes/ALF-0011.md))과 1차 데모(`examples/sc07-demo`)가 있다. [제품 명세](PROJECT_SPEC.md), [URS](docs/requirements/URS.md), [SyRS](docs/requirements/SyRS.md)부터 읽는다. 데모를 제품 구현 완료로, 승인을 검증 통과로 표현하지 않는다.
- URS와 SyRS를 개정할 때 [정의 절차](docs/workflows/requirements-definition.md)에 따라 각 명세의 카테고리를 확인하고 요구사항을 작성한다. 정식 개발 티켓에는 승인 SyRS 개정을 연결한다.

- 요구사항은 안정적인 ID와 별도 Revision을 사용한다. 변경 작업에는 관련 URS/SyRS, 대상 모듈, 영향 범위, 검증 방법을 남긴다. 승인된 Revision은 덮어쓰지 않고 새 개정안을 만든다.
- 제품 정의, 추적 링크, 품질 증적은 플랫폼 소유다. 코드와 Git 사실은 외부 저장소 소유다. 관리 대상 저장소의 파일·브랜치·설정을 묵시적으로 변경하지 않는다.
- 정책과 상태 전이는 서버 명령으로 검증한다. 사람과 에이전트에 동일한 권한·감사 규칙을 적용하며 직접 DB 쓰기, 승인 우회, 에이전트 자체 승인을 설계하지 않는다.
- 에이전트는 승인·발행된 DEV를 점유한 뒤에만 구현하고, 대상 구성요소 밖의 변경이 필요하면 범위 재검토를 요청한다. 자기 변경의 SyVE 통과를 판정하지 않으며, 같은 DEV의 검증이 3회 실패하면 멈추고 사람에게 넘긴다.
- 증적에는 요구사항 개정과 관측된 소스/산출물 식별자를 연결한다. 합성 예제는 가상으로 표시하고 실제 테스트가 없으면 통과로 기록하지 않는다.
- 외부 서비스 연결에 실제 자격 증명을 커밋하지 않는다. 고객 정보, 회사 내부 링크·소스·첨부파일, 원본 대화는 공개 자료에 넣지 않는다. 작업 세션 기록은 이를 제외한 정리본으로 [docs/records](docs/records/README.md)에 남기고, 공개 전 `node tools/checks/check-docs.mjs`로 점검한다.
- ALF 자체 변경에는 [개발 V-모델](docs/workflows/self-development.md), [추적 매트릭스](docs/requirements/traceability.md), 변경 ID와 PR 템플릿을 사용한다. SyVE, SyVA, 승인 상태를 각각 남긴다.
