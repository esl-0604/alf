# 플랫폼 아키텍처 초안

```text
사람 (Web)          에이전트 (MCP/API)
      └────────────┬────────────┘
                 API
          인증 · 정책 · 감사
             업무 명령 처리
  요구사항 · 아키텍처 · 추적 · 워크플로 · 증적 · 결함
        ├─ Lifecycle DB + 증적 참조
        └─ Worker: 발견 · 정합성 · 알림
           ├─ GitHub/GitLab provider
           └─ CI/CD · Artifact Registry · Monitoring · QA 채널
```

플랫폼이 제품 요구사항·기준선·작업·검증 증적·결함·감사 기록의 원본을 관리한다. Git은 코드·테스트 코드·브랜치·커밋·PR, 레지스트리는 산출물, 모니터링 도구는 관측 지표의 원본이다. 사람과 에이전트는 같은 업무 명령을 사용하며 에이전트에 직접 DB 쓰기 권한을 주지 않는다. 외부 변경 수집과 플랫폼 데이터 승인은 별개다.

새 제품은 제품 정의와 요구사항부터, 기존 제품은 `Connect → Discover → Model → Reconstruct → Baseline → Govern`으로 시작한다. 역분석은 읽기 전용이며 승인 전에는 제안이다. Webhook과 주기/수동 스캔을 병행하고 외부 이벤트는 중복 제거한다. 스캔 오류는 성공으로 처리하지 않는다. GitHub를 첫 어댑터로 검증하고 GitLab 등은 동일 의미의 인터페이스로 확장한다.

## Branch Role Mapping

기본 역할은 Reference, Development, Integration, Validation, Release Candidate, Maintenance, Hotfix, Unmanaged다. 하나의 실제 이름에 역할을 매핑하고 정책(발견, 감시, 추적, 정합성, 검증, 검수 대상 추적, 게이트, 알림)을 별도로 지정한다. 설정은 플랫폼 DB에 저장한다. 명시 매핑 및 패턴을 지원하며 충돌 해결 우선순위는 Phase 1 결정 사항이다.

| Git 변경 | 플랫폼 반응 |
| --- | --- |
| 새 브랜치 | 자동 발견 후 패턴 매핑 또는 미분류 상태 |
| 코드 변경 | 대상 정책에 따른 분석 |
| 이름 변경 | 기존 매핑 재연결 검토 |
| 삭제 | 비활성화 및 과거 기록 보존 |
| 기본 브랜치 변경 | Reference 재검토 알림, 자동 변경 없음 |
| force-push | 영향받는 증적 재평가 |
| 미분류 브랜치의 PR | 대상 브랜치 정책에 따라 평가 |

**Source–Artifact–Deployment**를 구분한다. 소스는 브랜치·커밋, 산출물은 CI의 물리 결과 및 digest, 환경은 실행 목적지다. 동일 산출물의 검수·운영 승격을 추적하며 `Reference` 역할로부터 운영 배포를 추정하지 않는다. 필수 병합 검사와 환경 게이트는 외부 관리자 설정이 필요한 선택 기능이다.
