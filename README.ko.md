# Agentic Lifecycle Framework (ALF)

[English](README.md) · **한국어**

기존 Git과 CI/CD를 그대로 두고 제품 요구사항을 코드, 검증, 릴리즈와 연결하는 자체 호스팅 플랫폼입니다.

**상태:** Phase 0. 첫 범위(URS → SyRS → 시스템 아키텍처 → DEV 발행)의 요구사항과 설계를 승인했습니다. 로컬 프로토타입에서 사람은 웹 콘솔로, 에이전트는 같은 DB를 쓰는 MCP 서버로 이 흐름을 실행합니다. 정식 릴리즈는 없습니다.

## Continuous V-Model

[![URS와 SyRS의 두 단계, 승인 SyRS에서 개발 티켓과 Git 구현으로 이어지는 흐름, 운영 QA 티켓이 영향 분석을 거쳐 다음 V-모델로 돌아가는 흐름.](docs/diagrams/continuous-v-model.ko.svg)](docs/diagrams/continuous-v-model.ko.svg)

ALF는 요구사항과 검증 증적을 관리합니다. 개발팀은 GitHub나 GitLab에서 코드와 브랜치를 계속 관리합니다.

[제품 V-모델 워크플로](docs/workflows/lifecycle.md) · [URS·SyRS 정의 절차](docs/workflows/requirements-definition.md)

## 사용 방법

### 1. 웹 콘솔로 흐름 익히기

Node.js 22.13 이상만 있으면 됩니다. 설치할 패키지는 없습니다. 저장소 루트에서 실행합니다.

```sh
npm start   # http://127.0.0.1:8844/
```

1. **제품 등록:** 이름을 입력하고 **빈 제품 만들기**(또는 **샘플로 만들기**)를 누릅니다. 저장소 연결은 필요 없습니다.
2. **URS:** 사용자 업무 카테고리를 정하고, 요구사항마다 사용 상황·관찰 가능한 결과·수용 기준을 쓴 뒤 승인합니다.
3. **SyRS:** 시스템 책임 카테고리를 정하고, 승인된 URS에 연결한 시스템 요구와 검증 방법을 쓴 뒤 승인합니다.
4. **시스템 아키텍처:** 구성요소를 정의하고 모든 SyRS를 구성요소에 할당한 뒤 승인합니다.
5. **DEV 발행:** 승인된 SyRS·아키텍처 개정을 고르고 작업 범위와 완료·검증 기준을 적어 티켓을 발행합니다.

빠진 항목, 승인되지 않은 상위 문서, 개정 불일치가 있으면 승인·발행이 막히고 이유가 표시됩니다. 승인과 발행은 **제품 책임자** 역할만 할 수 있고, **에이전트** 역할은 초안만 씁니다. 데이터는 `app/.local/alf.sqlite3`에 저장되고 `ALF_DB`, `PORT`로 파일과 포트를 바꿀 수 있습니다. 로그인이 없으므로 내 PC에서만 쓰고 실제 회사·고객 데이터는 넣지 마세요. 자세한 내용은 [앱 안내](app/README.md)를 봅니다.

### 2. 에이전트 연결하기 (MCP)

같은 앱이 코딩 에이전트용 MCP 서버로도 실행되며, 웹 콘솔과 같은 DB를 씁니다.

- **Claude Code:** 저장소 루트를 열고 [`.mcp.json`](.mcp.json)의 `alf` 서버를 허용합니다. [CLAUDE.md](CLAUDE.md)가 불러오는 [AGENTS.md](AGENTS.md)에 따라 에이전트가 `alf_guide`, `alf_status`부터 호출합니다.
- **다른 MCP 클라이언트:** stdio 서버로 `node <저장소 경로>/app/mcp.mjs`를 등록합니다. 다른 폴더에서 띄우면 `ALF_DB`로 웹 콘솔과 같은 파일을 지정합니다.

에이전트는 읽기, 초안 작성, 서버 규칙 점검을 합니다. 웹 콘솔과 같은 상태 표시와 함께 차단 이유와 다음 할 일을 받습니다. 승인·발행 도구는 없고, 에이전트 역할로 보낸 승인·발행 명령은 서버가 거절합니다. 승인과 발행은 제품 책임자가 웹 콘솔에서 합니다.

### 3. 내 제품에 적용하기

플랫폼이 완성되기 전에는 문서와 Git으로 같은 절차를 따릅니다. ALF도 이 방식으로 개발합니다.

1. 제품 기록을 둘 비공개 저장소를 만듭니다. 제품 코드 저장소는 그대로 둡니다.
2. [정의 절차](docs/workflows/requirements-definition.md)에 따라 카테고리를 먼저 정하고 URS와 SyRS를 씁니다. ALF의 [URS](docs/requirements/URS.md)·[SyRS](docs/requirements/SyRS.md)·[추적 매트릭스](docs/requirements/traceability.md)를 양식으로 씁니다.
3. 승인된 SyRS를 구성요소에 할당한 [아키텍처 문서](docs/architecture/sc-07-system-architecture.md)를 쓰고, 구성요소마다 DEV를 Issue로 엽니다.
4. 구현 PR에는 DEV를 연결하고 [PR 템플릿](.github/pull_request_template.md)대로 SyVE·SyVA 결과를 남깁니다. 실패·결함·릴리즈 종료는 [제품 V-모델 워크플로](docs/workflows/lifecycle.md)를 따릅니다.
5. 승인은 사람이 합니다. 에이전트는 초안 작성, 구현, 증적 제출만 하고 자기 변경을 승인하거나 통과로 판정하지 않습니다.

### 아직 없는 것

로그인과 팀 공유, Git·CI 연동, DEV 후보 자동 생성과 DEV 점유, SyVE·SyVA 실행, 백업·내보내기, 배포, QA 환류. [URS](docs/requirements/URS.md)에 후속 범위로 정의되어 있습니다.

## 개발

ALF 자체 개발에도 같은 V-모델을 적용합니다.

[제품 명세](PROJECT_SPEC.md) · [URS](docs/requirements/URS.md) / [SyRS](docs/requirements/SyRS.md) · [개발 워크플로](docs/workflows/self-development.md) · [작업 기록](docs/records/README.md) · [개발 도구](tools/README.md)
