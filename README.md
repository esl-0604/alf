# Agentic Lifecycle Framework (ALF)

소프트웨어 제품의 요구사항, 설계, 구현, 검증, 릴리즈, 운영 및 QA 피드백을 한곳에서 연결하는 독립형 소프트웨어 ALM 플랫폼입니다. 제품이 관리 단위이며, 기존 Git 저장소와 CI/CD 도구는 그대로 사용합니다.

**상태: Phase 0 · 제품 정의 및 설계 초안.** 현재 저장소에는 설계 문서와 가상 예제만 있습니다. 실행 가능한 서비스, 배포 이미지, 제품 저장소 연동은 아직 없습니다.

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
