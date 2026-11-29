# 개발 도구

ALF 자체 개발에 쓰는 보조 도구다. 제품 기능이 아니다. Node.js 22 이상에서 외부 패키지 없이 실행한다.

| 도구 | 용도 | 실행 |
| --- | --- | --- |
| [dev-workspace](dev-workspace/README.md) | 검토 PR의 URS·SyRS·아키텍처 진행 상황을 보는 웹 화면 | `node tools/dev-workspace/serve.cjs` |
| [render-v-model.cjs](diagrams/render-v-model.cjs) | README의 Continuous V-Model SVG 생성 | `node tools/diagrams/render-v-model.cjs` |
| [check-docs.mjs](checks/check-docs.mjs) | 요구사항 ID·추적·할당·링크와 공개 자료 점검 | `node tools/checks/check-docs.mjs` |
