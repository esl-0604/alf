import { createHash, randomUUID } from 'node:crypto';
import { initialDrafts } from './seed.mjs';

export const STAGES = ['urs', 'syrs', 'arch'];
const labels = { urs: 'URS', syrs: 'SyRS', arch: '아키텍처' };
const stageIds = { urs: 'URS', syrs: 'SYRS', arch: 'ARCH' };
export const actors = [
  { id: 'owner', label: '제품 책임자', type: 'human' },
  { id: 'editor', label: '작성자', type: 'human' },
  { id: 'agent', label: '에이전트', type: 'agent' },
  { id: 'viewer', label: '열람자', type: 'human' },
];
export class DemoError extends Error {
  constructor(status, code, message, issues = []) { super(message); Object.assign(this, { status, code, issues }); }
}
const issue = (code, field, message) => ({ code, field, message });
// Korean object particle: 을 after a final consonant, otherwise 를. Latin-final labels such as ID read with a vowel.
const obj = w => { const n = w.charCodeAt(w.length - 1) - 0xAC00; return w + (n >= 0 && n <= 11171 && n % 28 ? '을' : '를'); };
const invalid = (field, message) => { throw new DemoError(400, 'INVALID_INPUT', message, [issue('INVALID_INPUT', field, message)]); };
const conflict = (code, field, message) => { throw new DemoError(409, code, message, [issue(code, field, message)]); };

export function actorFor(id, action) {
  const actor = actors.find(a => a.id === id);
  if (!actor) throw new DemoError(403, 'FORBIDDEN', '알 수 없는 데모 사용자입니다.');
  if (actor.id === 'viewer' || (['approve', 'issue'].includes(action) && actor.id !== 'owner')) {
    const msg = actor.type === 'agent' && action === 'approve' ? '에이전트는 초안을 작성할 수 있지만 승인할 수 없습니다.' : '이 데모 사용자에게 해당 작업 권한이 없습니다.';
    throw new DemoError(403, 'FORBIDDEN', msg, [issue('FORBIDDEN', 'actor', msg)]);
  }
  return actor;
}

const fields = (value, k) => {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(k, '올바른 입력 객체가 필요합니다.');
  return value;
};
function text(o, k, limit = 2000) {
  const v = o[k];
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string' || v.length > limit) invalid(k, `${k}는 ${limit}자 이하의 문자열이어야 합니다.`);
  return v.trim();
}
function list(o, k, cb) {
  const v = o[k];
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 48) invalid(k, `${k}는 최대 48개 항목입니다.`);
  return v.map(cb);
}
const uid = (o, k = 'id') => {
  const id = text(o, k, 44);
  if (id && !/^[a-z0-9][a-z0-9._-]*$/i.test(id)) invalid(k, 'ID에는 영문·숫자·점·밑줄·하이픈만 허용됩니다.');
  return id;
};
const links = (o, k) => list(o, k, v => uid({ id: v })).filter(Boolean);
const pick = (o, keys, max = 2000) => Object.fromEntries(keys.map(k => [k, text(o, k, max)]));
const draftRow = (r, kind) => {
  const q = fields(r, 'item');
  return { id: uid(q), ...pick(q, ['title'], 160), category: uid(q, 'category'), ...(kind === 'urs' ? pick(q, ['context', 'outcome', 'acceptance']) : { ursIds: links(q, 'ursIds'), ...pick(q, ['condition', 'behavior', 'method']) }) };
};
const cats = o => list(o, 'categories', raw => { const c = fields(raw, 'category'); return { id: uid(c), name: text(c, 'name', 120) }; });
function normalize(stage, raw) {
  const o = fields(raw, stage);
  if (stage === 'arch') return { syrsRef: text(o, 'syrsRef', 110), boundary: text(o, 'boundary'), components: list(o, 'components', raw => {
    const c = fields(raw, 'component'); return { id: uid(c), name: text(c, 'name', 160), ...pick(c, ['responsibility', 'interfaces']), syrsIds: links(c, 'syrsIds') };
  }) };
  return {
    ...(stage === 'urs' ? pick(o, ['purpose', 'users', 'scenario']) : { ursRef: text(o, 'ursRef', 110) }),
    categories: cats(o), items: list(o, 'items', r => draftRow(r, stage)),
  };
}
function normalizeDev(raw) {
  const d = fields(raw, 'dev');
  return { title: text(d, 'title', 160), ...pick(d, ['purpose', 'boundary', 'done', 'method']), syrsRef: text(d, 'syrsRef', 110), archRef: text(d, 'archRef', 110), syrsIds: [...new Set(links(d, 'syrsIds'))].sort(), componentIds: [...new Set(links(d, 'componentIds'))].sort() };
}

export function projectRecord({ name, sample, id = randomUUID(), actor }) {
  const trimmed = text({ name }, 'name', 100);
  if (!trimmed) invalid('name', '제품 이름을 입력하세요.');
  if (sample !== undefined && typeof sample !== 'boolean') invalid('sample', '샘플 사용 여부는 참 또는 거짓입니다.');
  const seed = initialDrafts(sample === true);
  return { id, name: trimmed, scope: 'SC-07', epoch: 0,
    drafts: Object.fromEntries(STAGES.map(key => [key, { version: 1, data: seed[key], updatedBy: actor.id }])),
    current: { urs: null, syrs: null, arch: null }, approvals: { urs: [], syrs: [], arch: [] }, tickets: [], requests: [],
  };
}

function revision(p, stage, id = p.current[stage]) { return p.approvals[stage].find(r => r.id === id); }
function effectiveState(p) {
  const u = revision(p, 'urs'), s = revision(p, 'syrs'), a = revision(p, 'arch');
  const urs = !!u, syrs = !!(u && s && s.data.ursRef === u.id);
  return { urs, syrs, arch: !!(syrs && a && a.data.syrsRef === s.id) };
}
function required(o, k, label, prefix, out, code = 'MISSING_FIELDS') {
  if (!o[k]) out.push(issue(code, prefix ? `${prefix}.${k}` : k, `${obj(label)} 입력하세요.`));
}
function indexRows(rows, key, info, out) {
  const ids = new Set();
  if (!rows.length) out.push(issue('MISSING_FIELDS', key, `${obj(info)} 하나 이상 추가하세요.`));
  rows.forEach((r, i) => {
    if (!r.id) required(r, 'id', 'ID', `${key}.${i}`, out);
    else if (ids.has(r.id)) out.push(issue('DUPLICATE_ID', `${key}.${i}.id`, `${r.id} ID가 중복됐습니다.`));
    else ids.add(r.id);
  });
  return ids;
}
function inspectDraft(p, stage, eff = effectiveState(p)) {
  const d = p.drafts[stage].data, errors = [];
  if (stage !== 'arch') {
    if (stage === 'urs') for (const [k, title] of [['purpose','제품 목적'],['users','주요 사용자'],['scenario','대표 시나리오']]) required(d, k, title, '', errors);
    const ids = indexRows(d.categories, 'categories', '카테고리', errors);
    indexRows(d.items, 'items', `${labels[stage]} 요구사항`, errors);
    d.categories.forEach((r,i) => required(r, 'name', '카테고리 이름', `categories.${i}`, errors));
    d.items.forEach((r,i) => {
      const base = `items.${i}`;
      required(r,'title','요구사항 제목',base,errors);
      if (!ids.has(r.category)) errors.push(issue('INVALID_CATEGORY', `${base}.category`, `${r.id || i+1}의 같은 명세 내 주 카테고리를 선택하세요.`));
      for (const [key,title] of stage === 'urs' ? [['context','사용 상황'],['outcome','사용자 결과'],['acceptance','수용 기준']] : [['condition','조건'],['behavior','시스템 동작'],['method','검증 방법']]) required(r,key,title,base,errors);
    });
    if (stage === 'syrs') {
      if (!eff.urs) errors.push(issue('PREREQUISITE', 'ursRef', '먼저 URS를 승인해야 합니다.'));
      if (eff.urs && d.ursRef !== p.current.urs) errors.push(issue('REVISION_MISMATCH', 'ursRef', '현재 승인된 URS 개정을 연결하세요.'));
      if (eff.urs && d.ursRef === p.current.urs) {
        const valid = new Set(revision(p,'urs').data.items.map(i=>i.id)), seen = new Set();
        d.items.forEach((r,i) => {
          if (!r.ursIds.length) errors.push(issue('MISSING_COVERAGE', `items.${i}.ursIds`, `${r.id || i+1}에 상위 URS가 없습니다.`));
          for(const id of r.ursIds) {
            if (valid.has(id)) seen.add(id);
            else errors.push(issue('INVALID_REFERENCE', `items.${i}.ursIds`, `${id}는 해당 승인 URS에 없습니다.`));
          }
        });
        for (const id of valid) if (!seen.has(id)) errors.push(issue('MISSING_COVERAGE', 'items', `${id}를 충족하는 SyRS가 없습니다.`));
      }
    }
  } else {
    required(d,'boundary','시스템 경계','',errors);
    indexRows(d.components,'components','논리 구성요소',errors);
    d.components.forEach((r,i)=>{ for(const [k,title] of [['name','구성요소 이름'],['responsibility','책임'],['interfaces','인터페이스']]) required(r,k,title,`components.${i}`,errors); });
    if (!eff.syrs) errors.push(issue('PREREQUISITE', 'syrsRef', '현재 URS에 맞는 승인 SyRS가 필요합니다.'));
    if (eff.syrs && d.syrsRef !== p.current.syrs) errors.push(issue('REVISION_MISMATCH', 'syrsRef', '현재 승인된 SyRS 개정을 연결하세요.'));
    if (eff.syrs && d.syrsRef === p.current.syrs) {
      const valid = new Set(revision(p,'syrs').data.items.map(i=>i.id)), seen = new Set();
      d.components.forEach((r,i)=>{
        if(!r.syrsIds.length) errors.push(issue('UNALLOCATED_COMPONENT', `components.${i}.syrsIds`, `${r.id || i+1}에 할당된 SyRS가 없습니다.`));
        for(const id of r.syrsIds) {
          if(valid.has(id)) seen.add(id);
          else errors.push(issue('INVALID_REFERENCE', `components.${i}.syrsIds`, `${id}는 해당 승인 SyRS에 없습니다.`));
        }
      });
      for(const id of valid) if(!seen.has(id)) errors.push(issue('MISSING_COVERAGE','components',`${id}를 맡는 구성요소가 없습니다.`));
    }
  }
  return errors;
}
function devGate(p, eff = effectiveState(p)) {
  if (!eff.syrs) return [issue('PREREQUISITE','syrsRef','현재 URS에 맞는 승인 SyRS가 필요합니다.')];
  if (!p.current.arch) return [issue('PREREQUISITE','archRef','아키텍처를 먼저 승인해야 합니다.')];
  if (!eff.arch) return [issue('REVISION_MISMATCH','archRef','이 아키텍처의 근거가 현재 승인 SyRS와 다릅니다. 현재 개정으로 아키텍처를 다시 승인하세요.')];
  return [];
}
function inspectTicket(p,d) {
  const out = devGate(p);
  for(const [k,title] of [['title','제목'],['purpose','목적'],['boundary','작업 범위'],['done','완료 기준'],['method','검증 방법']]) required(d,k,title,'',out,'MISSING_DEV_FIELDS');
  if (!d.syrsIds.length) out.push(issue('MISSING_DEV_FIELDS','syrsIds','대상 SyRS를 하나 이상 선택하세요.'));
  if (!d.componentIds.length) out.push(issue('MISSING_DEV_FIELDS','componentIds','대상 구성요소를 하나 이상 선택하세요.'));
  if(d.syrsRef !== p.current.syrs || d.archRef !== p.current.arch) out.push(issue('REVISION_MISMATCH','archRef','티켓의 SyRS·아키텍처 근거는 현재 승인 개정과 일치해야 합니다.'));
  if(out.length) return out;
  const sys = revision(p,'syrs').data.items, cs = revision(p,'arch').data.components;
  for(const id of d.syrsIds) if(!sys.some(r=>r.id===id)||!cs.some(c=>d.componentIds.includes(c.id)&&c.syrsIds.includes(id))) out.push(issue('UNALLOCATED_COMPONENT','syrsIds',`${id}에 선택된 유효한 구성요소가 없습니다.`));
  for(const id of d.componentIds) if(!cs.some(c=>c.id===id&&c.syrsIds.some(x=>d.syrsIds.includes(x)))) out.push(issue('UNALLOCATED_COMPONENT','componentIds',`${id}는 선택한 SyRS에 할당되지 않았습니다.`));
  return out;
}

const blocked = errors => { if(errors.length) throw new DemoError(409, errors[0].code, errors[0].message, errors); };
function epochMatches(p,n) {
  if (!Number.isSafeInteger(n) || n !== p.epoch) conflict('STALE_BASELINE','epoch','이 화면 이후 기준선이 바뀌었습니다. 현재 적용 개정을 확인하세요.');
}
export const auditEvent = (actor, action, target, reason, before, after) => ({ id: randomUUID(), at: new Date().toISOString(), actor: actor.id, action, target, reason, outcome: 'success', before, after });

export function execute(p, command) {
  const c = fields(command, 'command'), action = text(c,'action',30);
  if(!['save','approve','issue'].includes(action)) invalid('action','지원하지 않는 명령입니다.');
  const actor = actorFor(c.actor,action);
  if(action==='save' || action==='approve') {
    const stage = text(c,'stage',20);
    if(!STAGES.includes(stage)) invalid('stage','잘못된 명세 단계입니다.');
    const draft = p.drafts[stage];
    if(!Number.isSafeInteger(c.version)||c.version!==draft.version) conflict('STALE_DRAFT','version','다른 곳에서 초안이 바뀌었습니다. 다시 불러와 비교하세요.');
    if(action==='save') {
      if(c.data===undefined) invalid('data','저장할 초안 데이터를 입력하세요.');
      const old = draft.version;
      p.drafts[stage]={version:old+1,data:normalize(stage,c.data),updatedBy:actor.id};
      return { event: auditEvent(actor,action,stage,'초안을 저장했습니다.',old,p.drafts[stage].version) };
    }
    epochMatches(p,c.epoch);
    const reason=text(c,'reason',400);
    if(!reason) blocked([issue('MISSING_FIELDS','reason','승인 근거를 입력하세요.')]);
    blocked(inspectDraft(p,stage));
    if(revision(p,stage)?.draftVersion===draft.version) conflict('ALREADY_APPROVED','version','이 초안은 이미 승인됐습니다. 새 개정은 초안을 수정해 저장한 뒤 승인하세요.');
    const id=`${p.id}:${stageIds[stage]}@${p.approvals[stage].length+1}`, before={ ...p.current };
    p.approvals[stage].push({id,actor:actor.id,at:new Date().toISOString(),reason,draftVersion:draft.version,data:structuredClone(draft.data)});
    p.current[stage]=id;
    p.epoch++;
    return { event:auditEvent(actor,action,id,reason,before,{...p.current}) };
  }
  const key=text(c,'requestId',100);
  if(!/^[a-zA-Z0-9._:-]{1,100}$/.test(key)) invalid('requestId','발행 요청 식별자가 필요합니다.');
  const d=normalizeDev(c.data);
  const fingerprint=createHash('sha256').update(JSON.stringify(d)).digest('hex');
  const prior=p.requests.find(r=>r.actor===actor.id&&r.key===key);
  if(prior){
    if(prior.fingerprint!==fingerprint) conflict('IDEMPOTENCY_CONFLICT','requestId','이 요청 식별자는 다른 내용에 사용됐습니다.');
    return {ticket:p.tickets.find(t=>t.id===prior.ticket),replayed:true};
  }
  // Report an explicit target mismatch even when the client has a stale workspace epoch.
  blocked(inspectTicket(p,d));
  epochMatches(p,c.epoch);
  const design = revision(p,'arch'), system = revision(p,'syrs');
  const id=`${p.id}:DEMO-DEV-${String(p.tickets.length+1).padStart(3,'0')}`;
  const rows = d.syrsIds.map(sid=>{
    const r=system.data.items.find(i=>i.id===sid);
    const cids=design.data.components.filter(c=>d.componentIds.includes(c.id)&&c.syrsIds.includes(sid)).map(c=>c.id);
    const ursIds=[...new Set(r.ursIds)];
    return {syrsId:sid,ursIds,componentIds:cids,syrsRevision:`${system.id}/${sid}`,ursRevisions:ursIds.map(x=>`${system.data.ursRef}/${x}`),componentRevisions:cids.map(x=>`${design.id}/${x}`)};
  });
  const ticket={id,...d,actor:actor.id,issuedAt:new Date().toISOString(),trace:{syrsRef:system.id,archRef:design.id,ursRef:system.data.ursRef,rows}};
  p.tickets.push(ticket);
  p.requests.push({key,actor:actor.id,fingerprint,ticket:id});
  return {ticket,replayed:false,event:auditEvent(actor,action,id,'승인 개정과 할당을 확인해 데모 DEV를 발행했습니다.',null,{syrsRef:d.syrsRef,archRef:d.archRef})};
}

export function projectView(p,audit) {
  const {requests,...visible}=p; // Request hashes stay server-side.
  const effective=effectiveState(p);
  const gate=issues=>({ok:issues.length===0,issues});
  return {...visible,effective,audit,gates:{urs:gate(inspectDraft(p,'urs',effective)),syrs:gate(inspectDraft(p,'syrs',effective)),arch:gate(inspectDraft(p,'arch',effective)),dev:gate(devGate(p,effective))}};
}
