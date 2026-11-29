import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createMcpServer } from '../mcp.mjs';
import { createStore } from '../store.mjs';
import { createWebServer } from '../web.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const entry = path.resolve(here, '../mcp.mjs');
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const META = { [VERSION_KEY]: '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
const TOOLS = ['alf_guide', 'alf_list_products', 'alf_create_product', 'alf_status', 'alf_read_draft', 'alf_read_approved', 'alf_check_draft', 'alf_save_draft', 'alf_update_draft', 'alf_list_dev', 'alf_read_dev', 'alf_audit'];

// Fictional product used only by these tests.
const URS = {
  purpose: '저장한 링크를 다시 찾는다', users: '개인 사용자', scenario: '저장한 링크를 제목으로 찾아 연다',
  categories: [{ id: 'cat-find', name: '찾기' }],
  items: [{ id: 'UR-001', title: '저장 링크 검색', category: 'cat-find', context: '저장한 링크가 많을 때', outcome: '원하는 링크를 연다', acceptance: '제목 일부를 입력하면 일치하는 링크 목록이 보인다' }],
};
const SYRS = {
  categories: [{ id: 'cat-search', name: '검색' }],
  items: [{ id: 'SR-001', title: '제목 부분 일치 검색', category: 'cat-search', ursIds: ['UR-001'], condition: '검색어가 한 글자 이상일 때', behavior: '제목에 검색어가 들어간 링크를 반환한다', method: '샘플 링크 10개로 검색 결과를 비교한다' }],
};
const ARCH = { boundary: '브라우저 화면과 로컬 저장소', components: [{ id: 'CMP-001', name: '검색 모듈', responsibility: '제목 검색', interfaces: 'search(query)', syrsIds: ['SR-001'] }] };

const tmpDirs = [];
function dbPath() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'alf-mcp-'));
  tmpDirs.push(d);
  return path.join(d, 'alf.sqlite3');
}
test.after(() => { for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true }); });

let seq = 0;
const rpc = (s, method, params) => s.handle({ jsonrpc: '2.0', id: ++seq, method, ...(params ? { params } : {}) });
function callTool(s, name, args) {
  const r = rpc(s, 'tools/call', { name, arguments: args, _meta: META });
  assert.ok(r.result, JSON.stringify(r));
  return r.result;
}
function tool(s, name, args) {
  const r = callTool(s, name, args);
  assert.equal(r.isError, false, JSON.stringify(r.structuredContent));
  return r.structuredContent;
}
function toolFail(s, name, args) {
  const r = callTool(s, name, args);
  assert.equal(r.isError, true, JSON.stringify(r.structuredContent));
  return r.structuredContent;
}

// Talks to the real stdio entry point, as an MCP client process would.
function spawnMcp(databaseFile) {
  const child = spawn(process.execPath, [entry], { env: { ...process.env, ALF_DB: databaseFile }, stdio: ['pipe', 'pipe', 'pipe'] });
  const pending = new Map(), stray = [];
  let next = 0;
  createInterface({ input: child.stdout }).on('line', (line) => {
    const msg = JSON.parse(line); // Every stdout line must be a JSON-RPC message.
    const done = pending.get(msg.id);
    if (done) { pending.delete(msg.id); done(msg); } else stray.push(msg);
  });
  const send = (m) => child.stdin.write((typeof m === 'string' ? m : JSON.stringify(m)) + '\n');
  return {
    stray,
    request: (method, params, id = ++next) => new Promise((r) => { pending.set(id, r); send({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }); }),
    raw: (line) => new Promise((r) => { pending.set(null, r); send(line); }),
    notify: (method) => send({ jsonrpc: '2.0', method }),
    async tool(name, args) {
      const r = await this.request('tools/call', { name, arguments: args, _meta: META });
      assert.equal(r.result?.isError, false, JSON.stringify(r));
      return r.result.structuredContent;
    },
    async close() { child.stdin.end(); const [code] = await once(child, 'exit'); return code; },
  };
}

async function startWeb(databaseFile) {
  const server = createWebServer({ databaseFile });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body) => {
    const res = await fetch(base + url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json() };
  };
  const get = async (id) => (await call('GET', `/api/projects/${id}`)).body.project;
  const approve = async (id, stage) => {
    const p = await get(id);
    const r = await call('POST', `/api/projects/${id}/commands`, { actor: 'owner', action: 'approve', stage, version: p.drafts[stage].version, epoch: p.epoch, reason: `${stage} 검토 완료` });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body.project;
  };
  const close = () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); });
  return { call, get, approve, close };
}

test('repo .mcp.json starts this server with a path relative to the repo root', () => {
  const root = path.resolve(here, '../..');
  const config = JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8'));
  const alf = config.mcpServers.alf;
  assert.equal(alf.command, 'node');
  assert.equal(path.resolve(root, alf.args[0]), entry);
});

test('stdio: initialize handshake, tool list, ping, parse error, exit when stdin closes', async () => {
  const c = spawnMcp(dbPath());
  const init = await c.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'alf');
  assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });
  assert.match(init.result.instructions, /에이전트/);
  c.notify('notifications/initialized');
  const list = await c.request('tools/list');
  assert.equal(list.result.resultType, undefined);
  assert.equal(list.result.ttlMs, undefined);
  assert.deepEqual(list.result.tools.map((t) => t.name), TOOLS);
  for (const t of list.result.tools) { assert.equal(t.inputSchema.type, 'object'); assert.ok(t.description && t.title); assert.equal(t.run, undefined); }
  assert.deepEqual((await c.request('ping')).result, {});
  assert.equal((await c.request('initialize', { protocolVersion: '2023-01-01', capabilities: {} })).result.protocolVersion, '2025-11-25');
  assert.equal((await c.raw('not json')).error.code, -32700);
  assert.deepEqual(c.stray, [], 'a notification gets no reply');
  assert.equal(await c.close(), 0);
});

test('per-request protocol metadata: discover, version errors, required fields', () => {
  const s = createMcpServer();
  const d = rpc(s, 'server/discover', { _meta: META }).result;
  assert.equal(d.resultType, 'complete');
  assert.ok(d.supportedVersions.includes('2026-07-28') && d.supportedVersions.includes('2025-11-25'));
  assert.deepEqual(d.capabilities, { tools: {} });
  assert.equal(d._meta['io.modelcontextprotocol/serverInfo'].name, 'alf');
  assert.equal(d.cacheScope, 'public');
  assert.ok(d.ttlMs >= 0);
  const l = rpc(s, 'tools/list', { _meta: META }).result;
  assert.equal(l.resultType, 'complete');
  assert.equal(l.cacheScope, 'public');
  assert.ok(Number.isInteger(l.ttlMs) && l.ttlMs >= 0);
  assert.deepEqual(l.tools.map((t) => t.name), TOOLS);
  const v = rpc(s, 'tools/list', { _meta: { ...META, [VERSION_KEY]: '1900-01-01' } });
  assert.equal(v.error.code, -32022);
  assert.equal(v.error.data.requested, '1900-01-01');
  assert.ok(v.error.data.supported.includes('2026-07-28'));
  assert.equal(rpc(s, 'tools/list', { _meta: { [VERSION_KEY]: '2026-07-28' } }).error.code, -32602);
  assert.equal(rpc(s, 'server/discover').error.code, -32602);
  assert.equal(rpc(s, 'resources/list', { _meta: META }).error.code, -32601);
  assert.equal(s.handle({ jsonrpc: '2.0', id: null, method: 'ping' }).error.code, -32600);
  assert.equal(s.handle({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } }), null);
  s.close();
});

test('agents cannot approve or issue: no such tools, and the server refuses the agent actor', () => {
  const file = dbPath();
  const s = createMcpServer({ databaseFile: file });
  // The only writes an agent can make: register a product and save drafts.
  assert.deepEqual(s.tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name), ['alf_create_product', 'alf_save_draft', 'alf_update_draft']);
  for (const name of ['alf_approve', 'alf_issue_dev']) assert.equal(rpc(s, 'tools/call', { name, arguments: {}, _meta: META }).error.code, -32602);
  const st = tool(s, 'alf_status', { product: 'sample' });
  assert.equal(st.stages[0].state, '승인 가능');
  assert.match(st.next[0], /에이전트는 승인할 수 없으니 제품 책임자에게/);
  const store = createStore(file);
  const before = store.get('sample');
  const attempts = [
    { action: 'approve', stage: 'urs', version: before.drafts.urs.version, epoch: before.epoch, reason: '자체 승인 시도' },
    { action: 'issue', epoch: before.epoch, requestId: 'agent-1', data: {} },
  ];
  for (const body of attempts) assert.throws(() => store.command('sample', { actor: 'agent', ...body }), (e) => e.status === 403 && e.code === 'FORBIDDEN');
  assert.deepEqual(store.get('sample'), before);
  store.close();
  s.close();
});

test('drafts: check saves nothing, save needs the read version, update by ID, errors name the field', () => {
  const s = createMcpServer();
  const pid = tool(s, 'alf_create_product', { name: 'MCP 시험 제품' }).product.id;
  const st = tool(s, 'alf_status', { product: pid });
  assert.deepEqual(st.stages.map((x) => x.state), ['보완 필요', '보완 필요', '보완 필요']);
  assert.ok(st.stages[0].issues.some((i) => i.code === 'MISSING_FIELDS'));
  assert.equal(st.dev.state, '차단됨');
  assert.equal(tool(s, 'alf_read_draft', { product: pid, stage: 'urs' }).version, 1);

  const checked = tool(s, 'alf_check_draft', { product: pid, stage: 'urs', data: URS });
  assert.equal(checked.state, '승인 가능');
  assert.equal(checked.saved, false);
  assert.equal(tool(s, 'alf_read_draft', { product: pid, stage: 'urs' }).version, 1);
  assert.ok(tool(s, 'alf_check_draft', { product: pid, stage: 'urs', data: { ...URS, items: [{ ...URS.items[0], category: 'nope' }] } }).issues.some((i) => i.code === 'INVALID_CATEGORY'));

  const saved = tool(s, 'alf_save_draft', { product: pid, stage: 'urs', version: 1, data: URS });
  assert.equal(saved.version, 2);
  assert.equal(saved.state, '승인 가능');
  assert.match(saved.next[0], /^URS: 초안 v2 승인 가능/);
  const stale = toolFail(s, 'alf_save_draft', { product: pid, stage: 'urs', version: 1, data: URS });
  assert.equal(stale.error.code, 'STALE_DRAFT');
  assert.match(stale.hint, /alf_read_draft/);

  const up = tool(s, 'alf_update_draft', { product: pid, stage: 'urs', version: 2, upsert: { items: [{ id: 'UR-001', acceptance: '제목 일부로 찾은 링크를 연다' }, { id: 'UR-002', title: '태그로 묶기', category: 'cat-find', context: '주제별로 볼 때', outcome: '관련 링크를 함께 본다', acceptance: '태그를 고르면 그 태그의 링크만 보인다' }] } });
  assert.equal(up.version, 3);
  let d = tool(s, 'alf_read_draft', { product: pid, stage: 'urs' });
  assert.deepEqual(d.data.items.map((i) => i.id), ['UR-001', 'UR-002']);
  assert.equal(d.data.items[0].title, URS.items[0].title);
  assert.equal(d.data.items[0].acceptance, '제목 일부로 찾은 링크를 연다');
  assert.equal(tool(s, 'alf_update_draft', { product: pid, stage: 'urs', version: 3, remove: { items: ['UR-002'] }, set: { purpose: '링크를 빨리 다시 연다' } }).version, 4);
  d = tool(s, 'alf_read_draft', { product: pid, stage: 'urs' });
  assert.deepEqual(d.data.items.map((i) => i.id), ['UR-001']);
  assert.equal(d.data.purpose, '링크를 빨리 다시 연다');

  assert.equal(toolFail(s, 'alf_update_draft', { product: pid, stage: 'urs', version: 4, remove: { items: ['UR-404'] } }).error.issues[0].field, 'remove.items');
  assert.equal(toolFail(s, 'alf_update_draft', { product: pid, stage: 'urs', version: 4, set: { ursRef: 'x' } }).error.issues[0].field, 'set.ursRef');
  assert.equal(toolFail(s, 'alf_update_draft', { product: pid, stage: 'urs', version: 4 }).error.code, 'INVALID_INPUT');
  assert.equal(toolFail(s, 'alf_save_draft', { product: pid, stage: 'urs', version: '4', data: URS }).error.issues[0].field, 'version');
  assert.equal(toolFail(s, 'alf_status', { product: pid, extra: true }).error.issues[0].field, 'extra');
  assert.equal(toolFail(s, 'alf_status', { product: 'missing' }).error.code, 'NOT_FOUND');
  assert.equal(toolFail(s, 'alf_read_approved', { product: pid, stage: 'urs' }).error.code, 'NOT_FOUND');
  assert.equal(tool(s, 'alf_read_draft', { product: pid, stage: 'urs' }).version, 4, 'failed calls change nothing');

  const events = tool(s, 'alf_audit', { product: pid, limit: 50 }).events;
  assert.deepEqual(events.map((e) => e.action), ['초안 저장', '초안 저장', '초안 저장', '제품 등록']);
  assert.ok(events.every((e) => e.actor === '에이전트'));
  assert.match(callTool(s, 'alf_guide', {}).content[0].text, /아직 없는 기능/);
  s.close();
});

test('one database: agent drafts appear in the web console, and owner decisions guide the agent', async () => {
  const file = dbPath();
  const web = await startWeb(file);
  const mcp = spawnMcp(file);
  try {
    const pid = (await mcp.tool('alf_create_product', { name: '공유 DB 제품' })).product.id;
    await mcp.tool('alf_save_draft', { product: pid, stage: 'urs', version: 1, data: URS });
    let p = await web.get(pid);
    assert.equal(p.drafts.urs.version, 2);
    assert.equal(p.drafts.urs.updatedBy, 'agent');
    assert.equal(p.audit.at(-1).actor, 'agent');

    p = await web.approve(pid, 'urs');
    let st = await mcp.tool('alf_status', { product: pid });
    assert.equal(st.stages[0].state, '승인 유효');
    assert.equal(st.stages[0].approvals[0].approvedBy, '제품 책임자');
    assert.match(st.next[0], /^SyRS: 초안 v1 보완 필요/);
    assert.equal((await mcp.tool('alf_read_approved', { product: pid, stage: 'urs' })).use, '현재');

    await mcp.tool('alf_save_draft', { product: pid, stage: 'syrs', version: 1, data: { ...SYRS, ursRef: p.current.urs } });
    p = await web.approve(pid, 'syrs');
    await mcp.tool('alf_save_draft', { product: pid, stage: 'arch', version: 1, data: { ...ARCH, syrsRef: p.current.syrs } });
    p = await web.approve(pid, 'arch');
    st = await mcp.tool('alf_status', { product: pid });
    assert.deepEqual(st.stages.map((x) => x.state), ['승인 유효', '승인 유효', '승인 유효']);
    assert.equal(st.dev.state, '발행 가능');
    assert.match(st.next[0], /^DEV: 발행 가능/);

    const issued = await web.call('POST', `/api/projects/${pid}/commands`, { actor: 'owner', action: 'issue', epoch: p.epoch, requestId: 'mcp-1', data: { title: '제목 검색 구현', purpose: '저장 링크를 제목으로 찾는다', boundary: '검색 모듈 안', done: 'SR-001 검증 방법 통과', method: 'SR-001 검증 방법', syrsRef: p.current.syrs, archRef: p.current.arch, syrsIds: ['SR-001'], componentIds: ['CMP-001'] } });
    assert.equal(issued.status, 201, JSON.stringify(issued.body));
    const dev = await mcp.tool('alf_read_dev', { product: pid, ticket: 'DEMO-DEV-001' });
    assert.equal(dev.basis.use, '현재');
    assert.equal(dev.rows[0].syrs.behavior, SYRS.items[0].behavior);
    assert.equal(dev.rows[0].urs[0].acceptance, URS.items[0].acceptance);
    assert.equal(dev.rows[0].components[0].responsibility, ARCH.components[0].responsibility);

    // A new SyRS approval leaves the architecture approval invalid; the issued DEV keeps its basis.
    const sd = await mcp.tool('alf_read_draft', { product: pid, stage: 'syrs' });
    await mcp.tool('alf_update_draft', { product: pid, stage: 'syrs', version: sd.version, upsert: { items: [{ id: 'SR-001', behavior: '제목과 메모에 검색어가 들어간 링크를 반환한다' }] } });
    const oldSyrs = p.current.syrs;
    p = await web.approve(pid, 'syrs');
    st = await mcp.tool('alf_status', { product: pid });
    assert.equal(st.stages[2].state, '승인 무효 (상위 변경)');
    assert.match(st.next[0], /^아키텍처: 승인 무효 \(상위 변경\)/);
    assert.ok(st.stages[2].issues.some((i) => i.code === 'REVISION_MISMATCH'));
    assert.equal(st.dev.state, '차단됨');
    const listed = await mcp.tool('alf_list_dev', { product: pid });
    assert.equal(listed.tickets[0].basis.use, '이전');
    assert.equal(listed.tickets[0].basis.syrsRef, oldSyrs);
    assert.equal((await mcp.tool('alf_read_dev', { product: pid, ticket: 'DEMO-DEV-001' })).rows[0].syrs.behavior, SYRS.items[0].behavior);
  } finally {
    assert.equal(await mcp.close(), 0);
    await web.close();
  }
});
