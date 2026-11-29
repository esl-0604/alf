// README의 Continuous V-Model 그림(docs/diagrams/continuous-v-model.{en,ko}.svg)을 다시 만든다.
// 사용: node tools/diagrams/render-v-model.cjs
const fs=require('node:fs');
const path=require('node:path');
const t={
  en:{title:'Continuous V-Model: development and QA feedback',desc:'Define URS and SyRS categories, then author each specification. An approved SyRS revision starts a development ticket; code, tests and pull requests stay in Git. CI supplies test evidence and the staging artifact. Production uses the same approved artifact. QA tickets are triaged as defects, requirement changes, or no product change. Defects reuse the approved SyRS, requirement changes return to URS or SyRS, and the original QA ticket closes after the deployed fix is confirmed.',h1:'01  Requirements, implementation and V&V',h2:'02  QA triage and the next cycle',urs:['URS','1. Define user categories','2. Write needs + acceptance'],syrs:['SyRS','1. Define responsibility areas','2. Write linked, testable specs'],dev:['Development ticket','Approved SyRS revision','Scope + verification plan'],git:['Development repo','Implement code and tests','Link branch · PR · commit'],ci:['CI/CD build','Commit → artifact digest','Collect test evidence'],stage:['Staging','Deploy the candidate artifact'],ve:['SyVE','Verify the SyRS','Against code + test evidence'],va:['SyVA','Validate the URS','On the staging artifact'],release:['Production release','V&V passed · same artifact'],qa:['QA ticket','Env · release · evidence'],drift:['Untracked Git changes','Reconciliation review'],triage:['Impact review','Choose a disposition'],bug:['Defect','Use the approved SyRS','Open a new DEV'],change:['Requirement change','Revise URS and/or SyRS','Approve, then open DEV'],none:['No product change','Ops action or duplicate','Record why; no DEV'],close:['Close the original QA ticket','For a fix: link the deployed release and confirm resolution.'],issue:'Issue found',alt:'V-model with two-stage URS and SyRS authoring, an approved SyRS leading to a development ticket and Git implementation, and QA tickets returning to a new cycle through impact review.'},
  ko:{title:'Continuous V-Model: 개발과 QA 환류',desc:'URS와 SyRS 각각의 카테고리를 정의하고 명세를 작성합니다. 승인된 SyRS에서 개발 티켓을 열고 외부 Git에서 구현합니다. CI 결과로 검증하고 스테이징 산출물에서 검수한 뒤 동일 산출물을 운영에 릴리즈합니다. 운영 QA 티켓은 결함·요구사항 변경·제품 변경 없음으로 나누어 처리합니다. 결함은 승인된 SyRS를 사용하고, 요구사항 변경은 영향받는 URS 또는 SyRS로 돌아갑니다. 수정 배포 후 반영 여부를 확인하고 기존 QA 티켓을 종결합니다.',h1:'01  요구사항 정의 · 실제 구현 · 검증',h2:'02  QA 영향 판단 · 다음 변경 주기',urs:['URS','1. 사용자 업무 카테고리 정의','2. 사용자 요구·수용 기준 작성'],syrs:['SyRS','1. 시스템 책임 카테고리 정의','2. 상위 URS·검증 방법 명시'],dev:['개발 티켓 (DEV)','승인된 SyRS 개정','구현 범위 · 검증 계획'],git:['개발 저장소','코드·테스트 구현','브랜치 · PR · 커밋 연결'],ci:['CI/CD 빌드','커밋 SHA → 산출물 digest','테스트 증적 수집'],stage:['스테이징','후보 산출물 배포'],ve:['SyVE','시스템 요구사항 검증','코드·테스트 증적 기준'],va:['SyVA','사용자 요구사항 검수','스테이징 산출물 기준'],release:['운영 릴리즈','V&V 통과 · 동일 산출물'],qa:['QA 티켓','환경 · 릴리즈 · 근거'],drift:['미등록 Git 변경','정합성 검토'],triage:['영향 분석','후속 조치 결정'],bug:['기존 명세 위반','기존 승인 SyRS 참조','새 개발 티켓 발행'],change:['요구사항 변경','영향받는 URS / SyRS 개정','승인 후 개발 티켓 발행'],none:['제품 변경 없음','운영 조치 · 중복 · 영향 없음','처분 근거 기록'],close:['기존 QA 티켓 종결','수정 건: 실제 반영 릴리즈를 연결하고 해결 여부 확인'],issue:'이슈 발견',alt:'URS와 SyRS의 두 단계, 승인 SyRS에서 개발 티켓과 Git 구현으로 이어지는 흐름, 운영 QA 티켓이 영향 분석을 거쳐 다음 V-모델로 돌아가는 흐름.'}
};
function esc(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
for(const [lang,c] of Object.entries(t)){
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 809" width="720" height="809" role="img" aria-labelledby="title desc" xml:lang="${lang}">
  <title id="title">${esc(c.title)}</title>
  <desc id="desc">${esc(c.desc)}</desc>
  <defs>
    <marker id="forward" markerWidth="8" markerHeight="8" refX="6.7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1l6 3l-6 3z" fill="#305f91"/></marker>
    <marker id="return" markerWidth="8" markerHeight="8" refX="6.7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1l6 3l-6 3z" fill="#9a5627"/></marker>
  </defs>
  <style>
    text{font-family:system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif;fill:#17314b}
    .section{font-size:17px;font-weight:740;fill:#234e77}.qa-section{fill:#8f4b24}
    .major{font-size:18px;font-weight:740}.minor{font-size:15px;fill:#405670}.qa-text{fill:#72411f}
    .box{fill:#fff;stroke:#cad8e6}.evidence{fill:#ecf5fc;stroke:#b9d2e8}.devbox{fill:#e6f0fb;stroke:#a6bed9}
    .qabox{fill:#fff;stroke:#e5cdbb}.keyqa{fill:#fbefe4;stroke:#d9966b}
    .action,.feedback,.pair,.returnline,.scm{fill:none;stroke-linecap:round;stroke-linejoin:round}
    .action{stroke:#305f91;stroke-width:2;marker-end:url(#forward)}.pair{stroke:#829bb4;stroke-width:1.6;stroke-dasharray:4 5}
    .feedback,.returnline,.scm{stroke:#9a5627;stroke-width:1.9;marker-end:url(#return)}.returnline,.scm{stroke-dasharray:5 5}
  </style>
  <rect width="720" height="809" rx="14" fill="#f7fafc"/>
  <rect x="20" y="508" width="680" height="294" rx="10" fill="#fcf6f0" stroke="#eddfd3"/>
`;
  const st=(x,y,cls,txt)=>`  <text x="${x}" y="${y}" class="${cls}">${esc(txt)}</text>\n`;
  const card=(x,y,w,h,txt,cls='box')=>`  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${cls}"/>\n`+st(x+14,y+24,'major',txt[0])+txt.slice(1).map((a,i)=>st(x+14,y+45+17*i,'minor',a)).join('');
  const arrow=(cls,d)=>`  <path class="${cls}" d="${d}"/>\n`;
  svg+=st(38,34,'section',c.h1)+st(38,536,'section qa-section',c.h2);
  for(const [cls,d] of [
    ['pair','M283 96H433'],['pair','M307 182H411'],
    ['action','M159 130l23 15'],['action','M183 216l23 15'],['action','M208 302l27 15'],
    ['action','M357 354H386'],['action','M500 321v-19'],['action','M388 366h-17V194h37'],
    ['action','M531 149l22-17'],['action','M626 266h60V110h-15'],
    ['action','M669 76h26v361h-25'],['action','M554 464v79'],
    ['scm','M210 388v18'],['feedback','M286 435h38v111'],['feedback','M449 574h-22'],
    ['feedback','M335 603v19H135v15'],['feedback','M335 622h24v15'],['feedback','M359 622h224v15'],
    ['returnline','M31 672H16V271h78'],
    ['returnline','M360 720v11H9V101h38'],['returnline','M9 183h62'],
    ['feedback','M669 452h39v311h-26'],['feedback','M583 721v23']
  ])svg+=arrow(cls,d);
  svg+=card(49,62,234,68,c.urs)+card(73,148,234,68,c.syrs)+card(97,234,225,68,c.dev,'devbox');
  svg+=card(433,62,236,68,c.va,'evidence')+card(411,148,236,68,c.ve,'evidence')+card(400,239,226,56,c.stage,'evidence');
  svg+=card(125,320,232,68,c.git)+card(389,320,222,68,c.ci);
  svg+=card(450,408,219,56,c.release)+card(51,408,235,56,c.drift);
  svg+=card(450,546,219,57,c.qa,'keyqa')+card(242,546,181,57,c.triage,'qabox');
  svg+=card(31,639,208,80,c.bug,'qabox')+card(255,639,208,80,c.change,'qabox')+card(479,639,210,80,c.none,'qabox');
  svg+=st(567,499,'minor',c.issue);
  svg+=card(31,746,649,55,c.close,'qabox');
  fs.writeFileSync(path.join(__dirname,'..','..','docs','diagrams',`continuous-v-model.${lang}.svg`),svg+'</svg>\n');
}
