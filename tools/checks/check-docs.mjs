// ALF 문서 점검: 요구사항 ID·시나리오·추적·범위별(SC-07, SC-08) 할당·SyVE 연결, 상대 링크와 앵커, 공개 자료 금지 표기.
// 사용: node tools/checks/check-docs.mjs [저장소 경로]
// 비공개 금지어는 ALF_PRIVATE_MARKERS(쉼표 구분) 또는 저장소 루트의 .private-markers(한 줄에 하나, 커밋하지 않음)로 넘긴다.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

// URS: 카테고리, 유형, 수용 기준, 시나리오 포함
const urs = read('docs/requirements/URS.md');
const cats = read('docs/requirements/categories.md');
const uCats = [...cats.matchAll(/^\| (U-[A-Z]+) \|/gm)].map(m => m[1]);
const sCats = [...cats.matchAll(/^\| (S-[A-Z]+) \|/gm)].map(m => m[1]);
const lines = urs.split('\n');
const ursIds = [];
let cat = null;
lines.forEach((l, i) => {
  const c = l.match(/^### (U-[A-Z]+) /); if (c) cat = c[1];
  const m = l.match(/^#### (URS-\d{3}) /); if (!m) return;
  ursIds.push(m[1]);
  check(uCats.includes(cat), `${m[1]}: 카테고리 ${cat} 없음`);
  const block = lines.slice(i + 1, i + 6).join('\n');
  check(/\*\*(기능|품질\([^)]+\)|제약)\.\*\*/.test(block), `${m[1]}: 유형 누락`);
  check(/\*\*수용 기준:\*\*/.test(block), `${m[1]}: 수용 기준 누락`);
});
check(new Set(ursIds).size === ursIds.length, 'URS ID 중복');
const scenarios = Object.fromEntries(lines.filter(l => /^\| SC-\d+/.test(l)).map(r => [r.match(/SC-\d+/)[0], [...r.split('|')[3].matchAll(/URS-\d{3}/g)].map(x => x[0])]));
const inScenario = new Set(Object.values(scenarios).flat());
ursIds.forEach(id => check(inScenario.has(id), `${id}: 시나리오 미포함`));
[...inScenario].forEach(id => check(ursIds.includes(id), `시나리오의 ${id}: URS 없음`));

// SyRS: ID, 카테고리, 상위 URS
const syrs = read('docs/requirements/SyRS.md');
const rowsOf = s => s.split('\n').filter(l => /^\| SYRS-\d{3} /.test(l)).map(l => { const c = l.split('|').map(x => x.trim()); return { id: c[1], cat: c[2], parents: [...c[3].matchAll(/URS-\d{3}/g)].map(x => x[0]), verify: c[5] }; });
// 장 제목으로 범위를 나눈다: 첫 범위(SC-07), 두 번째 범위(SC-08), 후속 범위.
const syrsSections = syrs.split(/^## /m).slice(1);
const rowsIn = kw => rowsOf(syrsSections.filter(s => s.split('\n')[0].includes(kw)).join('\n'));
const first = rowsIn('첫 범위');
const second = rowsIn('두 번째 범위');
const later = rowsIn('후속 범위');
const all = [...first, ...second, ...later];
check(new Set(all.map(r => r.id)).size === all.length, 'SyRS ID 중복');
all.forEach(r => {
  check(sCats.includes(r.cat), `${r.id}: 카테고리 ${r.cat} 없음`);
  check(r.parents.length > 0, `${r.id}: 상위 URS 없음`);
  r.parents.forEach(p => check(ursIds.includes(p), `${r.id}: 상위 ${p} 없음`));
});

// 추적 매트릭스: URS당 한 행, 상위 관계와 양방향 일치
const trace = read('docs/requirements/traceability.md');
const noRef = s => s.replace(/SYRS-\d{3} \(참조 후보\)/g, '');
// 열은 머리글 이름으로 찾는다.
const trHead = (trace.split('\n').find(l => /^\| URS \|/.test(l)) || '').split('|').map(x => x.trim());
const trCol = name => trHead.findIndex(h => h.startsWith(name));
const [cFirst, cSecond, cLater] = [trCol('첫 범위'), trCol('두 번째 범위'), trCol('후속')];
check(cFirst > 0 && cLater > 0, '추적표 머리글: 첫 범위·후속 열 없음');
check(second.length === 0 || cSecond > 0, '추적표 머리글: 두 번째 범위 열 없음');
const idsIn = (c, i) => (i > 0 ? [...noRef(c[i] || '').matchAll(/SYRS-\d{3}/g)].map(x => x[0]) : []);
const trRows = trace.split('\n').filter(l => /^\| URS-\d{3} /.test(l)).map(l => { const c = l.split('|').map(x => x.trim()); return { id: c[1], first: idsIn(c, cFirst), second: idsIn(c, cSecond), later: idsIn(c, cLater) }; });
check(trRows.length === ursIds.length && new Set(trRows.map(r => r.id)).size === ursIds.length, `추적표 행 ${trRows.length}개, URS ${ursIds.length}개`);
trRows.forEach(r => {
  r.first.forEach(s => { check(first.some(x => x.id === s), `추적 ${r.id}: ${s}는 첫 범위 SyRS가 아님`); check(all.find(x => x.id === s)?.parents.includes(r.id), `추적 ${r.id}: ${s}의 상위가 아님`); });
  r.second.forEach(s => { check(second.some(x => x.id === s), `추적 ${r.id}: ${s}는 두 번째 범위 SyRS가 아님`); check(all.find(x => x.id === s)?.parents.includes(r.id), `추적 ${r.id}: ${s}의 상위가 아님`); });
  r.later.forEach(s => { check(later.some(x => x.id === s), `추적 ${r.id}: ${s}는 후속 SyRS가 아님`); check(all.find(x => x.id === s)?.parents.includes(r.id), `추적 ${r.id}: ${s}의 상위가 아님`); });
});
all.forEach(s => s.parents.forEach(p => { const row = trRows.find(r => r.id === p); check(row && [...row.first, ...row.second, ...row.later].includes(s.id), `${s.id}: 추적표 ${p} 행에 없음`); }));

// SyAD: 범위별 SyRS의 구성요소 할당과 SyVE 케이스(SC-07, SC-08)
const arch = read('docs/architecture/sc-07-system-architecture.md');
const comps = [...arch.matchAll(/^\| (C-[A-Z]+) \|/gm)].map(m => m[1]);
const alloc = ((arch.split(/^## 4\./m)[1] || '').split(/^## 5\./m)[0]).split('\n').filter(l => /^\| SYRS-/.test(l)).map(l => { const c = l.split('|').map(x => x.trim()); return { id: c[1], owner: c[2], v: c[4] }; });
const casesOf = f => fs.existsSync(path.join(root, f)) ? read(f).split(/^## /m).slice(1).filter(s => /^V-\d\d/.test(s)).map(s => ({ v: s.slice(0, 4), targets: [...(s.match(/\*\*대상:\*\*[^\n]*/)?.[0] ?? '').matchAll(/SYRS-\d{3}/g)].map(x => x[0]) })) : [];
const scopes = [['SC-07', first, casesOf('docs/verification/SC-07-SyVE.md')], ['SC-08', second, casesOf('docs/verification/SC-08-SyVE.md')]];
const cases = scopes.flatMap(([, , c]) => c);
check(new Set(cases.map(c => c.v)).size === cases.length, 'SyVE 케이스 번호 중복');
for (const [sc, rows, scCases] of scopes) rows.forEach(s => {
  const a = alloc.find(x => x.id === s.id);
  check(a, `${s.id}: 구성요소 할당 없음`);
  check(!a || comps.includes(a.owner), `${s.id}: 담당 ${a?.owner} 없음`);
  const c = scCases.find(x => x.targets.includes(s.id));
  check(c, `${s.id}: ${sc} SyVE 케이스 없음`);
  check(!c || (s.verify.includes(c.v) && a?.v === c.v), `${s.id}: SyVE 번호 불일치`);
});
alloc.forEach(a => check([...first, ...second].some(s => s.id === a.id), `할당표 ${a.id}: 첫·두 번째 범위 SyRS가 아님`));
cases.forEach(c => c.targets.forEach(t => check([...first, ...second].some(s => s.id === t), `${c.v}: 대상 ${t}가 범위 SyRS가 아님`)));

// 파일 목록
const files = [];
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['.git', 'node_modules'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
walk(root);

// 상대 링크와 앵커 (GitHub 방식 slug)
const slug = t => t.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
const anchorCache = new Map();
const anchors = p => {
  if (anchorCache.has(p)) return anchorCache.get(p);
  const seen = {}; const out = new Set(); let code = false;
  for (const l of fs.readFileSync(p, 'utf8').split('\n')) {
    if (/^```/.test(l)) code = !code;
    const m = !code && l.match(/^#{1,6} (.+)$/); if (!m) continue;
    let s = slug(m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, ''));
    if (s in seen) s = `${s}-${++seen[s]}`; else seen[s] = 0;
    out.add(s);
  }
  anchorCache.set(p, out); return out;
};
let links = 0;
for (const p of files.filter(f => f.endsWith('.md'))) {
  const text = fs.readFileSync(p, 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    links++;
    const [file, anchor] = href.split('#');
    const target = file ? path.resolve(path.dirname(p), decodeURI(file)) : p;
    if (!fs.existsSync(target)) { errors.push(`링크 없음: ${path.relative(root, p)} -> ${href}`); continue; }
    if (anchor && target.endsWith('.md') && !anchors(target).has(decodeURI(anchor))) errors.push(`앵커 없음: ${path.relative(root, p)} -> ${href}`);
  }
}

// 공개 자료 금지 표기
const markerFile = path.join(root, '.private-markers');
const privateMarkers = [...(process.env.ALF_PRIVATE_MARKERS || '').split(','), ...(fs.existsSync(markerFile) ? fs.readFileSync(markerFile, 'utf8').split('\n') : [])].map(s => s.trim()).filter(Boolean);
const banned = [
  ['개인 절대 경로', /\/Users\/[^/\s]+\/|[A-Z]:\\Users\\/],
  ['채팅 공유 링크', /chatgpt\.com\/(c|share)\//i],
  ['개인 키', /BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/],
  ['토큰', /github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{20,}/],
  ...privateMarkers.map((m, i) => [`비공개 표기 #${i + 1}`, new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')]),
];
const textFile = /\.(md|mjs|cjs|js|json|html|css|svg|ya?ml|txt)$|(^|\/)\.gitignore$/;
let scanned = 0;
for (const p of files) {
  const rel = path.relative(root, p);
  if (!textFile.test(rel) || rel.startsWith('tools/checks/') || rel === '.private-markers') continue;
  scanned++;
  const text = fs.readFileSync(p, 'utf8');
  for (const [name, re] of banned) if (re.test(text)) errors.push(`${name}: ${rel}`);
  if (rel.endsWith('.md') && text.includes('\u2014')) errors.push(`em dash: ${rel}`);
}

console.log(`URS ${ursIds.length}, 시나리오 ${Object.keys(scenarios).length}, SyRS ${all.length}(첫 범위 ${first.length}, 두 번째 범위 ${second.length}), 할당 ${alloc.length}, SyVE 케이스 ${cases.length}, 상대 링크 ${links}, 공개 점검 파일 ${scanned}, 비공개 표기 ${privateMarkers.length}개`);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; } else console.log('통과');
