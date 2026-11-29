// ALF MCP server: newline-delimited JSON-RPC 2.0 over stdio, no dependencies.
// Every connection acts as the `agent` actor. It can read, draft, and check drafts.
// Approval and DEV issuance stay with the product owner in the web console, and core.mjs refuses them for agents.
// Supports per-request protocol metadata (2026-07-28) and the older `initialize` handshake (2025-11-25 and earlier).
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actors, DemoError, STAGES } from './core.mjs';
import { createStore, defaultDatabaseFile } from './store.mjs';

const ACTOR = 'agent'; // Fixed: no argument or setting switches an MCP connection to a human role.
const SERVER = { name: 'alf', title: 'ALF (Agentic Lifecycle Framework)', version: '0.1.0' };
const MODERN = ['2026-07-28'];
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SUPPORTED = [...MODERN, ...LEGACY];
const META = { version: 'io.modelcontextprotocol/protocolVersion', caps: 'io.modelcontextprotocol/clientCapabilities', server: 'io.modelcontextprotocol/serverInfo' };
const LABEL = { urs: 'URS', syrs: 'SyRS', arch: '아키텍처' };
const WHO = Object.fromEntries(actors.map(a => [a.id, a.label]));
const AUDIT_LABEL = { create: '제품 등록', save: '초안 저장', approve: '데모 승인', issue: 'DEMO DEV 발행' };
const SET_FIELDS = { urs: ['purpose', 'users', 'scenario'], syrs: ['ursRef'], arch: ['syrsRef', 'boundary'] };
const LISTS = { urs: ['categories', 'items'], syrs: ['categories', 'items'], arch: ['components'] };
const MAX_LINE = 1_000_000;
// 2026-07-28 requires caching hints on discover and list results. The tool list is the same for every caller.
const CACHE = { ttlMs: 3_600_000, cacheScope: 'public' };

export const INSTRUCTIONS = [
  'ALF 제품 수명주기 서버입니다. 이 연결은 항상 에이전트 역할이며 읽기, 초안 작성·수정, 서버 규칙 점검만 할 수 있습니다.',
  '승인과 DEV 발행은 제품 책임자가 웹 콘솔에서 합니다. 이 서버에는 승인·발행 도구가 없고, 같은 명령을 에이전트로 보내면 서버 규칙이 거절합니다.',
  '시작할 때 alf_guide로 규칙을, alf_status로 현재 단계와 다음 할 일을 확인하세요. 승인본은 바뀌지 않습니다. 초안을 저장할 때는 읽은 version을 보내세요.',
  '아직 없는 기능(DEV 후보 자동 생성, DEV 점유, PR 연결, SyVE·SyVA 실행)이 있는 것처럼 말하지 마세요.',
].join(' ');

export const GUIDE = `# ALF 에이전트 안내

## 역할
- 이 MCP 연결은 항상 에이전트 역할이다. 읽기, 초안 작성·수정, 서버 규칙 점검만 한다.
- 승인과 DEV 발행은 제품 책임자가 웹 콘솔에서 한다. 이 서버에는 그 도구가 없고, 같은 명령을 에이전트로 보내면 서버가 403으로 거절한다.
- 공식 기록은 ALF DB다. 웹 콘솔과 이 서버는 같은 DB 파일을 쓴다. 승인본은 바뀌지 않고, 초안을 고치면 다음 승인 후보가 된다.
- 로그인이 없다. 웹 API에 제품 책임자로 요청하거나 DB 파일을 직접 고치지 않는다. 기술적으로 막히지 않으므로 규칙으로 지킨다.

## 순서 (첫 범위 SC-07)
1. alf_status로 현재 단계와 다음 할 일을 본다. 제품이 없으면 제품 이름을 사람에게 확인받고 alf_create_product를 쓴다.
2. URS: 목적·사용자·대표 시나리오를 쓰고, 사용자 업무 분류(categories)를 먼저 정한 뒤 요구사항마다 맥락·기대 결과·관찰 가능한 수용 기준을 쓴다.
3. SyRS: 현재 URS 승인본을 ursRef로 연결한다. 시스템 책임 분류를 정하고, 항목마다 조건·동작·검증 방법과 추적할 URS 항목(ursIds)을 쓴다. 모든 URS 항목이 하나 이상의 SyRS에 연결돼야 한다.
4. 아키텍처: 현재 SyRS 승인본을 syrsRef로 연결한다. 시스템 경계와 구성요소(책임·인터페이스)를 쓰고, 모든 SyRS를 하나 이상의 구성요소에 할당한다(syrsIds).
5. 초안은 언제든 저장할 수 있다. 단계가 승인 가능이 되면 제품 책임자에게 웹 콘솔 승인을 요청한다. 다음 단계는 상위 문서가 승인된 뒤에만 승인 가능해진다.
6. DEV 발행은 제품 책임자가 한다. 발행된 DEV는 alf_read_dev로 고정된 근거 개정과 함께 읽는다. DEV 점유 기능이 없으니 구현을 시작하기 전에 맡을 DEV를 사람에게 확인받는다. 자기 변경의 SyVE 통과는 판정하지 않는다.

## 저장 규칙
- 수정 전에 alf_read_draft로 version을 읽고, 저장할 때 그 version을 보낸다. STALE_DRAFT면 다시 읽고 바뀐 내용을 합친 뒤 저장한다.
- 전체를 바꿀 때는 alf_save_draft, 일부만 바꿀 때는 alf_update_draft를 쓴다. 저장 전 alf_check_draft로 점검할 수 있다.
- 차단 이유(issues)는 code·field·message로 온다. field가 가리키는 값을 고친다.
- ID는 영문·숫자·점·밑줄·하이픈으로 44자 이하다. 한 번 쓴 ID를 다른 뜻으로 다시 쓰지 않는다. 목록은 48개, 제목은 160자, 본문 필드는 2,000자까지다.
- ALF는 형식·연결·개정만 검사한다. 내용이 충분한지는 승인자가 판단한다. 확인하지 못한 사실을 요구사항처럼 쓰지 말고 사람에게 묻는다.
- 기존 제품에 적용할 때 제품 저장소는 읽기만 한다. 코드에서 확인한 사실과 추정을 구분해 사람에게 보고하고, 확인할 수 없는 내용은 초안에 넣지 않는다. 이 구분(URS-013)을 담을 필드는 아직 없다.
- 이 프로토타입에는 로그인과 백업이 없다. 실제 고객·회사 데이터를 넣지 않는다.

## 상태 표시
- 승인 유효: 현재 승인본이 현재 상위 승인본에 연결돼 있다.
- 승인 무효 (상위 변경): 상위 문서가 새로 승인돼 이 승인본은 더 이상 기준이 아니다. 초안을 현재 상위 승인본에 다시 연결해 승인받아야 한다.
- 승인 가능: 초안이 서버 규칙을 통과했다. 사람의 승인이 남았다.
- 보완 필요: 초안에 차단 이유가 있다.
- 승인본과 같음: 초안이 현재 승인본 그대로다.
- 발행 가능, 차단됨: DEV 발행 조건이다.
- 현재, 이전: 승인본이나 DEV 근거가 지금 기준인지 여부다.

## 데이터 형식
- urs: {purpose, users, scenario, categories:[{id,name}], items:[{id,title,category,context,outcome,acceptance}]}
- syrs: {ursRef, categories:[{id,name}], items:[{id,title,category,ursIds:[URS 항목 ID],condition,behavior,method}]}
- arch: {syrsRef, boundary, components:[{id,name,responsibility,interfaces,syrsIds:[SyRS 항목 ID]}]}
- ursRef와 syrsRef는 alf_status의 승인본 ID(예: <제품 ID>:URS@1)다. category는 같은 초안의 categories ID다.

## 아직 없는 기능
DEV 후보 자동 생성·일괄 승인(SYRS-022), DEV 점유, PR·커밋 연결, SyVE·SyVA 실행, 기존 저장소 역분석의 관측·추정·확인 불가 구분(URS-013), 로그인, 백업·내보내기. 있는 것처럼 말하지 않는다.
`;

class RpcError extends Error {
  constructor(code, message, data) { super(message); Object.assign(this, { code, data }); }
}
const fail = (status, code, message, field) => { throw new DemoError(status, code, message, [{ code, field, message }]); };
const invalid = (field, message) => fail(400, 'INVALID_INPUT', message, field);
const typeOf = v => Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
const validId = id => typeof id === 'string' || Number.isInteger(id);

// Minimal check of the declared input schema. core.mjs validates the draft contents.
function checkArgs(schema, args) {
  if (typeOf(args) !== 'object') return ['arguments', 'arguments는 객체여야 합니다.'];
  for (const k of schema.required || []) if (args[k] === undefined) return [k, `${k}: 필수 인자입니다.`];
  for (const [k, v] of Object.entries(args)) {
    const p = schema.properties[k];
    if (!p) return [k, `${k}: 이 도구에 없는 인자입니다.`];
    if (typeOf(v) !== p.type) return [k, `${k}: ${p.type} 형식이어야 합니다.`];
    if (p.enum && !p.enum.includes(v)) return [k, `${k}: ${p.enum.join(', ')} 중 하나여야 합니다.`];
    if (p.minimum !== undefined && v < p.minimum) return [k, `${k}: ${p.minimum} 이상이어야 합니다.`];
    if (p.maximum !== undefined && v > p.maximum) return [k, `${k}: ${p.maximum} 이하여야 합니다.`];
    if (p.maxLength !== undefined && v.length > p.maxLength) return [k, `${k}: ${p.maxLength}자 이하여야 합니다.`];
  }
  return null;
}

const revisionOf = (v, s, id = v.current[s]) => v.approvals[s].find(a => a.id === id) || null;
// Same rule as stageStatus() in public/app.mjs, so agents and people see the same labels.
function stageState(v, s) {
  if (v.effective[s]) return '승인 유효';
  if (v.current[s]) return '승인 무효 (상위 변경)';
  return v.gates[s].ok ? '승인 가능' : '보완 필요';
}
function draftState(v, s) {
  if (v.effective[s] && revisionOf(v, s)?.draftVersion === v.drafts[s].version) return '승인본과 같음';
  return v.gates[s].ok ? '승인 가능' : '보완 필요';
}
const devState = v => v.gates.dev.ok ? '발행 가능' : '차단됨';
const ticketUse = (v, t) => v.effective.arch && t.trace.syrsRef === v.current.syrs && t.trace.archRef === v.current.arch ? '현재' : '이전';

function nextSteps(v, link) {
  const out = [];
  for (const s of STAGES) {
    const L = LABEL[s], n = v.drafts[s].version;
    if (v.effective[s]) {
      if (draftState(v, s) !== '승인본과 같음') out.push(`${L}: 초안 v${n}에 승인되지 않은 변경이 있습니다. 승인 전까지 기준은 현재 승인본 ${v.current[s]}입니다.`);
      continue;
    }
    if (v.current[s]) out.push(`${L}: 승인 무효 (상위 변경). 초안을 현재 상위 승인본에 다시 연결하고 보완하세요. 무효가 된 승인본: ${v.current[s]}`);
    if (v.gates[s].ok) out.push(`${L}: 초안 v${n} 승인 가능. 에이전트는 승인할 수 없으니 제품 책임자에게 웹 콘솔 승인을 요청하세요. ${link}`);
    else out.push(`${L}: 초안 v${n} 보완 필요. 차단 이유(issues)를 고친 뒤 alf_check_draft로 확인하고 저장하세요.`);
    return out;
  }
  out.push(v.gates.dev.ok
    ? `DEV: 발행 가능. DEV 발행은 제품 책임자가 웹 콘솔에서 합니다. 발행된 DEV는 alf_list_dev로 확인하세요. ${link}`
    : 'DEV: 차단됨. dev.issues를 확인하세요.');
  return out;
}

function applyPatch(stage, data, { set = {}, remove = {}, upsert = {} }) {
  const d = structuredClone(data), lists = LISTS[stage];
  for (const [k, val] of Object.entries(set)) {
    if (!SET_FIELDS[stage].includes(k)) invalid(`set.${k}`, `${LABEL[stage]}에서 set으로 바꿀 수 있는 필드: ${SET_FIELDS[stage].join(', ')}`);
    d[k] = val;
  }
  for (const [k, ids] of Object.entries(remove)) {
    if (!lists.includes(k)) invalid(`remove.${k}`, `${LABEL[stage]}의 목록: ${lists.join(', ')}`);
    if (!Array.isArray(ids)) invalid(`remove.${k}`, 'remove 값은 ID 배열이어야 합니다.');
    for (const id of ids) {
      const i = (d[k] || []).findIndex(r => r.id === id);
      if (i < 0) invalid(`remove.${k}`, `${id}: 초안에 없는 ID입니다.`);
      d[k].splice(i, 1);
    }
  }
  for (const [k, rows] of Object.entries(upsert)) {
    if (!lists.includes(k)) invalid(`upsert.${k}`, `${LABEL[stage]}의 목록: ${lists.join(', ')}`);
    if (!Array.isArray(rows)) invalid(`upsert.${k}`, 'upsert 값은 항목 배열이어야 합니다.');
    d[k] ||= [];
    for (const row of rows) {
      if (typeOf(row) !== 'object' || typeof row.id !== 'string' || !row.id) invalid(`upsert.${k}`, 'upsert 항목마다 id가 필요합니다.');
      const i = d[k].findIndex(r => r.id === row.id);
      if (i < 0) d[k].push(row); else d[k][i] = { ...d[k][i], ...row };
    }
  }
  return d;
}

const HINT = {
  STALE_DRAFT: 'alf_read_draft로 최신 초안과 version을 다시 읽고, 바뀐 내용을 합친 뒤 저장하세요.',
  FORBIDDEN: '승인과 DEV 발행은 제품 책임자가 웹 콘솔에서 합니다. 에이전트 연결에서는 할 수 없습니다.',
  NOT_FOUND: 'alf_list_products로 제품 ID를, alf_status로 승인본 ID를, alf_list_dev로 DEV ID를 확인하세요.',
  INVALID_INPUT: 'issues의 field가 가리키는 값을 고쳐 다시 보내세요. 데이터 형식은 alf_guide에 있습니다.',
  AUDIT_UNAVAILABLE: '감사 기록을 저장하지 못해 아무것도 바뀌지 않았습니다. 잠시 뒤 다시 시도하세요.',
};
const json = data => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: data, isError: false });
function toolError(e) {
  const data = { error: { status: e.status, code: e.code, message: e.message, issues: e.issues || [] }, ...(HINT[e.code] ? { hint: HINT[e.code] } : {}) };
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: data, isError: true };
}

const S = {
  product: { type: 'string', maxLength: 55, description: '제품 ID (alf_list_products)' },
  stage: { type: 'string', enum: STAGES, description: 'urs, syrs, arch(아키텍처) 중 하나' },
  version: { type: 'integer', minimum: 1, description: 'alf_read_draft로 읽은 초안 version. 그사이 바뀌었으면 STALE_DRAFT로 거절됩니다.' },
  data: { type: 'object', description: '단계별 초안 전체. 형식은 alf_guide의 데이터 형식을 따릅니다.' },
};
const schema = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

function defineTools(store, link) {
  const view = id => store.get(id) || fail(404, 'NOT_FOUND', `${id}: 등록된 제품이 아닙니다.`, 'product');
  const saved = (v, stage) => json({ stage, saved: true, version: v.drafts[stage].version, state: draftState(v, stage), issues: v.gates[stage].issues, next: nextSteps(v, link(v.id)) });
  return [
    { name: 'alf_guide', title: 'ALF 작업 안내', annotations: READ, inputSchema: schema(),
      description: '에이전트가 할 수 있는 일, 작업 순서, 저장 규칙, 상태 표시, 데이터 형식, 아직 없는 기능을 반환합니다. 작업을 시작할 때 먼저 호출하세요.',
      run: () => ({ content: [{ type: 'text', text: GUIDE }], isError: false }) },
    { name: 'alf_list_products', title: '제품 목록', annotations: READ, inputSchema: schema(),
      description: '등록된 제품과 단계별 상태를 나열합니다.',
      run: () => json({ products: store.projects().map(p => {
        const v = view(p.id);
        return { id: p.id, name: p.name, scope: p.scope, stages: Object.fromEntries(STAGES.map(s => [LABEL[s], stageState(v, s)])), dev: devState(v), tickets: v.tickets.length };
      }) }) },
    { name: 'alf_create_product', title: '제품 등록', annotations: WRITE,
      inputSchema: schema({ name: { type: 'string', maxLength: 100, description: '제품 이름. 사람에게 확인받은 이름을 쓰세요.' }, sample: { type: 'boolean', description: 'true면 가상 예시 초안으로 시작합니다. 기본은 빈 초안입니다.' } }, ['name']),
      description: '저장소 연결 없이 새 제품을 등록합니다. 에이전트 이름으로 감사 기록에 남고, 승인된 문서는 없는 상태로 시작합니다.',
      run: ({ name, sample }) => { const v = store.create({ actor: ACTOR, name, sample }); return json({ product: { id: v.id, name: v.name, scope: v.scope }, webConsole: link(v.id), next: nextSteps(v, link(v.id)) }); } },
    { name: 'alf_status', title: '단계 상태와 다음 할 일', annotations: READ, inputSchema: schema({ product: S.product }, ['product']),
      description: '제품의 단계별 상태(승인 유효, 승인 무효 (상위 변경), 승인 가능, 보완 필요), 서버가 판단한 차단 이유, 승인본 목록(현재/이전), DEV 발행 조건, 다음 할 일을 반환합니다.',
      run: ({ product }) => {
        const v = view(product);
        return json({
          product: { id: v.id, name: v.name, scope: v.scope }, webConsole: link(v.id),
          stages: STAGES.map(s => ({
            stage: s, label: LABEL[s], state: stageState(v, s),
            approvals: v.approvals[s].map(a => ({ id: a.id, use: a.id === v.current[s] ? '현재' : '이전', approvedBy: WHO[a.actor] || a.actor, at: a.at, reason: a.reason, draftVersion: a.draftVersion })),
            draft: { version: v.drafts[s].version, updatedBy: WHO[v.drafts[s].updatedBy] || v.drafts[s].updatedBy, state: draftState(v, s) },
            issues: v.gates[s].issues,
          })),
          dev: { state: devState(v), issues: v.gates.dev.issues, tickets: v.tickets.length },
          next: nextSteps(v, link(v.id)),
        });
      } },
    { name: 'alf_read_draft', title: '초안 읽기', annotations: READ, inputSchema: schema({ product: S.product, stage: S.stage }, ['product', 'stage']),
      description: '단계 초안의 version, 내용, 서버 점검 결과를 읽습니다. 수정하기 전에 호출해 version을 얻으세요.',
      run: ({ product, stage }) => {
        const v = view(product), d = v.drafts[stage];
        return json({ stage, label: LABEL[stage], version: d.version, updatedBy: WHO[d.updatedBy] || d.updatedBy, state: draftState(v, stage), issues: v.gates[stage].issues, data: d.data });
      } },
    { name: 'alf_read_approved', title: '승인본 읽기', annotations: READ,
      inputSchema: schema({ product: S.product, stage: S.stage, revision: { type: 'string', maxLength: 110, description: '승인본 ID. 생략하면 현재 승인본입니다.' } }, ['product', 'stage']),
      description: '승인본(바뀌지 않는 개정)을 읽습니다. 하위 문서를 쓸 때는 현재 승인본을 근거로 쓰세요.',
      run: ({ product, stage, revision }) => {
        const v = view(product), r = revisionOf(v, stage, revision ?? v.current[stage]);
        if (!r) fail(404, 'NOT_FOUND', revision ? `${revision}: 이 단계의 승인본 ID가 아닙니다.` : `${LABEL[stage]} 승인본이 아직 없습니다.`, 'revision');
        return json({ id: r.id, stage, use: r.id === v.current[stage] ? '현재' : '이전', effective: r.id === v.current[stage] && v.effective[stage], approvedBy: WHO[r.actor] || r.actor, at: r.at, reason: r.reason, draftVersion: r.draftVersion, data: r.data });
      } },
    { name: 'alf_check_draft', title: '초안 점검 (저장 안 함)', annotations: READ,
      inputSchema: schema({ product: S.product, stage: S.stage, data: S.data }, ['product', 'stage', 'data']),
      description: '초안 후보를 저장하지 않고 서버 규칙으로 점검합니다. 정리된 내용, 승인 가능 여부, 차단 이유를 반환합니다.',
      run: ({ product, stage, data }) => {
        view(product);
        const v = store.previewDraft(product, ACTOR, stage, data);
        return json({ stage, saved: false, state: v.gates[stage].ok ? '승인 가능' : '보완 필요', issues: v.gates[stage].issues, data: v.drafts[stage].data });
      } },
    { name: 'alf_save_draft', title: '초안 전체 저장', annotations: WRITE,
      inputSchema: schema({ product: S.product, stage: S.stage, version: S.version, data: S.data }, ['product', 'stage', 'version', 'data']),
      description: '단계 초안 전체를 바꿔 저장합니다. 승인본은 바뀌지 않습니다. version이 현재 초안과 같아야 하며, 저장하면 version이 1 올라갑니다.',
      run: ({ product, stage, version, data }) => saved(store.command(product, { actor: ACTOR, action: 'save', stage, version, data }).project, stage) },
    { name: 'alf_update_draft', title: '초안 일부 수정', annotations: WRITE,
      inputSchema: schema({
        product: S.product, stage: S.stage, version: S.version,
        set: { type: 'object', description: '상위 필드. urs: purpose, users, scenario / syrs: ursRef / arch: syrsRef, boundary' },
        upsert: { type: 'object', description: '목록별 항목 배열. urs·syrs: categories, items / arch: components. 같은 id가 있으면 준 필드만 바꾸고, 없으면 끝에 추가합니다.' },
        remove: { type: 'object', description: '목록별 삭제할 ID 배열. 예: {"items": ["UR-003"]}' },
      }, ['product', 'stage', 'version']),
      description: '초안의 일부만 바꿔 저장합니다. 순서는 set, remove, upsert입니다. version 규칙은 alf_save_draft와 같습니다.',
      run: ({ product, stage, version, ...patch }) => {
        if (!Object.keys(patch).length) invalid('set', '바꿀 내용(set, upsert, remove)이 없습니다.');
        const d = view(product).drafts[stage];
        if (version !== d.version) fail(409, 'STALE_DRAFT', '다른 곳에서 초안이 바뀌었습니다. 다시 불러와 비교하세요.', 'version');
        return saved(store.command(product, { actor: ACTOR, action: 'save', stage, version, data: applyPatch(stage, d.data, patch) }).project, stage);
      } },
    { name: 'alf_list_dev', title: 'DEV 목록', annotations: READ, inputSchema: schema({ product: S.product }, ['product']),
      description: '발행된 DEV 티켓과 근거 개정, 그 근거가 지금 기준인지(현재/이전)를 나열합니다.',
      run: ({ product }) => {
        const v = view(product);
        return json({ dev: { state: devState(v), issues: v.gates.dev.issues }, tickets: v.tickets.map(t => ({ id: t.id, title: t.title, issuedBy: WHO[t.actor] || t.actor, issuedAt: t.issuedAt, syrsIds: t.syrsIds, componentIds: t.componentIds, basis: { syrsRef: t.trace.syrsRef, archRef: t.trace.archRef, ursRef: t.trace.ursRef, use: ticketUse(v, t) } })) });
      } },
    { name: 'alf_read_dev', title: 'DEV 읽기', annotations: READ,
      inputSchema: schema({ product: S.product, ticket: { type: 'string', maxLength: 120, description: 'DEV ID. 전체 ID 또는 끝부분(예: DEMO-DEV-001)' } }, ['product', 'ticket']),
      description: 'DEV 하나의 목적·작업 범위·완료 기준·검증 방법과, 발행 때 고정된 SyRS·URS·구성요소 내용을 함께 읽습니다.',
      run: ({ product, ticket }) => {
        const v = view(product), t = v.tickets.find(x => x.id === ticket || x.id.split(':').pop() === ticket);
        if (!t) fail(404, 'NOT_FOUND', `${ticket}: 이 제품의 DEV ID가 아닙니다.`, 'ticket');
        const sys = revisionOf(v, 'syrs', t.trace.syrsRef), arch = revisionOf(v, 'arch', t.trace.archRef), urs = revisionOf(v, 'urs', t.trace.ursRef);
        const find = (rows, id) => rows?.find(r => r.id === id) || { id };
        return json({
          ticket: { id: t.id, title: t.title, purpose: t.purpose, boundary: t.boundary, done: t.done, method: t.method, issuedBy: WHO[t.actor] || t.actor, issuedAt: t.issuedAt },
          basis: { syrsRef: t.trace.syrsRef, archRef: t.trace.archRef, ursRef: t.trace.ursRef, use: ticketUse(v, t) },
          systemBoundary: arch?.data.boundary ?? null,
          rows: t.trace.rows.map(r => ({ syrsRevision: r.syrsRevision, syrs: find(sys?.data.items, r.syrsId), urs: r.ursIds.map(x => find(urs?.data.items, x)), components: r.componentIds.map(x => find(arch?.data.components, x)) })),
          note: 'DEV 점유와 PR 연결은 아직 없습니다. 구현을 시작하기 전에 이 DEV를 맡아도 되는지 사람에게 확인받으세요. 자기 변경의 SyVE 통과는 판정하지 않습니다.',
        });
      } },
    { name: 'alf_audit', title: '감사 기록', annotations: READ,
      inputSchema: schema({ product: S.product, limit: { type: 'integer', minimum: 1, maximum: 200, description: '최근 몇 건을 읽을지. 기본 20' } }, ['product']),
      description: '제품의 감사 기록(행위자·시각·대상·근거·전후)을 최근 순으로 읽습니다.',
      run: ({ product, limit = 20 }) => json({ events: view(product).audit.slice(-limit).reverse().map(a => ({ at: a.at, actor: WHO[a.actor] || a.actor, action: AUDIT_LABEL[a.action] || a.action, target: a.target, reason: a.reason, outcome: a.outcome, before: a.before, after: a.after })) }) },
  ];
}

export function createMcpServer({ databaseFile = ':memory:', webUrl = 'http://127.0.0.1:8844' } = {}) {
  const store = createStore(databaseFile);
  const base = String(webUrl).replace(/\/+$/, '');
  const tools = defineTools(store, id => `${base}/#p=${encodeURIComponent(id)}`);
  const byName = new Map(tools.map(t => [t.name, t]));
  const listed = tools.map(({ run, ...t }) => t);
  const error = (id, code, message, data) => ({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } });

  function callTool(params) {
    if (typeof params.name !== 'string') throw new RpcError(-32602, 'Invalid params: name is required');
    const tool = byName.get(params.name);
    if (!tool) throw new RpcError(-32602, `Unknown tool: ${params.name}`);
    const args = params.arguments ?? {}, problem = checkArgs(tool.inputSchema, args);
    if (problem) return toolError(new DemoError(400, 'INVALID_INPUT', problem[1], [{ code: 'INVALID_INPUT', field: problem[0], message: problem[1] }]));
    try { return tool.run(args); }
    catch (e) {
      if (e instanceof DemoError) return toolError(e);
      console.error(`ALF MCP tool failed: ${tool.name}: ${e?.message}`);
      return toolError(new DemoError(500, 'SERVER_ERROR', 'ALF 서버에서 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도하세요.'));
    }
  }
  function dispatch(method, params, modern) {
    if (method === 'server/discover') {
      if (!modern) throw new RpcError(-32602, `Invalid params: _meta["${META.version}"] is required`);
      return { supportedVersions: SUPPORTED, capabilities: { tools: {} }, instructions: INSTRUCTIONS, ...CACHE };
    }
    if (method === 'ping') return {};
    if (method === 'tools/list') return { tools: listed, ...(modern ? CACHE : {}) };
    if (method === 'tools/call') return callTool(params);
    throw new RpcError(-32601, `Method not found: ${method}`);
  }
  function handle(msg) {
    if (Array.isArray(msg)) {
      if (!msg.length) return error(null, -32600, 'Invalid Request');
      const out = msg.map(handle).filter(Boolean);
      return out.length ? out : null;
    }
    if (typeOf(msg) !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return error(validId(msg?.id) ? msg.id : null, -32600, 'Invalid Request');
    if (!('id' in msg)) return null; // Notifications (initialized, cancelled, ...) need no reply.
    if (!validId(msg.id)) return error(null, -32600, 'Invalid Request: id must be a string or integer');
    const params = msg.params ?? {};
    if (typeOf(params) !== 'object') return error(msg.id, -32602, 'Invalid params');
    if (msg.method === 'initialize') {
      const v = LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0];
      return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS } };
    }
    const meta = typeOf(params._meta) === 'object' ? params._meta : null;
    const modern = !!meta && META.version in meta;
    if (modern && !MODERN.includes(meta[META.version])) return error(msg.id, -32022, 'Unsupported protocol version', { supported: SUPPORTED, requested: meta[META.version] });
    if (modern && typeOf(meta[META.caps]) !== 'object') return error(msg.id, -32602, `Invalid params: _meta["${META.caps}"] is required`);
    try {
      const result = dispatch(msg.method, params, modern);
      return { jsonrpc: '2.0', id: msg.id, result: modern ? { resultType: 'complete', ...result, _meta: { [META.server]: SERVER } } : result };
    } catch (e) {
      if (e instanceof RpcError) return error(msg.id, e.code, e.message, e.data);
      console.error(`ALF MCP request failed: ${msg.method}: ${e?.message}`);
      return error(msg.id, -32603, 'Internal error');
    }
  }
  return { handle, close: () => store.close(), tools: listed };
}

export function serveStdio(server, input = process.stdin, output = process.stdout) {
  const send = m => output.write(JSON.stringify(m) + '\n');
  const lines = createInterface({ input, crlfDelay: Infinity });
  lines.on('line', line => {
    if (!line.trim()) return;
    if (line.length > MAX_LINE) return send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: message too large' } });
    let msg;
    try { msg = JSON.parse(line); } catch { return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
    const reply = server.handle(msg);
    if (reply) send(reply);
  });
  lines.on('close', () => server.close()); // The client closes stdin to shut the server down.
  return lines;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createMcpServer({ databaseFile: defaultDatabaseFile(), webUrl: process.env.ALF_WEB_URL || 'http://127.0.0.1:8844' });
  serveStdio(server);
  console.error('ALF MCP server ready on stdio (agent role).');
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { server.close(); process.exit(0); });
}
