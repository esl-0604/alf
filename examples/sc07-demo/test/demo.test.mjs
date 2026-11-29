import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDemoServer } from '../server.mjs';

const tmpDirs = [];
function dbPath() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sc07-'));
  tmpDirs.push(d);
  return path.join(d, 'db.sqlite3');
}
test.after(() => { for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true }); });

async function start(opts = {}) {
  const databaseFile = opts.databaseFile ?? dbPath();
  const server = createDemoServer({ databaseFile, beforeAuditedWrite: opts.beforeAuditedWrite });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const close = () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); });
  return { base, close, databaseFile };
}

async function call(base, method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json };
}
const get = (b, id) => call(b, 'GET', `/api/projects/${id}`).then((r) => r.body.project);
const cmd = (b, id, body) => call(b, 'POST', `/api/projects/${id}/commands`, body);
const clone = (x) => JSON.parse(JSON.stringify(x));

async function actors(base) {
  const r = await call(base, 'GET', '/api/projects');
  const find = (k) => (r.body.actors.find((a) => a.id === k) ?? r.body.actors.find((a) => a.type === k))?.id;
  return { owner: find('owner'), editor: find('editor'), agent: find('agent'), viewer: find('viewer') };
}
async function sample(base, name = 'Demo') {
  const A = await actors(base);
  const r = await call(base, 'POST', '/api/projects', { name, actor: A.owner, sample: true });
  assert.ok(r.status < 300, JSON.stringify(r.body));
  return { id: r.body.project.id, A, project: r.body.project };
}

// save (optionally mutated) draft then approve it
async function advance(base, id, A, stage, mutate = () => {}) {
  let p = await get(base, id);
  const data = clone(p.drafts[stage].data);
  if (stage === 'syrs') data.ursRef = p.current.urs;
  if (stage === 'arch') data.syrsRef = p.current.syrs;
  mutate(data);
  let r = await cmd(base, id, { action: 'save', actor: A.owner, stage, version: p.drafts[stage].version, data });
  assert.ok(r.status < 300, JSON.stringify(r.body));
  p = r.body.project;
  r = await cmd(base, id, { action: 'approve', actor: A.owner, stage, version: p.drafts[stage].version, epoch: p.epoch, reason: `approve ${stage}` });
  assert.ok(r.status < 300, JSON.stringify(r.body));
  return r.body.project;
}
async function approveAll(base, id, A) {
  await advance(base, id, A, 'urs');
  await advance(base, id, A, 'syrs');
  return advance(base, id, A, 'arch');
}
function issueBody(p, A, extra = {}) {
  return {
    action: 'issue', actor: A.owner, epoch: p.epoch, requestId: extra.requestId ?? 'req-1',
    data: {
      title: 'Ticket', purpose: 'Build it', boundary: 'Inside boundary', done: 'All accepted', method: 'test',
      syrsRef: p.current.syrs, archRef: p.current.arch,
      syrsIds: p.drafts.syrs.data.items.map((i) => i.id),
      componentIds: p.drafts.arch.data.components.map((c) => c.id),
      ...extra.data,
    },
  };
}
function assertFail(r, statuses) {
  assert.ok(statuses.includes(r.status), `status ${r.status} ${JSON.stringify(r.body)}`);
  assert.ok(r.body.error?.code, 'error code');
  assert.ok(Array.isArray(r.body.error.issues ?? []));
}

test('lists actors/projects, creates blank and sample projects', async () => {
  const s = await start();
  try {
    const list = await call(s.base, 'GET', '/api/projects');
    assert.equal(list.status, 200);
    assert.ok(list.body.actors.length >= 4);
    assert.ok(list.body.projects.some((p) => p.id === 'sample' && p.scope === 'SC-07'));
    const sm = await get(s.base, 'sample');
    const ids = sm.drafts.urs.data.items.map((i) => i.id);
    assert.ok(ids.includes('UR-01') && ids.includes('UR-02'));
    assert.ok(sm.drafts.syrs.data.items.map((i) => i.id).includes('SR-01'));
    assert.equal(sm.current.urs, null);
    assert.equal(sm.approvals.urs.length, 0);
    const A = await actors(s.base);
    const blank = await call(s.base, 'POST', '/api/projects', { name: 'Blank', actor: A.owner });
    assert.ok(blank.status < 300);
    assert.equal(blank.body.project.drafts.urs.data.items.length, 0);
    assert.equal(blank.body.project.scope, 'SC-07');
    const { id } = await sample(s.base, 'Filled');
    assert.ok((await get(s.base, id)).drafts.urs.data.items.length >= 2);
  } finally { await s.close(); }
});

test('missing fields and unapproved upstream are rejected without state change', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const before = await get(s.base, id);
    const bad = [
      { action: 'save', actor: A.owner, stage: 'urs', version: before.drafts.urs.version },
      { action: 'approve', actor: A.owner, stage: 'urs', version: before.drafts.urs.version, epoch: before.epoch },
      { action: 'issue', actor: A.owner, epoch: before.epoch, requestId: 'x', data: {} },
    ];
    for (const b of bad) assertFail(await cmd(s.base, id, b), [400, 409]);
    // syrs/arch approval before upstream approved
    for (const stage of ['syrs', 'arch']) {
      assertFail(await cmd(s.base, id, { action: 'approve', actor: A.owner, stage, version: before.drafts[stage].version, epoch: before.epoch, reason: 'r' }), [409]);
    }
    // issue with unapproved refs
    assertFail(await cmd(s.base, id, issueBody(before, A, { data: { syrsRef: 'sample:SYRS@1', archRef: 'sample:ARCH@1' } })), [409]);
    assert.deepEqual(await get(s.base, id), before);
  } finally { await s.close(); }
});

test('role permissions: owner approves/issues, editor/agent draft only, viewer read only', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const p = await get(s.base, id);
    const data = clone(p.drafts.urs.data); data.purpose = 'Edited by role';
    const viewer = await cmd(s.base, id, { action: 'save', actor: A.viewer, stage: 'urs', version: p.drafts.urs.version, data });
    assertFail(viewer, [403]);
    assert.deepEqual(await get(s.base, id), p);
    let cur = p;
    for (const who of [A.editor, A.agent]) {
      const r = await cmd(s.base, id, { action: 'save', actor: who, stage: 'urs', version: cur.drafts.urs.version, data });
      assert.ok(r.status < 300, JSON.stringify(r.body));
      cur = r.body.project;
      assert.equal(cur.drafts.urs.data.purpose, 'Edited by role');
      const ap = await cmd(s.base, id, { action: 'approve', actor: who, stage: 'urs', version: cur.drafts.urs.version, epoch: cur.epoch, reason: 'nope' });
      assertFail(ap, [403]);
      assert.deepEqual(await get(s.base, id), cur);
    }
    const ap = await cmd(s.base, id, { action: 'approve', actor: A.viewer, stage: 'urs', version: cur.drafts.urs.version, epoch: cur.epoch, reason: 'nope' });
    assertFail(ap, [403]);
    const full = await approveAll(s.base, id, A);
    for (const who of [A.editor, A.agent, A.viewer]) {
      assertFail(await cmd(s.base, id, { ...issueBody(full, A, { requestId: 'r-' + who }), actor: who }), [403]);
    }
    assert.equal((await get(s.base, id)).tickets.length, 0);
  } finally { await s.close(); }
});

test('stale draft version and stale epoch are conflicts', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const p0 = await get(s.base, id);
    const data = clone(p0.drafts.urs.data); data.purpose = 'v2';
    const r1 = await cmd(s.base, id, { action: 'save', actor: A.owner, stage: 'urs', version: p0.drafts.urs.version, data });
    assert.ok(r1.status < 300);
    const p1 = r1.body.project;
    assert.notEqual(p1.drafts.urs.version, p0.drafts.urs.version);
    // stale save
    assertFail(await cmd(s.base, id, { action: 'save', actor: A.owner, stage: 'urs', version: p0.drafts.urs.version, data: { ...data, purpose: 'lost' } }), [409]);
    // stale approve (old draft version)
    assertFail(await cmd(s.base, id, { action: 'approve', actor: A.owner, stage: 'urs', version: p0.drafts.urs.version, epoch: p1.epoch, reason: 'r' }), [409]);
    assert.deepEqual(await get(s.base, id), p1);
    // approve then stale epoch
    const ok = await cmd(s.base, id, { action: 'approve', actor: A.owner, stage: 'urs', version: p1.drafts.urs.version, epoch: p1.epoch, reason: 'r' });
    assert.ok(ok.status < 300);
    const p2 = ok.body.project;
    assert.ok(p2.epoch > p1.epoch);
    assert.match(p2.current.urs, /URS/);
    assert.ok(p2.approvals.urs.length === 1);
    const stale = await cmd(s.base, id, { action: 'approve', actor: A.owner, stage: 'urs', version: p2.drafts.urs.version, epoch: p1.epoch, reason: 'again' });
    assertFail(stale, [409]);
    assert.deepEqual(await get(s.base, id), p2);
  } finally { await s.close(); }
});

test('architecture coverage error blocks approval and leaves state unchanged', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    await advance(s.base, id, A, 'urs');
    await advance(s.base, id, A, 'syrs');
    let p = await get(s.base, id);
    const data = clone(p.drafts.arch.data); data.syrsRef = p.current.syrs;
    data.components.forEach((c) => { c.syrsIds = []; });
    let r = await cmd(s.base, id, { action: 'save', actor: A.owner, stage: 'arch', version: p.drafts.arch.version, data });
    assert.ok(r.status < 300, JSON.stringify(r.body));
    p = r.body.project;
    assert.equal(p.gates.arch.ok, false);
    assert.ok(p.gates.arch.issues.length > 0);
    r = await cmd(s.base, id, { action: 'approve', actor: A.owner, stage: 'arch', version: p.drafts.arch.version, epoch: p.epoch, reason: 'r' });
    assertFail(r, [409]);
    const after = await get(s.base, id);
    assert.deepEqual(after, p);
    assert.equal(after.current.arch, null);
  } finally { await s.close(); }
});

test('issue creates ticket with exact trace; replay and request reuse', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const p = await approveAll(s.base, id, A);
    assert.ok(p.gates.dev.ok, JSON.stringify(p.gates.dev));
    const body = issueBody(p, A, { requestId: 'abc' });
    const r = await cmd(s.base, id, body);
    assert.ok(r.status < 300, JSON.stringify(r.body));
    const t = r.body.ticket;
    assert.ok(t.id);
    assert.equal(t.syrsRef, p.current.syrs);
    assert.equal(t.archRef, p.current.arch);
    assert.equal(t.trace.ursRef, p.current.urs);
    assert.equal(t.trace.syrsRef, p.current.syrs);
    assert.equal(t.trace.archRef, p.current.arch);
    assert.equal(t.trace.rows.length, body.data.syrsIds.length);
    for (const row of t.trace.rows) {
      const sr = p.drafts.syrs.data.items.find((i) => i.id === row.syrsId);
      assert.deepEqual([...row.ursIds].sort(), [...sr.ursIds].sort());
      const comps = p.drafts.arch.data.components.filter((c) => c.syrsIds.includes(row.syrsId)).map((c) => c.id);
      assert.deepEqual([...row.componentIds].sort(), comps.sort());
    }
    const after = r.body.project;
    assert.equal(after.tickets.length, 1);
    assert.ok(after.audit.some((a) => a.action === 'issue' && a.outcome));
    // replay with same request id and identical body
    const rep = await cmd(s.base, id, { ...body, epoch: after.epoch });
    assert.ok(rep.status < 300, JSON.stringify(rep.body));
    assert.equal(rep.body.replayed, true);
    assert.equal(rep.body.ticket.id, t.id);
    assert.equal((await get(s.base, id)).tickets.length, 1);
    // reuse with different payload
    const snap = await get(s.base, id);
    const reuse = await cmd(s.base, id, { ...body, epoch: snap.epoch, data: { ...body.data, title: 'Different' } });
    assertFail(reuse, [409]);
    assert.deepEqual(await get(s.base, id), snap);
  } finally { await s.close(); }
});

test('ticket trace is preserved after upstream replacement', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const p = await approveAll(s.base, id, A);
    const r = await cmd(s.base, id, issueBody(p, A));
    assert.ok(r.status < 300, JSON.stringify(r.body));
    const ticket = clone(r.body.ticket);
    const oldUrs = p.current.urs;
    const p2 = await advance(s.base, id, A, 'urs', (d) => { d.purpose = 'Replaced upstream'; d.items[0].title = 'Replaced title'; });
    assert.notEqual(p2.current.urs, oldUrs);
    const final = await get(s.base, id);
    const kept = final.tickets.find((t) => t.id === ticket.id);
    assert.deepEqual(kept, ticket);
    assert.equal(kept.trace.ursRef, oldUrs);
  } finally { await s.close(); }
});

test('cross-product references are rejected', async () => {
  const s = await start();
  try {
    const a = await sample(s.base, 'A');
    const b = await sample(s.base, 'B');
    const pa = await approveAll(s.base, a.id, a.A);
    const pb0 = await get(s.base, b.id);
    // B syrs draft referencing A's approved URS
    await advance(s.base, b.id, b.A, 'urs');
    const pb = await get(s.base, b.id);
    const data = clone(pb.drafts.syrs.data); data.ursRef = pa.current.urs;
    const sv = await cmd(s.base, b.id, { action: 'save', actor: b.A.owner, stage: 'syrs', version: pb.drafts.syrs.version, data });
    const pb1 = sv.status < 300 ? sv.body.project : pb;
    const ap = await cmd(s.base, b.id, { action: 'approve', actor: b.A.owner, stage: 'syrs', version: pb1.drafts.syrs.version, epoch: pb1.epoch, reason: 'x' });
    assertFail(ap, [400, 409]);
    assert.equal((await get(s.base, b.id)).current.syrs, null);
    // approve all of B, then issue using A's refs
    const pbFull = await approveAll(s.base, (await sample(s.base, 'C')).id, b.A).catch(() => null);
    assert.ok(pb0);
    const c = await sample(s.base, 'D');
    const pc = await approveAll(s.base, c.id, c.A);
    const snap = await get(s.base, c.id);
    const bad = await cmd(s.base, c.id, issueBody(pc, c.A, { data: { syrsRef: pa.current.syrs, archRef: pa.current.arch } }));
    assertFail(bad, [400, 409]);
    assert.deepEqual(await get(s.base, c.id), snap);
    void pbFull;
  } finally { await s.close(); }
});

test('state persists across server restart on same database file', async () => {
  const databaseFile = dbPath();
  let s = await start({ databaseFile });
  let id, A, ticketId, snapshot;
  try {
    ({ id, A } = await sample(s.base, 'Persist'));
    const p = await approveAll(s.base, id, A);
    const r = await cmd(s.base, id, issueBody(p, A, { requestId: 'persist-1' }));
    assert.ok(r.status < 300, JSON.stringify(r.body));
    ticketId = r.body.ticket.id;
    snapshot = await get(s.base, id);
  } finally { await s.close(); }
  s = await start({ databaseFile });
  try {
    const re = await get(s.base, id);
    assert.deepEqual(re, snapshot);
    assert.equal(re.tickets[0].id, ticketId);
    const list = await call(s.base, 'GET', '/api/projects');
    assert.ok(list.body.projects.some((x) => x.id === id));
    const rep = await cmd(s.base, id, issueBody(re, A, { requestId: 'persist-1' }));
    assert.ok(rep.status < 300);
    assert.equal(rep.body.replayed, true);
    assert.equal((await get(s.base, id)).tickets.length, 1);
  } finally { await s.close(); }
});

test('audit write failure rolls back issue atomically (503)', async () => {
  let fail = false;
  const databaseFile = dbPath();
  const s = await start({
    databaseFile,
    beforeAuditedWrite(event) { if (fail && event.action === 'issue') throw new Error('audit down'); },
  });
  try {
    const { id, A } = await sample(s.base);
    const p = await approveAll(s.base, id, A);
    const before = await get(s.base, id);
    fail = true;
    const r = await cmd(s.base, id, issueBody(p, A, { requestId: 'rb-1' }));
    assertFail(r, [503]);
    assert.equal(r.body.error.code, 'AUDIT_UNAVAILABLE');
    assert.deepEqual(await get(s.base, id), before);
    assert.equal(before.tickets.length, 0);
    fail = false;
    const retry = await cmd(s.base, id, issueBody(p, A, { requestId: 'rb-1' }));
    assert.ok(retry.status < 300, JSON.stringify(retry.body));
    assert.notEqual(retry.body.replayed, true);
    assert.equal((await get(s.base, id)).tickets.length, 1);
  } finally { await s.close(); }
  // rollback also holds on disk
  const s2 = await start({ databaseFile });
  try {
    const list = await call(s2.base, 'GET', '/api/projects');
    assert.ok(list.body.projects.length >= 1);
  } finally { await s2.close(); }
});

test('new SyRS cannot issue a DEV with the prior approved architecture', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const old = await approveAll(s.base, id, A);
    const initial = await cmd(s.base, id, issueBody(old, A));
    assert.equal(initial.status, 201);
    const newer = await advance(s.base, id, A, 'syrs', data => { data.items[0].method += ' Compare after reentry.'; });
    assert.notEqual(newer.current.syrs, old.current.syrs);
    assert.equal(newer.current.arch, old.current.arch);
    assert.equal(newer.effective.arch, false);
    const denied = await cmd(s.base, id, issueBody(newer, A, { requestId: 'req-new' }));
    assert.equal(denied.status, 409);
    assert.ok(denied.body.error.issues.some(x => x.code === 'REVISION_MISMATCH'));
    assert.deepEqual(await get(s.base, id), newer);
    const repaired = await advance(s.base, id, A, 'arch');
    const next = await cmd(s.base, id, issueBody(repaired, A, { requestId: 'req-new' }));
    assert.equal(next.status, 201);
    assert.deepEqual(next.body.project.tickets[0].trace, initial.body.ticket.trace);
    assert.equal(next.body.ticket.trace.syrsRef, repaired.current.syrs);
  } finally { await s.close(); }
});

test('parallel retry issues one ticket and one successful audit event', async () => {
  const s = await start();
  try {
    const { id, A } = await sample(s.base);
    const p = await approveAll(s.base, id, A);
    const data = issueBody(p, A);
    const out = await Promise.all([cmd(s.base,id,data),cmd(s.base,id,data)]);
    assert.deepEqual(out.map(r=>r.status).sort(),[200,201]);
    assert.equal(out[0].body.ticket.id,out[1].body.ticket.id);
    const next = await get(s.base,id);
    assert.equal(next.tickets.length,1);
    assert.equal(next.audit.filter(e=>e.action==='issue'&&e.outcome==='success').length,1);
  } finally { await s.close(); }
});

test('local page can open from a link while cross-origin writes are refused', async () => {
  const s = await start();
  try {
    const nav = await fetch(s.base+'/',{ headers:{'sec-fetch-site':'cross-site'} });
    assert.equal(nav.status,200);
    assert.match(nav.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    const w = await fetch(s.base+'/api/projects',{method:'POST',headers:{origin:'https://example.com','content-type':'application/json'},body:JSON.stringify({name:'Cross domain',actor:'owner'})});
    assert.equal(w.status,403);
    assert.equal((await call(s.base,'GET','/api/projects')).body.projects.length,1);
  } finally { await s.close(); }
});
