import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DemoError, actorFor, auditEvent, execute, projectRecord, projectView } from './core.mjs';
import { sampleName } from './seed.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// The web console and the MCP server share this file unless ALF_DB is set.
export const defaultDatabaseFile = () => process.env.ALF_DB || process.env.ALF_DEMO_DB || resolve(here, '.local/alf.sqlite3');

export function createStore(filename, { beforeAuditedWrite } = {}) {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS project (id TEXT PRIMARY KEY, payload TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, project_id TEXT NOT NULL REFERENCES project(id), payload TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS audit_by_project ON audit(project_id,seq);`);
  const select = db.prepare('SELECT payload FROM project WHERE id=?');
  const insert = db.prepare('INSERT INTO project(id,payload) VALUES(?,?)');
  const replace = db.prepare('UPDATE project SET payload=? WHERE id=?');
  const auditInsert = db.prepare('INSERT INTO audit(project_id,payload) VALUES(?,?)');
  const history = db.prepare('SELECT payload FROM audit WHERE project_id=? ORDER BY seq');
  const all = db.prepare('SELECT payload FROM project ORDER BY rowid');
  const owner = actorFor('owner', 'create');
  const read = id => {const p = select.get(id);return p ? JSON.parse(p.payload) : null;};
  const view = p => projectView(p, history.all(p.id).map(a => JSON.parse(a.payload)));
  function atomic(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function append(p, event) {
    try {
      beforeAuditedWrite?.(event); // Internal test hook, not reachable by HTTP.
      auditInsert.run(p.id, JSON.stringify(event));
    } catch {
      throw new DemoError(503, 'AUDIT_UNAVAILABLE', '감사 기록을 저장하지 못해 공식 상태가 바뀌지 않았습니다. 다시 시도하세요.');
    }
  }
  atomic(() => {
    if (!select.get('sample')) {
      const p = projectRecord({ name: sampleName, sample:true, id:'sample', actor:owner });
      insert.run(p.id, JSON.stringify(p));
      append(p, auditEvent(owner,'create',p.id,'가상 샘플 제품을 등록했습니다.',null,{name:p.name}));
    }
  });
  let open = true;
  return {
    close: () => { if (open) { open = false; db.close(); } },
    projects() { return all.all().map(r => { const {id,name,scope} = JSON.parse(r.payload);return {id,name,scope}; }); },
    get(id) { const p = read(id); return p ? view(p) : null; },
    create(body) {
      return atomic(() => {
        const actor = actorFor(body.actor,'create');
        const p = projectRecord({name:body.name,sample:body.sample,actor});
        insert.run(p.id, JSON.stringify(p));
        append(p,auditEvent(actor,'create',p.id,'데모 제품을 등록했습니다.',null,{name:p.name}));
        return view(p);
      });
    },
    // Runs a draft save on an in-memory copy and returns the resulting view. Nothing is written.
    previewDraft(id, actor, stage, data) {
      const p = read(id);
      if(!p) throw new DemoError(404,'NOT_FOUND','데모 제품을 찾을 수 없습니다.');
      execute(p, { actor, action:'save', stage, version:p.drafts[stage]?.version, data });
      return projectView(p, []);
    },
    command(id, body) {
      return atomic(() => {
        const p = read(id);
        if(!p) throw new DemoError(404,'NOT_FOUND','데모 제품을 찾을 수 없습니다.');
        const {ticket,replayed,event} = execute(p, body);
        if(event){
          replace.run(JSON.stringify(p),p.id);
          append(p,event);
        }
        return { project:view(p), ...(ticket ? {ticket,replayed} : {}) };
      });
    },
  };
}
