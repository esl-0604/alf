# 설계 원칙

| 원칙 | 적용 |
| --- | --- |
| Product-centric | 제품이 등록·권한·릴리즈의 기본 단위다. |
| Repository-independent | 소스 외부에 설치한다. 제품과 저장소는 다대다다. |
| Requirements-driven | 사용자 기대는 URS, 검증 가능한 시스템 조건은 SyRS로 표현한다. |
| Continuous V-Model | 초기 개발뿐 아니라 각 변경과 운영 환류에 V&V를 반복한다. |
| Bidirectional Traceability | 요구사항에서 구현·배포까지, 배포에서 원인 요구사항까지 조회한다. |
| Reconciliation | 승인 밖 구현 변경은 검토·알림·처분으로 관리하며 자동 덮어쓰기하지 않는다. |
| Branch Role Mapping | 개발팀의 브랜치를 관리하지 않고 역할과 정책만 별도로 매핑한다. |
| Structure Enforcement | 스키마·워크플로·정책을 서버 쓰기 경로에서 검증한다. |
| Agent-native | 사람과 에이전트는 동일한 업무 의미와 권한 규칙을 사용한다. |
| Evidence-based | 특정 개정, 코드, 산출물, 환경과 연결된 증적으로 품질을 판단한다. |
| Visual Management | 기준선과 릴리즈 시점의 구조·결손·판단 근거를 화면에서 탐색한다. |
| Full Lifecycle | 기획부터 운영·유지보수 및 종료까지 이력을 보존한다. |
| Self-hosted | 자체 설치 및 관리 데이터의 백업·내보내기를 지원하는 것을 목표로 한다. |
