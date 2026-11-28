# Lifecycle Metamodel v0.1 초안

| 객체 집합 | 관계 및 역할 |
| --- | --- |
| Product, Capability, Profile | 제품에 사용자 기능과 독립 정책 프로필을 부여한다. |
| RequirementCategory | 제품과 명세 수준(URS/SyRS)으로 구분하며 업무 목표 또는 시스템 책임과 범위를 기술한다. 개정에 적용한 분류를 추적한다. |
| Requirement, RequirementRevision, Baseline | 안정 ID와 불변 개정은 분리하고 기준선은 특정 승인 개정들을 참조한다. SyRS는 상위 URS 또는 승인된 기술 근거를 참조한다. |
| LogicalModule, ImplementationMapping | 논리 모듈을 외부 Repo·경로·코드 식별자에 연결한다. |
| Repository, ProductRepositoryLink, Branch, RoleAssignment, MappingRule, ManagementPolicy | 제품–저장소 다대다 연결, 원격 ref와 플랫폼의 역할·정책 분리. |
| RepositoryEvent, CommitSnapshot, ChangeObservation, DriftRecord | 원본 이벤트와 관측 시점, 소스 차이 및 불일치를 분리하고 중복 방지 키를 유지한다. |
| ChangeRequest, DevelopmentTicket, ImplementationLink | 영향 분석과 승인 범위를 정의하고 작업에 SyRS 개정, PR/커밋 링크를 연결한다. |
| ReconciliationProposal, ReconciliationDecision | 변경 정합성 제안, 담당자 처분과 근거. 승인·검증 이력은 별도다. |
| VerificationRecord, ValidationRecord, EvidenceRef | 각각 SyRS 또는 URS의 대상 개정과 테스트·소스·산출물·환경 근거를 참조한다. |
| BuildRecord, Artifact, Release, Environment, DeploymentRecord | 소스→빌드→산출물→릴리즈→환경 배포. 환경별 활성 릴리즈와 롤백을 이력에서 추적한다. |
| Incident, QATicket, ImpactAssessment | 장애와 제보를 독립 객체로 관리하고 개정안, 개발·운영 조치, 처분 및 릴리즈와 연결한다. |
| AuditEvent, Approval, Notification | 권한 주체, 시각, 전후 또는 버전, 근거, 승인 및 알림 기록. |

Phase 1에서 식별자, 필수·선택 링크, 유효 범위, 권한 상속, 이벤트 멱등 키, 삭제·보존 전략을 확정한다. 툴의 관측 사실, 에이전트의 영향 추정, 책임자의 공식 결정은 구분한다. 읽기 결과는 제품 권한으로 범위를 제한한다.
