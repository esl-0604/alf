# ALF 개발 워크스페이스

ALF 자체 개발의 진행(URS → SyRS → 시스템 아키텍처 → DEV)을 보는 개발용 웹 화면이다. GitHub 검토 PR과 커밋을 읽어 단계별 상태, 승인 대기·차단 사유, 다음 검토 항목을 표시한다. 제품 기능이나 공식 승인 도구가 아니며, "내 검토" 표시는 브라우저에만 저장된다.

![개발 워크스페이스](../../docs/records/images/alf-development-workspace.png)

- **실행:** `node tools/dev-workspace/serve.cjs` 후 `http://127.0.0.1:8843/alf-dev-workspace.html`을 연다. [HTML 파일](alf-dev-workspace.html)을 브라우저로 바로 열어도 된다.
- **다시 만들기:** PR 브랜치를 fetch한 클론에서 `node tools/dev-workspace/build.cjs`. [template.html](template.html)에 PR #2·#3·#4의 문서와 커밋 스냅숏을 넣는다.
- **현재 범위:** 2026-11-29에 만든 HTML은 PR #2(URS v0.4), #3(SyRS v0.3), #4(아키텍처 v0.1)를 보여 준다. 화면이 열려 있으면 이 세 PR을 GitHub API로 다시 읽지만, PR #5 데모와 PR #6(URS v0.5, SyRS v0.4)은 표시하지 않는다. 세 PR은 2026-11-29에 병합되었다. 빌드 스크립트는 열린 PR을 전제로 해 지금은 실행되지 않으며 당시 만든 방식을 보존하는 용도로 남긴다.
