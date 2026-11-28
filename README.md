# Agentic Lifecycle Framework (ALF)

소프트웨어 제품의 요구사항, 설계, 구현, 검증, 릴리즈, 운영 및 QA 피드백을 한곳에서 연결하는 독립형 소프트웨어 ALM 플랫폼입니다. 제품이 관리 단위이며, 기존 Git 저장소와 CI/CD 도구는 그대로 사용합니다.

**상태: Phase 0 · 제품 정의 및 설계 초안.** 현재 저장소에는 설계 문서와 가상 예제만 있습니다. 실행 가능한 서비스, 배포 이미지, 제품 저장소 연동은 아직 없습니다.

## 전체 흐름: Continuous V-Model과 개발 저장소

[![ALF 관리 영역에서 URS·SyRS·설계를 정의하고 외부 Git에 구현한 뒤 CI 산출물로 SyVE·SyVA를 수행합니다. 릴리즈·운영 피드백과 미등록 Git 변경은 새 변경 검토로 돌아옵니다.](docs/diagrams/v-model-and-development-repo.svg)](docs/diagrams/v-model-and-development-repo.svg)

1. **정의와 검증은 짝을 이룹니다.** 제품의 사용자 기대(URS)는 사용자 시나리오 검수(SyVA)로, 시스템 조건(SyRS)은 시스템 검증(SyVE)으로 확인합니다. 모듈 설계는 코드 리뷰와 단위·통합 테스트로 확인합니다. 실패하거나 증적이 무효화되면 해당 단계로 돌아가 수정하고 재검증합니다.
2. **개발 저장소는 코드의 원본입니다.** 승인된 SyRS 개정 → 변경 ID → PR·커밋으로 추적합니다. 개발팀은 GitHub/GitLab에서 기존 브랜치를 운영하고, ALF는 브랜치에 내부 역할과 정책만 매핑합니다. 한 제품이 여러 저장소를 쓰거나 여러 제품이 한 저장소를 공유할 수 있습니다.
3. **소스, 빌드, 배포는 별개입니다.** CI는 커밋에서 산출물을 만들고 digest를 기록합니다. 스테이징의 해당 산출물로 SyVA를 하고, 필수 V&V와 승인이 끝나면 동일한 산출물을 운영에 승격합니다. 브랜치 이름은 배포 환경을 뜻하지 않습니다.
4. **다음 V를 여는 경로는 두 가지입니다.** 운영 QA·장애는 영향 분석을 거쳐 변경 요청으로 돌아옵니다. Git의 미등록 변경은 Webhook·주기 스캔으로 발견해 정합성 검토를 열고, 담당자가 개정안·코드 수정·영향 없음 중에서 판단합니다. 감지 자체가 승인이나 요구사항 덮어쓰기를 뜻하지 않습니다.

**이 저장소에 적용하는 방법:** ALF가 아직 실행되기 전에는 여기(`esl-0604/alf`)의 Markdown이 ALF 자체의 요구사항·결정 원본이고, Git 변경 이력이 구현 근거입니다. 개발을 시작할 때 [URS](docs/requirements/URS.md)와 [SyRS](docs/requirements/SyRS.md)를 먼저 검토하고, [자체 개발 워크플로](docs/workflows/self-development.md)에 따라 변경 ID와 검증 계획을 작성하세요.

## 시작하기

1. [PROJECT_SPEC.md](PROJECT_SPEC.md): 제품 정의, 핵심 설계, 워크플로, GUI, 배포 및 로드맵.
2. [URS](docs/requirements/URS.md)와 [SyRS](docs/requirements/SyRS.md): 플랫폼 자체의 초안 요구사항과 검수 기준.
3. [아키텍처](docs/architecture/overview.md), [메타모델](docs/architecture/metamodel.md) 및 [워크플로](docs/workflows/lifecycle.md): 데이터 소유권, 객체 관계와 상태 전이.
4. [제품 비전](docs/product/vision.md), [범위](docs/product/scope.md), [설계 원칙](docs/product/principles.md), [설계 결정](docs/decisions/0001-independent-platform.md).
5. [가상 추적 예제](examples/workspace-export.md)와 [브랜치 매핑 예제](examples/branch-mapping.yaml).

## 핵심 동작

- **정방향**: URS → SyRS → 설계·코드 → 시스템 검증(SyVE) → 사용자 시나리오 검수(SyVA) → 릴리즈·운영.
- **역방향**: Git에서 미등록 변경 감지 → 영향 분석 → 담당자 알림 → 개정안, 코드 수정 또는 영향 없음 결정.
- **공통 관리**: 사람과 에이전트가 동일한 정책 검증을 거치며, Git 브랜치에는 플랫폼 내부 역할만 매핑합니다. 소스, 빌드 산출물, 배포 환경은 별개입니다.

ALF 자체 개발에도 [Continuous V-Model](docs/workflows/self-development.md)을 적용합니다. [추적 매트릭스](docs/requirements/traceability.md)와 [첫 변경 기록 ALF-0001](docs/changes/ALF-0001.md)에서 시작할 수 있습니다.

다음 마일스톤은 URS·SyRS 초안 검토와 v0 메타모델 확정입니다. 개발 작업 시 [AGENTS.md](AGENTS.md)를 참고하세요. 공개 저장소이지만 사용·재배포를 허용하는 라이선스는 아직 지정하지 않았습니다.
