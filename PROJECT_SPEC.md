# Agentic Lifecycle Framework (ALF): 프로젝트 명세 v0.2

**상태: Phase 0 · 첫 범위 기준선 승인.** 아래는 개발을 시작하기 위한 명세다. 첫 범위의 요구사항 기준선과 SC-07 아키텍처를 2026-11-29에 승인했다([ALF-0011](docs/changes/ALF-0011.md)). 1차 데모 외의 서비스나 연동은 구현되지 않았다.

**첫 제품 범위:** [개발 준비](docs/product/first-scope.md). `URS → SyRS → 시스템 아키텍처 → DEV 발행`에서 멈춘다. 아래 장기 로드맵은 유지하며 실제 구현 연동, 검증 실행, 배포 및 운영 QA는 이 첫 범위에 포함하지 않는다.

## 1. 제품 정의

ALF는 외부 Git 및 실행 도구를 바꾸지 않고 제품의 의도, 구현, 검증 및 운영 상태를 연결하는 자체 호스팅 ALM 플랫폼이다. 설치 단위는 **Platform Instance**, 관리 단위는 **Product**, 구현 연결 단위는 **Repository**다. 한 저장소의 모듈을 여러 제품이 공유하거나 한 제품이 여러 저장소를 사용할 수 있다. 요구사항과 품질 판단 기록은 플랫폼이, 코드는 Git이 소유한다. [비전](docs/product/vision.md) · [범위](docs/product/scope.md) · [원칙](docs/product/principles.md)

## 2. 요구사항과 데이터

URS는 사용자 목적 및 관찰 가능한 기대를, SyRS는 시스템의 기능·품질·인터페이스·제약을 검증 가능한 조건으로 표현한다. **도메인**과 **유형**은 독립 속성이다. URS 도메인은 제품 Capability, SyRS 도메인은 논리 책임을 따른다. 기본 유형은 기능, 품질, 인터페이스, 제약으로 두고 품질을 성능·사용성·보안·신뢰성 등으로 세분화한다. 기술 스택과 배포 형태는 아키텍처 매핑으로 관리한다. URS와 SyRS 각각에 [카테고리 정의 → 명세 작성](docs/workflows/requirements-definition.md)을 적용한다. URS는 사용자 목표·시나리오, SyRS는 시스템의 논리적 책임으로 분류한다.

```text
URS revision ↔ SyRS revision ↔ logical module ↔ implementation mapping
                                     ↕                    ↕
QA feedback → triage → defect / change → DEV      PR / commit snapshot
                                     ↘                   ↙
                                  SyVE / SyVA evidence (fail → defect)
                                           ↓
                               release → artifact → environment
                                           ↑              ↓
                                           └── incident / feedback
```

요구사항은 변경되지 않는 ID와 개정으로 구분하고, 승인 기준선에는 정확한 개정 집합을 고정한다. 설계와 구현·배포 관계는 역할이 있는 링크로 기록하며 양방향 조회가 가능해야 한다. [URS](docs/requirements/URS.md) · [SyRS](docs/requirements/SyRS.md) · [메타모델](docs/architecture/metamodel.md)

## 3. Continuous V-Model

1. 제품 책임자가 Capability와 URS를 정의한다. SyRS, 논리 모듈, 영향 범위와 검증 계획을 정하고 기준선을 검토한다. URS의 수용 기준은 SyVA 시나리오, SyRS의 검증 방법은 SyVE 케이스가 된다.
2. 승인된 SyRS를 논리 구성요소에 할당하고 시스템 아키텍처를 승인하면, ALF가 할당에서 구성요소별 DEV 후보를 만들고 개발 책임자가 승인해 발행한다. DEV는 두 개정, 작업 범위, 완료·검증 기준을 고정한 작업 계약이다. 사람이나 에이전트는 DEV를 점유한 뒤 기존 Git 저장소에서 구현하고 PR·커밋을 티켓에 연결한다.
3. **SyVE**는 시스템 명세를 대상으로 코드·테스트·통합 수준에서 PR마다, 그리고 릴리즈 후보 빌드에서 확인한다. **SyVA**는 URS의 사용자 시나리오를 대상으로 검수 환경의 특정 빌드에서 확인한다. 구현한 행위자는 자기 변경의 SyVE 통과를 판정하지 않고, SyVA 수용은 사람이 판정한다. 실패는 결함으로 기록하고 원인(구현, 검증 케이스, SyRS 도출, URS 변경)에 따라 돌아갈 지점을 정한다.
4. 릴리즈 계획에 범위, 종료 기준, 요구사항 동결 시점을 미리 고정한다. 품질 게이트는 필수 증적, 남은 결함의 처분, 승인 여부를 평가하며, 반복은 결함이 0건일 때가 아니라 종료 기준을 충족할 때 멈춘다. 릴리즈는 검증한 산출물의 식별자와 기준선을 고정한다. 운영 배포·롤백은 환경별 이력으로 남긴다.
5. 사고 및 QA 제보는 별도 객체로 접수한다. QA 티켓을 분류해 기존 명세 위반은 V&V 결함과 같은 결함 기록(발견 경로: 필드)으로 남기고 기존 승인 SyRS에서, 요구사항 변경은 영향받는 명세를 개정·승인한 뒤 새 DEV를 발행해 V-모델을 반복한다. 출시 때 처분한 결함과 연결되지 않는 필드 결함은 V&V가 놓친 결함으로 보고 검증 계획을 보완한다. 운영 조치나 변경 불필요는 근거와 함께 처분한다. 배포가 필요한 QA 건은 실제 반영 환경과 확인 기록을 남기고 종결한다. 고객별 채널, 영향받는 표면, 기능 영역, 증상·원인 분류는 하나의 태그 계층으로 합치지 않는다.

[워크플로·게이트·예외](docs/workflows/lifecycle.md)

## 4. Git 연동과 역방향 정합성

- 연결 시 읽기 전용으로 저장소·브랜치·모듈을 발견한다. 기존 제품의 URS·SyRS와 구조를 초안으로 역분석할 수 있지만, 제품 책임자가 검토하기 전에는 기준선에 넣지 않는다.
- GitHub/GitLab 팀이 저장소, 이름, 브랜치 전략과 병합을 관리한다. 플랫폼은 관측된 브랜치에 역할과 별개 정책을 매핑한다. `Reference`는 공식 구현의 소스 기준이며 운영 환경 `Production`과 다르다.
- 원격 Push/PR/Merge 이벤트와 주기 비교로 새 변경을 발견한다. 승인된 작업과 연결되는지, 범위를 벗어나는지 평가한다. 승인 밖 변경은 증적·영향 후보와 함께 담당자에게 알린다. **반영은 개정안 생성**일 뿐이며 승인 및 재검증이 뒤따른다. 코드 수정 요청, 영향 없음 기록, 추가 분석도 가능하다. 미푸시 로컬 변경은 관측할 수 없다.
- **Reconciled 모드**는 관찰·알림·처분을 우선한다. **Strict 모드**의 병합·배포 차단은 외부 시스템에 필수 검사가 실제 설정된 경우에만 적용 가능하다. 어느 모드에서도 자동 승인은 없다.

[아키텍처 및 브랜치 정책](docs/architecture/overview.md) · [매핑 예제](examples/branch-mapping.yaml)

## 5. 기능 구성과 GUI

| 화면 | 보여줄 것 |
| --- | --- |
| Product Overview | 기준선, V-Model 진행, 미충족 검증, 운영 상태와 변경 요약 |
| Architecture | Capability·Logical·Implementation·Runtime·Deployment 관점 전환 및 모듈별 요구사항과 사고 탐색 |
| Traceability | URS/SyRS 개정에서 PR·증적·산출물·환경까지, 또는 그 역방향, 끊긴 링크 표시 |
| Reconciliation Inbox | 전후 변화, 소스 근거, 영향 후보, 담당자·처분·이력 |
| Releases & Operations | 환경별 활성 릴리즈·산출물, 배포·롤백, 사고 및 QA 환류 |
| Audit & Governance | 변경자·시각·근거, 승인·예외, 브랜치 역할과 정책 설정 |

정합성은 품질과 별개다. 일치하는 추적 링크가 있어도 검증은 실패할 수 있다. 정합성 상태 후보: `Synchronized`, `Pending Review`, `Drift Detected`, `Reconciliation`, `Out of Sync`, `Unknown`.

## 6. 실행 및 배포 계획

예정 구성은 `apps/{web,api,worker,mcp}`, `packages/{core,metamodel,workflow,traceability,reconciliation,policy}`, `integrations/{github,gitlab}`, `schemas`, `tests`, `deploy`다. 서버가 업무 명령, 스키마, 정책, 상태 전이를 검증한다. 사람은 웹, 에이전트는 MCP/API를 이용하며 CLI는 선택 사항이다. 최초 설치 방식 후보는 Docker Compose, 애플리케이션 및 영속 DB이며, 백업·복원·내보내기와 운영 권한 구성을 릴리즈 전에 검증한다. 언어, DB 및 스키마 기술은 아직 확정하지 않았다.

## 7. 로드맵

| 단계 | 결과물 |
| --- | --- |
| 0. Product Definition | 제품 정의, URS·SyRS 및 설계 초안 검토 |
| 1. Lifecycle Metamodel | 객체·관계·스키마와 승인 및 증적 모델 확정 |
| 2. Repository Intelligence | 읽기 전용 GitHub 연동, 브랜치 매핑, 코드 발견 |
| 3. Product Workspace | 요구사항·아키텍처 관리, 양방향 추적 GUI |
| 4. Reconciliation | 변경 감지, 검토 큐, 알림과 처분 |
| 5. Lifecycle Enforcement | 개발 작업, 업무 명령, MCP, 정책과 선택적 외부 게이트 |
| 6. V&V and Release | 개정·소스·산출물 기준 증적, 릴리즈 및 배포 추적 |
| 7. Continuous Operation | 환경, 사고, 유지보수, QA 환류 |

초기 기준선은 문서로 관리한다. [ALF 자체 개발 V-모델](docs/workflows/self-development.md)을 문서·변경 ID·PR·검증 기록으로 바로 적용한다. 스키마·감사·추적 기능이 사용할 수 있는 수준에 이르면 플랫폼 자체 개발에 적용한다. 남은 결정: 메타모델의 링크 카디널리티, 브랜치 패턴 충돌 규칙, 알림 채널, V&V 증적 저장·보존 방식, 라이선스.
