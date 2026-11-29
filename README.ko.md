# Agentic Lifecycle Framework (ALF)

[English](README.md) · **한국어**

기존 Git과 CI/CD를 그대로 두고 제품 요구사항을 코드, 검증, 릴리즈와 연결하는 자체 호스팅 플랫폼입니다.

**상태:** Phase 0. 설계 검토 중이며 [로컬 SC-07 데모](examples/sc07-demo/README.md)로 첫 흐름을 체험할 수 있습니다. 정식 릴리즈는 없습니다.

## Continuous V-Model

[![URS와 SyRS의 두 단계, 승인 SyRS에서 개발 티켓과 Git 구현으로 이어지는 흐름, 운영 QA 티켓이 영향 분석을 거쳐 다음 V-모델로 돌아가는 흐름.](docs/diagrams/continuous-v-model.ko.svg)](docs/diagrams/continuous-v-model.ko.svg)

ALF는 요구사항과 검증 증적을 관리합니다. 개발팀은 GitHub나 GitLab에서 코드와 브랜치를 계속 관리합니다.

[제품 V-모델 워크플로](docs/workflows/lifecycle.md) · [URS·SyRS 정의 절차](docs/workflows/requirements-definition.md)

## 개발

ALF 자체 개발에도 같은 V-모델을 적용합니다.

[제품 명세](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [개발 워크플로](docs/workflows/self-development.md)
