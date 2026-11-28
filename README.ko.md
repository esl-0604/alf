# Agentic Lifecycle Framework (ALF)

[English](README.md) · **한국어**

기존 Git과 CI/CD를 그대로 두고 제품 요구사항을 코드, 검증, 릴리즈와 연결하는 자체 호스팅 플랫폼입니다.

**상태:** Phase 0 (설계 단계, 실행 가능한 릴리즈 없음).

## Continuous V-Model

![사용자 요구사항은 사용자 검수, 시스템 요구사항은 시스템 검증, 설계는 코드 리뷰와 테스트로 확인합니다. Git과 CI/CD가 구현을 검증과 릴리즈에 연결합니다. 운영 피드백과 미등록 Git 변경은 영향 검토로 돌아갑니다.](docs/diagrams/v-model-and-development-repo.ko.svg)

ALF는 요구사항과 검증 증적을 관리합니다. 개발팀은 GitHub나 GitLab에서 코드와 브랜치를 계속 관리합니다.

## 개발

ALF 자체 개발에도 같은 V-모델을 적용합니다.

[제품 명세](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [개발 워크플로](docs/workflows/self-development.md)
