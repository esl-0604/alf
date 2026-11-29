// template.html에 검토 PR #2(URS)·#3(SyRS)·#4(아키텍처)의 스냅숏을 넣어 alf-dev-workspace.html을 만든다.
// 사용: PR 브랜치를 fetch한 클론에서 node tools/dev-workspace/build.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const here=__dirname,repo=path.resolve(here,'..','..');const git=(...a)=>execFileSync('git',['-C',repo,...a],{encoding:'utf8'});
const api=async n=>{const r=await fetch(`https://api.github.com/repos/esl-0604/alf/pulls/${n}`,{signal:AbortSignal.timeout(8500)});assert(r.ok,`PR ${n} fetch failed: ${r.status}`);return r.json();};
const docs=(x,names)=>Object.fromEntries(Object.entries(names).map(([k,f])=>[k,git('show',`${x.head.sha}:${f}`)]));
const commits=x=>git('log','--reverse','--format=%H%x09%cI%x09%s',`${x.base.sha}..${x.head.sha}`).trim().split('\n').filter(Boolean).map(l=>{const [sha,date,...t]=l.split('\t');return {sha,date,title:t.join('\t')};});
const pr=x=>({state:x.state,merged:x.merged,sha:x.head.sha,head:x.head.ref,updated:x.updated_at,number:x.number});
(async()=>{const [u,s,a]=await Promise.all([2,3,4].map(api));assert.equal(a.base.sha,s.head.sha);assert.equal(s.base.sha,u.head.sha);assert([u,s,a].every(x=>x.state==='open'&&!x.merged));
const layerU=docs(u,{urs:'docs/requirements/URS.md',trace:'docs/requirements/traceability.md'});
const layerS=docs(s,{syrs:'docs/requirements/SyRS.md'});
const layerA=docs(a,{arch:'docs/architecture/sc-07-system-architecture.md'});
assert.equal((layerU.urs.match(/^#### URS-/gm)||[]).length,26);assert.equal((layerS.syrs.match(/^\| SYRS-\d+.*\| \[V-\d+\]/gm)||[]).length,11);assert.equal((layerA.arch.match(/^\| C-[A-Z]+ \|/gm)||[]).length,6);assert.equal((layerA.arch.match(/^\| SYRS-\d+ \|/gm)||[]).length,11);
const boot={pr:pr(u),docs:layerU,systems:{pr:pr(s),docs:layerS,commits:commits(s)},architecture:{pr:pr(a),docs:layerA,commits:commits(a)},commits:commits(u),fetchedAt:new Date().toISOString()};
const h=fs.readFileSync(path.join(here,'template.html'),'utf8').replace('__SNAPSHOT_JSON__',()=>JSON.stringify(boot).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029'));new (require('node:vm').Script)(h.match(/<script>\n([\s\S]*?)<\/script>/)[1]);const out=path.join(here,'alf-dev-workspace.html');fs.writeFileSync(out+'.new',h);fs.renameSync(out+'.new',out);console.log({prs:[u.html_url,s.html_url,a.html_url],bytes:Buffer.byteLength(h),commits:boot.commits.length+boot.systems.commits.length+boot.architecture.commits.length});})().catch(e=>{console.error(e.message);process.exitCode=1;});
