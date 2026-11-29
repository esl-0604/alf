# Lifecycle Metamodel v0.2 초안

| 객체 집합 | 관계 및 역할 |
| --- | --- |
| Product, Capability, Profile | 제품에 사용자 기능과 독립 정책 프로필을 부여한다. |
| RequirementCategory | 제품과 명세 수준(URS/SyRS)으로 구분하며 업무 목표 또는 시스템 책임과 범위를 기술한다. 개정에 적용한 분류를 추적한다. |
| Requirement, RequirementRevision, Baseline | 안정 ID와 불변 개정은 분리하고 기준선은 특정 승인 개정들을 참조한다. SyRS는 상위 URS 또는 승인된 기술 근거를 참조한다. |
| VerificationCase | 요구사항 승인 시점의 SyRS 검증 방법과 URS 수용 시나리오에서 만든다. 대상 요구사항 개정을 참조하고, 요구사항이 개정되면 케이스도 다시 검토한다. |
| LogicalModule, ImplementationMapping | 논리 모듈을 외부 Repo·경로·코드 식별자에 연결한다. |
| Repository, ProductRepositoryLink, Branch, RoleAssignment, MappingRule, ManagementPolicy | 제품–저장소 다대다 연결, 원격 ref와 플랫폼의 역할·정책 분리. |
| RepositoryEvent, CommitSnapshot, ChangeObservation, DriftRecord | 원본 이벤트와 관측 시점, 소스 차이 및 불일치를 분리하고 중복 방지 키를 유지한다. |
| ChangeRequest, DevCandidate, DevelopmentTicket, WorkClaim, ImplementationLink | 변경 요청은 영향 분석과 승인 범위를 정의한다. DEV 후보는 승인된 아키텍처 할당에서 만든 미발행 작업안이며, 근거 개정이 바뀌면 승인할 수 없다. 승인된 후보가 정식 DEV가 되어 SyRS·아키텍처 개정을 고정한다. 작업 점유는 한 DEV의 단일 행위자와 시도 횟수를 기록한다. 구현 링크는 PR·커밋을 연결한다. |
| ReconciliationProposal, ReconciliationDecision | 변경 정합성 제안, 담당자 처분과 근거. 승인·검증 이력은 별도다. |
| VerificationRecord, ValidationRecord, EvidenceRef | 각각 SyRS 또는 URS의 대상 개정, 케이스, 소스·산출물·환경 근거를 참조한다. 실행자와 판정자를 구분하고, 판정자는 해당 변경의 구현 행위자와 달라야 한다. |
| Defect, EscapeAnalysis | 결함은 발견 경로(SyVE·SyVA·필드), 원인(구현·검증 케이스·SyRS 도출·URS 변경), 대상 요구사항 개정, 실패 기록 또는 QA 티켓, 처분(수정·다음 릴리즈로 연기·알려진 문제로 출시·결함 아님), 수정 DEV·개정 초안·변경 요청, 재검증 기록을 연결한다. 필드에서 놓친 결함은 누락 원인과 보완 링크를 담은 누락 분석을 가진다. |
| ReleasePlan, BuildRecord, Artifact, Release, Environment, DeploymentRecord | 릴리즈 계획은 범위, 종료 기준, 요구사항 동결 시점을 고정한다. 소스→빌드→산출물→릴리즈→환경 배포. 환경별 활성 릴리즈와 롤백을 이력에서 추적한다. |
| Incident, QATicket, ImpactAssessment | 장애와 제보를 독립 객체로 관리한다. QA 티켓은 분류 후 결함, 변경 요청, 운영 조치 중 하나로 연결하고 처분과 반영 릴리즈를 기록한다. |
| AuditEvent, Approval, Notification | 권한 주체, 시각, 전후 또는 버전, 근거, 승인 및 알림 기록. |

Phase 1에서 식별자, 필수·선택 링크, 유효 범위, 권한 상속, 이벤트 멱등 키, 삭제·보존 전략을 확정한다. 툴의 관측 사실, 에이전트의 영향 추정, 책임자의 공식 결정은 구분한다. 읽기 결과는 제품 권한으로 범위를 제한한다. 결정 근거는 [ADR-0002](../decisions/0002-agent-dev-vv-defect-loop.md)를 따른다.
