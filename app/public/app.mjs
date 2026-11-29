// ALF SC-07 1차 데모 UI. 모든 사용자 텍스트는 textContent로만 출력한다.
const STAGES = ['urs', 'syrs', 'arch', 'dev'];
const STAGE_NAME = { urs: 'URS', syrs: 'SyRS', arch: '아키텍처', dev: 'DEV 티켓' };
const STAGE_FULL = { urs: '사용자 요구사항(URS)', syrs: '시스템 요구사항(SyRS)', arch: '아키텍처', dev: '로컬 DEMO DEV 티켓' };

const st = {
  actors: [], projects: [], project: null, actor: 'owner', stage: 'urs',
  work: {}, workMeta: {}, reasons: { urs: '데모 승인: 내용 확인', syrs: '데모 승인: 내용 확인', arch: '데모 승인: 내용 확인' },
  dev: null, devPid: null, result: {}, busy: false, newName: '',
};
const root = document.getElementById('app');
const live = document.getElementById('live');
let uid = 0;

// ---------- DOM helpers ----------
function h(tag, p, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(p || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = true;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    e.append(typeof kid === 'object' ? kid : document.createTextNode(String(kid)));
  }
  return e;
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const fmt = (at) => { const d = new Date(at); return isNaN(d) ? String(at ?? '') : d.toLocaleString('ko-KR'); };
const actorLabel = (id) => st.actors.find((a) => a.id === id)?.label || id || '';
const say = (m) => { live.textContent = ''; setTimeout(() => { live.textContent = m; }, 30); };

function field(label, control) {
  const id = 'f' + (++uid);
  control.id = id;
  return h('div', { class: 'field' }, h('label', { for: id }, label), control);
}
function input(value, on, attrs) {
  return h('input', { type: 'text', value: value ?? '', oninput: (e) => on(e.target.value), ...attrs });
}
function area(value, on) {
  return h('textarea', { value: value ?? '', oninput: (e) => on(e.target.value) });
}
function select(options, value, on, attrs) {
  // options: [[value,label]]
  const s = h('select', { onchange: (e) => on(e.target.value), ...attrs });
  fillOptions(s, options, value);
  return s;
}
function fillOptions(s, options, value) {
  s.textContent = '';
  const list = options.slice();
  if (value && !list.some(([v]) => v === value)) list.push([value, value + ' (목록에 없음)']);
  for (const [v, l] of list) s.append(h('option', { value: v }, l));
  s.value = value ?? '';
}
function checks(options, selected, on) {
  const sel = new Set(selected || []);
  const all = options.slice();
  for (const v of sel) if (!all.some(([o]) => o === v)) all.push([v, v + ' (없음)']);
  if (!all.length) return h('p', { class: 'muted' }, '선택할 항목이 없습니다.');
  return h('div', { class: 'checks', role: 'group' }, all.map(([v, l]) => {
    const c = h('input', { type: 'checkbox', checked: sel.has(v), onchange: (e) => {
      if (e.target.checked) sel.add(v); else sel.delete(v);
      on([...sel]);
    } });
    return h('label', {}, c, l);
  }));
}
function issuesList(issues) {
  if (!issues || !issues.length) return null;
  return h('ul', {}, issues.map((i) => h('li', {}, h('code', {}, i.code), ' ', i.field ? '[' + i.field + '] ' : '', i.message)));
}

// ---------- API ----------
async function api(path, opts) {
  try {
    const res = await fetch(path, opts);
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    if (!res.ok) return { ok: false, status: res.status, error: body?.error || { code: 'HTTP_' + res.status, message: '요청이 거절되었습니다.', issues: [] }, project: body?.project };
    return { ok: true, status: res.status, body };
  } catch (e) {
    return { ok: false, status: 0, error: { code: 'NETWORK', message: '서버에 연결하지 못했습니다: ' + e.message, issues: [] } };
  }
}
const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });

async function loadList() {
  const r = await api('/api/projects');
  if (r.ok) { st.actors = r.body.actors || []; st.projects = r.body.projects || []; }
  else st.result.global = r;
}
async function openProject(id) {
  const r = await api('/api/projects/' + encodeURIComponent(id));
  if (r.ok) { st.project = r.body.project; history.replaceState(null, '', '#p=' + encodeURIComponent(id)); st.result = {}; }
  else st.result.global = r;
  render();
}
async function command(key, body) {
  const p = st.project;
  st.busy = true;
  const r = await post('/api/projects/' + encodeURIComponent(p.id) + '/commands', { actor: st.actor, ...body });
  st.busy = false;
  if (r.ok) {
    st.project = r.body.project;
    for (const k of Object.keys(st.result)) if (k !== key) delete st.result[k];
    st.result[key] = { ok: true, body: r.body, action: body.action };
    say('성공');
  } else {
    if (r.project) st.project = r.project;
    st.result[key] = { ok: false, error: r.error, status: r.status, action: body.action };
    say('거절: ' + r.error.message);
  }
  return r;
}

const AUDIT_ACTION = { create: '제품 등록', save: '초안 저장', approve: '데모 승인', issue: 'DEMO DEV 발행' };
const AUDIT_OUTCOME = { success: '성공' };
const AUDIT_KEY = { name: '이름', syrsRef: 'SyRS 근거', archRef: '아키텍처 근거' };
function showValue(v, action) {
  if (v == null) return '-';
  if (typeof v === 'number' && action === 'save') return 'v' + v;
  if (typeof v !== 'object') return String(v);
  const parts = Object.entries(v).map(([k, x]) => (AUDIT_KEY[k] || STAGE_NAME[k] || k) + ': ' + (x ?? '없음'));
  return parts.length ? parts.join(', ') : '-';
}

// ---------- derived ----------
function approvalOf(stage, ref) { return st.project.approvals[stage]?.find((a) => a.id === ref) || null; }
function snap(stage) { const ref = st.project.current[stage]; return ref ? approvalOf(stage, ref)?.data || null : null; }
function stageStatus(s) {
  const p = st.project;
  if (s === 'dev') return p.gates.dev.ok ? ['ok', '발행 가능'] : ['block', '차단됨'];
  if (p.effective[s]) return ['ok', '승인 유효'];
  if (p.current[s]) return ['warn', '승인 무효 (상위 변경)'];
  return p.gates[s].ok ? ['info', '승인 가능'] : ['block', '보완 필요'];
}
function syncWork() {
  const p = st.project;
  for (const s of ['urs', 'syrs', 'arch']) {
    const key = p.id + ':' + p.drafts[s].version;
    if (st.workMeta[s] !== key) { st.work[s] = clone(p.drafts[s].data); st.workMeta[s] = key; }
  }
  if (st.devPid !== p.id) { st.dev = blankDev(); st.devPid = p.id; }
}
const isDirty = (s) => JSON.stringify(st.work[s]) !== JSON.stringify(st.project.drafts[s].data);
function blankDev() {
  return { title: '', purpose: '', boundary: '', done: '', method: '', syrsRef: '', archRef: '', syrsIds: [], componentIds: [], requestId: newRequestId() };
}
function newRequestId() { return (crypto.randomUUID ? crypto.randomUUID() : 'r-' + Date.now() + '-' + Math.random().toString(36).slice(2)); }
function nextId(prefix, used, pad = 2) {
  let n = used.length + 1, id;
  do { id = prefix + String(n++).padStart(pad, '0'); } while (used.includes(id));
  return id;
}
function nextStep() {
  const p = st.project;
  if (!p.effective.urs) return ['urs', p.current.urs ? 'URS 승인이 무효입니다. 다시 저장하고 승인하세요.' : '1단계: URS 초안을 확인하고 승인하세요.'];
  if (!p.effective.syrs) return ['syrs', '2단계: SyRS의 URS 연결을 현재 승인본으로 맞추고 승인하세요.'];
  if (!p.effective.arch) return ['arch', '3단계: 아키텍처의 SyRS 연결을 현재 승인본으로 맞추고 승인하세요.'];
  if (!p.tickets.length) return ['dev', '4단계: DEV 폼을 채우고 로컬 DEMO DEV 티켓을 발행하세요.'];
  return ['dev', '모든 단계가 완료되었습니다. 아래 기록에서 추적과 감사 로그를 확인하세요.'];
}

// ---------- result box ----------
function resultBox(key) {
  const r = st.result[key];
  if (!r) return null;
  if (r.ok) {
    const b = r.body;
    const msg = r.action === 'save' ? '초안을 저장했습니다.' : r.action === 'approve' ? '데모 승인을 기록했습니다.' : b.replayed ? '같은 요청이 재전송되어 기존 티켓을 돌려받았습니다.' : '티켓을 발행했습니다.' + (b.ticket ? ' ' + b.ticket.id : '');
    return h('div', { class: 'alert good', role: 'status' }, msg);
  }
  const e = r.error;
  return h('div', { class: 'alert err', role: 'alert' },
    h('strong', {}, '서버가 거절했습니다 (' + (r.status || '연결 실패') + ') '), h('code', {}, e.code), ' ' + e.message, issuesList(e.issues));
}

// ---------- forms ----------
function listBlock(title, items, addLabel, onAdd, renderItem) {
  return h('div', {}, h('h3', {}, title),
    items.map((it, i) => renderItem(it, i)),
    h('button', { type: 'button', class: 'small', onclick: onAdd }, '+ ' + addLabel));
}
function removeBtn(label, onclick) {
  return h('button', { type: 'button', class: 'small danger', onclick, 'aria-label': label + ' 삭제' }, '삭제');
}
function catOptions(d) { return (d.categories || []).map((c) => [c.id, c.id + (c.name ? ' · ' + c.name : '')]); }
function refreshCatSelects(d) {
  for (const s of document.querySelectorAll('select[data-catsel]')) {
    const idx = Number(s.dataset.catsel);
    fillOptions(s, catOptions(d), d.items[idx]?.category);
  }
}

function ursForm(d) {
  d.categories ||= []; d.items ||= [];
  return h('div', {},
    h('div', { class: 'row' }, field('목적', area(d.purpose, (v) => { d.purpose = v; })), field('사용자', area(d.users, (v) => { d.users = v; })), field('시나리오', area(d.scenario, (v) => { d.scenario = v; }))),
    listBlock('분류', d.categories, '분류 추가', () => { d.categories.push({ id: nextId('cat-', d.categories.map((c) => c.id), 1), name: '' }); render(); },
      (c, i) => h('div', { class: 'item' }, h('div', { class: 'row' },
        field('분류 ID', input(c.id, (v) => { c.id = v; refreshCatSelects(d); })),
        field('분류 이름', input(c.name, (v) => { c.name = v; refreshCatSelects(d); })),
        h('div', { class: 'field' }, removeBtn('분류 ' + (i + 1), () => { d.categories.splice(i, 1); render(); }))))),
    listBlock('요구사항', d.items, '요구사항 추가', () => { d.items.push({ id: nextId('UR-', d.items.map((c) => c.id)), title: '', category: d.categories[0]?.id || '', context: '', outcome: '', acceptance: '' }); render(); },
      (it, i) => h('div', { class: 'item' },
        h('div', { class: 'item-head' }, h('strong', {}, it.id || '새 요구사항'), removeBtn('요구사항 ' + (it.id || i + 1), () => { d.items.splice(i, 1); render(); })),
        h('div', { class: 'row' },
          field('ID', input(it.id, (v) => { it.id = v; })),
          field('제목', input(it.title, (v) => { it.title = v; })),
          field('분류', select(catOptions(d), it.category, (v) => { it.category = v; }, { 'data-catsel': String(i) }))),
        field('맥락', area(it.context, (v) => { it.context = v; })),
        field('기대 결과', area(it.outcome, (v) => { it.outcome = v; })),
        field('수용 기준', area(it.acceptance, (v) => { it.acceptance = v; })))));
}

function refSelect(label, stageUp, value, on) {
  const p = st.project, cur = p.current[stageUp];
  const opts = [['', '(연결 안 함)']];
  for (const a of p.approvals[stageUp] || []) opts.push([a.id, a.id + (a.id === cur ? ' · 현재' : ' · 이전')]);
  if (cur && !opts.some(([v]) => v === cur)) opts.push([cur, cur + ' · 현재']);
  const s = select(opts, value, on);
  return h('div', {}, field(label, s),
    h('div', { class: 'btns' },
      h('button', { type: 'button', class: 'small', onclick: () => { on(cur || ''); render(); } }, cur ? '현재 ' + STAGE_NAME[stageUp] + ' 연결: ' + cur : '현재 ' + STAGE_NAME[stageUp] + ' 없음 (먼저 승인 필요)')));
}

function syrsForm(d) {
  d.categories ||= []; d.items ||= [];
  const upSnap = (d.ursRef && approvalOf('urs', d.ursRef)?.data) || null;
  const ursOpts = ((upSnap || st.work.urs).items || []).map((i) => [i.id, i.id + ' ' + (i.title || '')]);
  return h('div', {},
    refSelect('연결할 URS 승인본', 'urs', d.ursRef, (v) => { d.ursRef = v; }),
    listBlock('분류', d.categories, '분류 추가', () => { d.categories.push({ id: nextId('cat-', d.categories.map((c) => c.id), 1), name: '' }); render(); },
      (c, i) => h('div', { class: 'item' }, h('div', { class: 'row' },
        field('분류 ID', input(c.id, (v) => { c.id = v; refreshCatSelects(d); })),
        field('분류 이름', input(c.name, (v) => { c.name = v; refreshCatSelects(d); })),
        h('div', { class: 'field' }, removeBtn('분류 ' + (i + 1), () => { d.categories.splice(i, 1); render(); }))))),
    listBlock('시스템 요구사항', d.items, '시스템 요구사항 추가', () => { d.items.push({ id: nextId('SR-', d.items.map((c) => c.id)), title: '', category: d.categories[0]?.id || '', ursIds: [], condition: '', behavior: '', method: '' }); render(); },
      (it, i) => h('div', { class: 'item' },
        h('div', { class: 'item-head' }, h('strong', {}, it.id || '새 항목'), removeBtn('시스템 요구사항 ' + (it.id || i + 1), () => { d.items.splice(i, 1); render(); })),
        h('div', { class: 'row' },
          field('ID', input(it.id, (v) => { it.id = v; })),
          field('제목', input(it.title, (v) => { it.title = v; })),
          field('분류', select(catOptions(d), it.category, (v) => { it.category = v; }, { 'data-catsel': String(i) }))),
        h('div', { class: 'field' }, h('label', {}, '추적할 URS 항목'), checks(ursOpts, it.ursIds, (v) => { it.ursIds = v; })),
        field('조건', area(it.condition, (v) => { it.condition = v; })),
        field('동작', area(it.behavior, (v) => { it.behavior = v; })),
        field('검증 방법', area(it.method, (v) => { it.method = v; })))));
}

function archForm(d) {
  d.components ||= [];
  const upSnap = (d.syrsRef && approvalOf('syrs', d.syrsRef)?.data) || null;
  const srOpts = ((upSnap || st.work.syrs).items || []).map((i) => [i.id, i.id + ' ' + (i.title || '')]);
  return h('div', {},
    refSelect('연결할 SyRS 승인본', 'syrs', d.syrsRef, (v) => { d.syrsRef = v; }),
    field('시스템 경계', area(d.boundary, (v) => { d.boundary = v; })),
    listBlock('구성요소', d.components, '구성요소 추가', () => { d.components.push({ id: nextId('CMP-', d.components.map((c) => c.id)), name: '', responsibility: '', interfaces: '', syrsIds: [] }); render(); },
      (c, i) => h('div', { class: 'item' },
        h('div', { class: 'item-head' }, h('strong', {}, c.id || '새 구성요소'), removeBtn('구성요소 ' + (c.id || i + 1), () => { d.components.splice(i, 1); render(); })),
        h('div', { class: 'row' }, field('ID', input(c.id, (v) => { c.id = v; })), field('이름', input(c.name, (v) => { c.name = v; }))),
        field('책임', area(c.responsibility, (v) => { c.responsibility = v; })),
        field('인터페이스', area(c.interfaces, (v) => { c.interfaces = v; })),
        h('div', { class: 'field' }, h('label', {}, '충족하는 SyRS 항목'), checks(srOpts, c.syrsIds, (v) => { c.syrsIds = v; })))));
}

function draftPanel(s) {
  const p = st.project, dr = p.drafts[s], dirty = isDirty(s);
  const form = s === 'urs' ? ursForm : s === 'syrs' ? syrsForm : archForm;
  const [cls, label] = stageStatus(s);
  const g = p.gates[s];
  return h('section', { class: 'card', 'aria-labelledby': 'ph' },
    h('div', { class: 'panel-head' }, h('h2', { id: 'ph' }, STAGE_FULL[s]), h('span', { class: 'badge ' + cls }, label)),
    h('p', { class: 'muted cur' }, '초안 v' + dr.version + (dr.updatedBy ? ' · 마지막 수정: ' + actorLabel(dr.updatedBy) : '') + ' · 현재 승인본: ' + (p.current[s] || '없음') + (dirty ? ' · 저장하지 않은 변경 있음' : '')),
    form(st.work[s]),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'primary', disabled: st.busy, onclick: async () => { await command(s + ':save', { action: 'save', stage: s, version: dr.version, data: st.work[s] }); render(); } }, '초안 저장'),
      h('span', { class: 'muted' }, '버전 v' + dr.version + ' 기준으로 저장됩니다.')),
    resultBox(s + ':save'),
    h('div', { class: 'approve-bar' },
      h('div', {}, field('승인 사유', input(st.reasons[s], (v) => { st.reasons[s] = v; }))),
      h('button', { type: 'button', class: 'primary', disabled: st.busy, onclick: async () => { await command(s + ':approve', { action: 'approve', stage: s, version: dr.version, epoch: p.epoch, reason: st.reasons[s] }); render(); } }, '데모 승인 (v' + dr.version + ')')),
    dirty ? h('div', { class: 'alert note' }, '저장하지 않은 변경은 승인되지 않습니다. 승인은 서버에 저장된 v' + dr.version + ' 기준입니다.') : null,
    resultBox(s + ':approve'),
    h('h3', {}, '승인 게이트 점검'),
    g.ok ? h('p', { class: 'muted' }, '서버 게이트를 통과했습니다.') : h('div', { class: 'alert err' }, '서버가 보고한 차단 사유', issuesList(g.issues)));
}

function devPrefill() {
  const p = st.project, d = st.dev, sy = snap('syrs'), ar = snap('arch');
  d.syrsRef = p.current.syrs || '';
  d.archRef = p.current.arch || '';
  d.syrsIds = (sy?.items || []).map((i) => i.id);
  d.componentIds = (ar?.components || []).map((c) => c.id);
  d.title = p.name + ' 첫 구현 티켓';
  d.purpose = (sy?.items || []).map((i) => i.id + ' ' + i.title).join(', ') || '승인된 SyRS 구현';
  d.boundary = ar?.boundary || '';
  d.done = '선택한 SyRS 항목의 검증 방법을 로컬에서 모두 통과한다.';
  d.method = '선택한 SyRS의 검증 방법에 따라 확인한다.';
  d.requestId = newRequestId();
  delete st.result.dev;
}

function devPanel() {
  const p = st.project, d = st.dev, g = p.gates.dev;
  const [cls, label] = stageStatus('dev');
  const bump = () => { d.requestId = newRequestId(); delete st.result.dev; };
  const sy = (d.syrsRef && approvalOf('syrs', d.syrsRef)?.data) || snap('syrs') || p.drafts.syrs.data;
  const ar = (d.archRef && approvalOf('arch', d.archRef)?.data) || snap('arch') || p.drafts.arch.data;
  const refOpts = (stage) => [['', '(선택 안 함)'], ...(p.approvals[stage] || []).map((a) => [a.id, a.id + (a.id === p.current[stage] ? ' · 현재' : ' · 이전')])];
  const text = (key, lab) => field(lab, area(d[key], (v) => { d[key] = v; bump(); }));
  return h('section', { class: 'card', 'aria-labelledby': 'ph' },
    h('div', { class: 'panel-head' }, h('h2', { id: 'ph' }, STAGE_FULL.dev), h('span', { class: 'badge ' + cls }, label)),
    h('p', { class: 'muted cur' }, '로컬 DEMO DEV 서버에서만 발행되는 시연용 티켓입니다. 게이트가 차단 상태여도 호출해 서버의 거절 사유를 확인할 수 있습니다.'),
    h('div', { class: 'btns' },
      h('button', { type: 'button', onclick: () => { devPrefill(); render(); } }, '현재 승인본으로 자동 채우기'),
      h('button', { type: 'button', onclick: () => { d.syrsRef = ''; d.archRef = ''; d.syrsIds = []; d.componentIds = []; bump(); render(); } }, '시험: 참조 비우기'),
      h('button', { type: 'button', onclick: () => { d.syrsIds = [...d.syrsIds, 'SR-99']; d.componentIds = [...d.componentIds, 'NOPE-99']; bump(); render(); } }, '시험: 없는 ID 추가')),
    h('div', { class: 'row', style: null },
      field('티켓 제목', input(d.title, (v) => { d.title = v; bump(); }))),
    h('div', { class: 'row' },
      field('SyRS 승인본', select(refOpts('syrs'), d.syrsRef, (v) => { d.syrsRef = v; bump(); render(); })),
      field('아키텍처 승인본', select(refOpts('arch'), d.archRef, (v) => { d.archRef = v; bump(); render(); }))),
    text('purpose', '목적'), text('boundary', '작업 범위'), text('done', '완료 기준'), text('method', '검증 방법'),
    h('div', { class: 'field' }, h('label', {}, '대상 SyRS 항목'), checks((sy.items || []).map((i) => [i.id, i.id + ' ' + (i.title || '')]), d.syrsIds, (v) => { d.syrsIds = v; bump(); })),
    h('div', { class: 'field' }, h('label', {}, '대상 구성요소'), checks((ar.components || []).map((c) => [c.id, c.id + ' ' + (c.name || '')]), d.componentIds, (v) => { d.componentIds = v; bump(); })),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'primary', disabled: st.busy, onclick: async () => {
      const r = await command('dev', { action: 'issue', epoch: p.epoch, requestId: d.requestId, data: { title: d.title, purpose: d.purpose, boundary: d.boundary, done: d.done, method: d.method, syrsRef: d.syrsRef, archRef: d.archRef, syrsIds: d.syrsIds, componentIds: d.componentIds } });
      if (r.ok && !r.body.replayed) d.requestId = newRequestId();
      render();
    } }, '티켓 발행 요청')),
    resultBox('dev'),
    h('h3', {}, 'DEV 게이트 점검'),
    g.ok ? h('p', { class: 'muted' }, '서버 게이트를 통과했습니다.') : h('div', { class: 'alert err' }, '서버가 보고한 차단 사유', issuesList(g.issues)));
}

// ---------- records ----------
function approvalsCard() {
  const p = st.project;
  return h('section', { class: 'card' }, h('h2', {}, '현재와 승인 이력'),
    STAGES.slice(0, 3).map((s) => {
      const list = (p.approvals[s] || []).slice().reverse();
      const [cls, label] = stageStatus(s);
      return h('div', {}, h('h3', {}, STAGE_NAME[s] + ' '), h('p', { class: 'muted' }, '현재: ', p.current[s] || '없음', ' ', h('span', { class: 'badge ' + cls }, label)),
        list.length ? h('ul', { class: 'list' }, list.map((a) => h('li', {},
          h('strong', {}, a.id), a.id === p.current[s] ? ' ' : '', a.id === p.current[s] ? h('span', { class: 'badge ok' }, '현재') : '',
          h('dl', { class: 'kv' }, h('dt', {}, '승인자'), h('dd', {}, actorLabel(a.actor)), h('dt', {}, '시각'), h('dd', {}, fmt(a.at)), h('dt', {}, '사유'), h('dd', {}, a.reason)),
          h('details', {}, h('summary', {}, '승인 시점 스냅샷'), h('pre', {}, JSON.stringify(a.data, null, 2)))))) : h('p', { class: 'muted' }, '승인 기록이 없습니다.'));
    }));
}
function ticketsCard() {
  const p = st.project;
  return h('section', { class: 'card' }, h('h2', {}, 'DEV 티켓 (' + p.tickets.length + ')'),
    p.tickets.length ? h('ul', { class: 'list' }, p.tickets.slice().reverse().map((t) => h('li', {},
      h('strong', {}, t.title), ' ', h('code', {}, t.id),
      h('dl', { class: 'kv' },
        h('dt', {}, '발행'), h('dd', {}, fmt(t.issuedAt) + ' · ' + actorLabel(t.actor)),
        h('dt', {}, '목적'), h('dd', {}, t.purpose), h('dt', {}, '작업 범위'), h('dd', {}, t.boundary),
        h('dt', {}, '완료 기준'), h('dd', {}, t.done), h('dt', {}, '검증 방법'), h('dd', {}, t.method),
        h('dt', {}, 'URS 참조'), h('dd', {}, t.trace?.ursRef || ''), h('dt', {}, 'SyRS 참조'), h('dd', {}, t.trace?.syrsRef || t.syrsRef),
        h('dt', {}, '아키텍처 참조'), h('dd', {}, t.trace?.archRef || t.archRef)),
      h('div', { class: 'tablewrap' }, h('table', {}, h('caption', { class: 'sr-only' }, '추적 행'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'SyRS'), h('th', { scope: 'col' }, 'URS'), h('th', { scope: 'col' }, '구성요소'))),
        h('tbody', {}, (t.trace?.rows || []).map((r) => h('tr', {}, h('td', {}, r.syrsId), h('td', {}, (r.ursIds || []).join(', ')), h('td', {}, (r.componentIds || []).join(', ')))))))))) : h('p', { class: 'muted' }, '발행된 티켓이 없습니다.'));
}
function auditCard() {
  const rows = st.project.audit.map((a, i) => [a, i]).sort((x, y) => (new Date(x[0].at) - new Date(y[0].at)) || x[1] - y[1]).map((x) => x[0]);
  return h('section', { class: 'card' }, h('h2', {}, '감사 기록 (시간순)'),
    rows.length ? h('ol', { class: 'list' }, rows.map((a) => h('li', {},
      h('strong', {}, AUDIT_ACTION[a.action] || a.action), ' ', h('span', { class: 'badge ' + (/ok|success|accept|성공|승인/i.test(a.outcome) && !/reject|denied|fail/i.test(a.outcome) ? 'ok' : 'block') }, AUDIT_OUTCOME[a.outcome] || a.outcome),
      h('dl', { class: 'kv' }, h('dt', {}, '시각'), h('dd', {}, fmt(a.at)), h('dt', {}, '행위자'), h('dd', {}, actorLabel(a.actor)), h('dt', {}, '대상'), h('dd', {}, STAGE_NAME[a.target] || a.target || ''),
        a.reason ? [h('dt', {}, '사유'), h('dd', {}, a.reason)] : null,
        a.before != null || a.after != null ? [h('dt', {}, '변경'), h('dd', {}, showValue(a.before, a.action) + ' → ' + showValue(a.after, a.action))] : null)))) : h('p', { class: 'muted' }, '기록이 없습니다.'));
}

// ---------- side ----------
function sidebar() {
  const p = st.project;
  return h('aside', { class: 'side', 'aria-label': '제품과 행위자' },
    h('section', { class: 'card' }, h('h2', {}, '제품'),
      field('제품 선택', select(st.projects.map((x) => [x.id, x.name + ' (' + x.id + ')']), p?.id || '', (v) => openProject(v))),
      h('p', { class: 'muted' }, p ? '범위 ' + p.scope + ' · 승인 변경 ' + p.epoch + '회' : '제품이 없습니다.')),
    h('section', { class: 'card' }, h('h2', {}, '행위자 (로컬 페르소나)'),
      field('현재 행위자', select(st.actors.map((a) => [a.id, a.label + ' (' + a.id + ')']), st.actor, (v) => { st.actor = v; st.result = {}; render(); })),
      h('p', { class: 'muted' }, '실제 인증이 아닌 시연용 역할 선택입니다. 권한이 없는 역할로도 요청해 서버의 거절을 확인할 수 있습니다.')),
    h('section', { class: 'card' }, h('h2', {}, '새 제품 등록'),
      field('제품 이름', input(st.newName, (v) => { st.newName = v; })),
      h('div', { class: 'btns' },
        h('button', { type: 'button', onclick: () => createProject(false) }, '빈 제품 만들기'),
        h('button', { type: 'button', onclick: () => createProject(true) }, '샘플로 만들기')),
      resultBox('create')));
}
async function createProject(sample) {
  const r = await post('/api/projects', { name: st.newName, actor: st.actor, sample });
  if (r.ok) {
    st.result = { create: { ok: true, body: r.body, action: 'save' } };
    st.newName = '';
    await loadList();
    st.project = r.body.project; st.stage = 'urs';
    history.replaceState(null, '', '#p=' + encodeURIComponent(st.project.id));
    say('제품을 만들었습니다');
  } else {
    st.result.create = { ok: false, error: r.error, status: r.status };
  }
  render();
}

// ---------- main render ----------
function render() {
  const y = window.scrollY;
  root.textContent = '';
  if (st.result.global && !st.project) {
    root.append(h('div', { class: 'content' }, h('div', { class: 'alert err', role: 'alert' }, st.result.global.error.message)));
    return;
  }
  if (st.project) syncWork();
  const p = st.project;
  const main = h('main', { id: 'main', class: 'content', tabindex: '-1' });
  if (!p) {
    main.append(h('section', { class: 'card' }, h('h2', {}, '제품이 없습니다'), h('p', { class: 'muted' }, '왼쪽에서 샘플 또는 빈 제품을 만드세요.')));
  } else {
    const [next, msg] = nextStep();
    main.append(
      h('div', { class: 'card guide' }, h('p', {}, msg), next !== st.stage ? h('button', { type: 'button', class: 'primary', onclick: () => { st.stage = next; render(); } }, STAGE_NAME[next] + ' 단계로 이동') : null),
      h('nav', { 'aria-label': '단계' }, h('ol', { class: 'stepper' }, STAGES.map((s, i) => {
        const [cls, label] = stageStatus(s);
        return h('li', {}, h('button', { type: 'button', class: 'step', 'aria-current': s === st.stage ? 'step' : null, onclick: () => { st.stage = s; render(); } },
          h('span', { class: 'n' }, (i + 1) + '단계'), h('span', { class: 't' }, STAGE_NAME[s]), h('span', { class: 'badge ' + cls }, label)));
      }))),
      st.stage === 'dev' ? devPanel() : draftPanel(st.stage),
      h('div', { class: 'records' }, approvalsCard(), ticketsCard()),
      auditCard());
  }
  root.append(sidebar(), main);
  window.scrollTo(0, y);
}

// ---------- boot ----------
(async function boot() {
  await loadList();
  const hashId = decodeURIComponent((location.hash.match(/p=([^&]+)/) || [])[1] || '');
  const id = st.projects.find((x) => x.id === hashId)?.id || st.projects.find((x) => x.id === 'sample')?.id || st.projects[0]?.id;
  if (id) await openProject(id); else render();
})();
