{
const $ = id => document.getElementById(id);
const real = kids => kids.flat(9).filter(k => k != null && k !== false && k !== '');
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...real(kids)); return e; };
const put = (e, ...kids) => e.replaceChildren(...real(kids));
const btn = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);
const link = (href, t) => el('a', { href, target: '_blank', rel: 'noopener' }, t);
const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && +d.slice(0, 4) > 1900;
const wd = d => '일월화수목금토'[weekday(d)] + '요일';
let toastT; const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3400); };
async function copy(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast('복사할 수 없습니다. 글을 직접 선택해 복사하십시오.'); } }
const commas = i => { const n = digits(i.value); i.value = n ? n.toLocaleString('ko-KR') : ''; return n; };

// ── 상태 ── 새로 고침에는 남고 탭을 닫으면 지워진다. 계속 저장은 이용자가 켤 때만 한다.
const KEY = 'honso-v2', OLD = 'honso-v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const newCase = (name, side = 'claim') => ({ id: uid(), name, side, stage: 0, f: { today }, ev: [], tl: [], due: [], todo: {} });
const fresh = () => { const c = newCase('사건 1'); return { v: 2, cur: c.id, cases: [c], find: { side: 'claim' }, doc: 'suit', ai: 'sort', io: {} }; };
let S = fresh(), cap = {}, example = false;
const C = () => S.cases.find(c => c.id === S.cur) || S.cases[0];
const FREE = ['cAmt', 'cOth', 'cEl', 'dKind', 'dGot', 'iAmt', 'iRate', 'iFrom', 'iTo', 'iServed', 'jAddr', 'kText', 'aiText'];
const snap = () => { for (const id of FREE) S.io[id] = $(id).type === 'checkbox' ? $(id).checked : $(id).value; return S; };
const store = (k, v) => { for (const s of ['sessionStorage', 'localStorage']) try { v && (s === 'sessionStorage' || $('keep').checked) ? window[s].setItem(k, v) : window[s].removeItem(k); } catch { } };
const save = () => { window.claude?.hot?.snapshot?.(snap); store(KEY, JSON.stringify(snap())); };
const str = (x, n = 20000) => typeof x === 'string' ? x.slice(0, n) : '';
function cleanCase(c) { // 저장 파일이나 옛 형식에서 온 값은 글자만 골라 받는다
  const n = newCase(str(c?.name, 60) || '이름 없는 사건', c?.side === 'received' ? 'received' : 'claim'), rows = (a, ks) => Array.isArray(a) ? a.slice(0, 200).map(r => Object.fromEntries(ks.map(k => [k, str(r?.[k], 2000)]))) : [];
  for (const [k, v] of Object.entries(c?.f || {})) if (typeof v === 'string') n.f[k] = str(v);
  n.ev = rows(c?.ev, ['name', 'date', 'author', 'aim']); n.tl = rows(c?.tl, ['date', 'text']); n.due = rows(c?.due, ['date', 'title']).filter(d => valid(d.date));
  n.stage = Math.min(STAGES[n.side].length - 1, Math.max(0, c?.stage | 0)); for (const [k, v] of Object.entries(c?.todo || {})) if (v === true) n.todo[k] = true;
  if (typeof c?.id === 'string') n.id = str(c.id, 20); return n;
}
function migrate(d) { // 첫 버전에서 저장한 내용
  const o = d.docs || {}, side = ['answer', 'objection'].includes(d.doc) ? 'received' : 'claim', c = newCase('이전에 작성한 사건', side), cl = CLAIMS[o.claim] ? o.claim : 'loan';
  for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && v && k !== 'evidence') { if (SHARED.has(k)) c.f[k] = v; else { c.f[`c.${cl}.${k}`] = v; if (DOCS[d.doc]) c.f[`${d.doc}.${k}`] = v; } }
  if (o.plName && side === 'received') c.f.youName = o.plName;
  c.ev = lines(o.evidence).map(name => ({ name, date: '', author: '', aim: '' }));
  return { ...fresh(), cur: c.id, cases: [c], doc: DOCS[d.doc] ? d.doc : 'suit', io: d.io || {} };
}
function load(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.docs) return migrate(d);
  if (d.v !== 2 || !Array.isArray(d.cases) || !d.cases.length) return null;
  const n = { ...fresh(), ...d, cases: d.cases.map(cleanCase) }; n.find = d.find || { side: 'claim' }; n.io = d.io || {};
  if (!n.cases.some(c => c.id === n.cur)) n.cur = n.cases[0].id; if (!DOCS[n.doc]) n.doc = 'suit'; if (!AI_TASKS[n.ai]) n.ai = 'sort'; return n;
}
async function download(filename, data, type) {
  const blob = new Blob([data], { type });
  if (window.claude?.use) {
    if (!cap.downloads) return toast('여기서는 파일을 받을 수 없습니다.');
    try { await cap.downloads.save({ filename, data: blob }); toast('파일을 저장했습니다.'); } catch (e) { if (e.code !== 'declined') toast('파일을 저장하지 못했습니다. 잠시 뒤 다시 시도하십시오.'); } return;
  }
  const u = URL.createObjectURL(blob), a = el('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4);
}
const safe = s => s.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim() || '사건';

// ── 화면 이동 ──
const VIEWS = ['home', 'find', 'case', 'write', 'calc', 'check', 'ai', 'help'];
function show() {
  const h = location.hash.slice(1); if (h === 'main') return;
  const v = VIEWS.includes(h) ? h : 'home';
  for (const x of VIEWS) $('v-' + x).hidden = x !== v;
  document.querySelectorAll('nav a').forEach(a => { const on = a.hash === '#' + v; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 40; });
  if (v === 'case') drawCase(); if (v === 'write') drawDoc();
  scrollTo(0, 0);
}
const go = v => { if (location.hash === '#' + v) show(); else location.hash = v; };
function openDoc(id, set = {}) { S.doc = id; example = false; Object.assign(C().f, set); if (DOCS[id].side) C().side = DOCS[id].side; save(); go('write'); }

// ── 절차 안내 ──
function question(title, key, opts) {
  return el('fieldset', {}, el('legend', {}, title), el('div', { className: 'opt' }, ...opts.map(([v, t]) => btn(t, () => { if (key === 'side') S.find = { side: v }; else S.find[key] = v; find(); save(); $('findQ').querySelector(`[data-o="${key}-${v}"]`)?.focus(); }, { ariaPressed: String(S.find[key] === v), 'data-o': `${key}-${v}` }))));
}
const YN = [['yes', '예'], ['no', '아니요']];
function find() {
  const f = S.find, claim = f.side !== 'received', parts = [question('어떤 상황입니까', 'side', [['claim', '청구하려고 합니다'], ['received', '서류를 받았습니다']]), question(claim ? '분쟁 유형' : '받은 문서', 'kind', Object.entries(claim ? KINDS : RECEIVED).map(([k, v]) => [k, v.label]))];
  if (claim && f.kind) {
    parts.push(el('label', { htmlFor: 'fAmt' }, '청구금액(원)', el('input', { id: 'fAmt', inputMode: 'numeric', value: f.amount ? f.amount.toLocaleString('ko-KR') : '', placeholder: '예: 5,000,000', oninput: e => { f.amount = commas(e.target); answer(); save(); } })));
    if (f.kind === 'deposit') parts.push(question('아직 그 주택에 거주합니까', 'living', YN));
    if (!['wage', 'fraud'].includes(f.kind)) parts.push(question('상대방의 주소를 압니까', 'addr', YN), question('상대방이 청구를 다툴 것 같습니까', 'fight', [...YN, ['idk', '모르겠습니다']]));
    parts.push(question('소멸시효가 걱정됩니까', 'old', YN), question('상대방이 재산을 처분할 우려가 있습니까', 'hide', YN));
  }
  put($('findQ'), parts); answer();
}
function answer() {
  const f = S.find, r = findRoute(f), a = $('findA');
  if (!r) return put(a, el('div', { className: 'ans' }, el('p', { style: 'margin:0' }, '유형을 선택하면 절차, 비용, 필요한 증거가 표시됩니다.')));
  const set = {}; if (r.claim) set.claim = r.claim; if (r.amount) set.amount = r.amount.toLocaleString('ko-KR'); if (['order', 'recommend'].includes(r.okind)) set['objection.okind'] = r.okind;
  const start = () => { const c = newCase(`${(f.side === 'received' ? RECEIVED : KINDS)[f.kind].label} 사건`, f.side); Object.assign(c.f, set); const e = C(); if (S.cases.length === 1 && Object.keys(e.f).length < 2 && !e.ev.length) S.cases = [c]; else S.cases.push(c); S.cur = c.id; save(); go('case'); };
  const c = r.cost && r.amount ? courtCost(r.amount, r.cost, true) : null;
  put(a, el('div', { className: 'ans' }, el('h2', {}, r.head), r.why && el('p', {}, r.why), r.warn.map(w => el('p', { className: 'red' }, w)),
    el('ol', { className: 'steps' }, ...r.steps.map(s => el('li', {}, s.t, s.doc && el('div', {}, btn(`${DOCS[s.doc].name} 작성`, () => openDoc(s.doc, set), { className: 'lnk' }))))),
    r.lawyer && f.kind === 'police' ? null : el('div', { className: 'bar' }, btn('이 내용으로 사건 만들기', start, { className: 'btn' }), r.docs[0] && f.side === 'received' && btn(`${DOCS[r.docs[0]].name} 작성`, () => openDoc(r.docs[0], set), { className: 'btn line' }), r.due && btn('제출기한 계산', () => { $('dKind').value = r.due; due(); go('calc'); }, { className: 'btn line' })),
    c && [el('h3', {}, '법원에 납부할 금액'), el('p', { className: 'sum' }, '약 ' + won(c.total)), el('p', {}, `전자소송, 상대방 1명 기준입니다. 인지액 ${won(c.stamp)}, 송달료 ${won(c.service)}이며 남은 송달료는 환급됩니다.`)],
    r.tip && [el('h3', {}, '유의사항'), el('p', {}, r.tip)], r.proof && [el('h3', {}, '준비할 증거'), el('ul', {}, ...r.proof.map(x => el('li', {}, x)))], r.limit && [el('h3', {}, '소멸시효'), el('p', {}, r.limit)], r.help && [el('h3', {}, r.help[0]), el('p', {}, r.help[1])]));
}

// ── 사건 관리 ──
const cell = (row, k, label, o = {}) => el('input', { value: row[k] || '', ariaLabel: label, placeholder: o.ph || label, type: o.type || 'text', oninput: e => { row[k] = e.target.value; save(); } });
const rowTools = (list, i) => el('span', { className: 'ic' }, i > 0 && btn('위로', () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; save(); drawCase(); }, { ariaLabel: `${i + 1}번째 항목 위로` }), btn('삭제', () => { list.splice(i, 1); save(); drawCase(); }, { ariaLabel: `${i + 1}번째 항목 삭제` }));
function drawPicker() { put($('caseSel'), S.cases.map(c => el('option', { value: c.id, selected: c.id === S.cur }, c.name))); }
function drawCase() {
  drawPicker();
  const c = C(), st = STAGES[c.side], mark = c.side === 'received' ? '을' : '갑', next = c.due.filter(d => d.date >= today).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const add = (list, row, sel) => () => { list.push(row); save(); drawCase(); [...document.querySelectorAll(sel)].pop()?.querySelector('input')?.focus(); };
  const title = el('input', { id: 'cName', value: c.name, oninput: e => { c.name = e.target.value || '이름 없는 사건'; drawPicker(); save(); } });
  const left = next && daysBetween(today, next.date);
  put($('caseBox'),
    next ? el('div', { className: 'next' }, el('b', {}, left ? `${left}일 남음` : '오늘 마감'), el('strong', {}, next.title), el('span', {}, `${krDate(next.date)} ${wd(next.date)}`)) : el('div', { className: 'next' }, el('strong', {}, '등록된 기한이 없습니다'), el('span', {}, '법원 문서를 받으면 송달일부터 등록하십시오.'), btn('제출기한 계산', () => go('calc'), { className: 'btn inv' })),
    el('div', { className: 'stages', role: 'group', ariaLabel: '진행 단계' }, ...st.map((s, i) => { const done = s.todo.filter((_, j) => c.todo[`${c.side}.${i}.${j}`]).length; return btn('', () => { c.stage = i; save(); drawCase(); }, { ariaPressed: String(i === c.stage), className: i < c.stage ? 'past' : '' }).appendChild(el('span', {}, s.name, el('small', {}, `${done}/${s.todo.length} 완료`))).parentNode; })),
    el('ul', { className: 'todo' }, ...st[c.stage].todo.map(([t, d], j) => { const k = `${c.side}.${c.stage}.${j}`; return el('li', {}, el('label', { className: 'chk', htmlFor: 't-' + j }, el('input', { id: 't-' + j, type: 'checkbox', checked: !!c.todo[k], onchange: e => { e.target.checked ? c.todo[k] = true : delete c.todo[k]; save(); drawCase(); $('t-' + j)?.focus(); } }), t), d && btn('작성', () => openDoc(d), { className: 'lnk', ariaLabel: `${DOCS[d].name} 작성` })); })),
    el('div', { className: 'two' }, el('label', { htmlFor: 'cName' }, '사건 이름', title),
      el('label', { htmlFor: 'cSide' }, '내 지위', el('select', { id: 'cSide', onchange: e => { c.side = e.target.value; c.stage = 0; save(); drawCase(); } }, el('option', { value: 'claim', selected: c.side === 'claim' }, '원고(청구하는 쪽)'), el('option', { value: 'received', selected: c.side === 'received' }, '피고(청구받은 쪽)')))),
    el('section', { className: 'sect' }, el('h2', {}, '증거'), el('p', {}, `등록한 순서대로 ${mark} 제1호증부터 번호가 붙고, 서면과 증거설명서에 자동으로 들어갑니다. 파일은 저장하지 않습니다.`),
      c.ev.length > 0 && el('div', { className: 'ev evh' }, ...['호증', '서증명', '작성일', '작성자', '입증취지'].map(t => el('span', {}, t))), c.ev.map((e, i) => el('div', { className: 'ev' }, el('strong', {}, `${mark} 제${i + 1}호증`), cell(e, 'name', '서증명', { ph: '예: 계좌이체 확인증' }), cell(e, 'date', '작성일', { type: 'date' }), cell(e, 'author', '작성자', { ph: '예: ○○은행' }), cell(e, 'aim', '입증취지', { ph: '예: 돈을 보낸 사실' }), rowTools(c.ev, i))),
      el('div', { className: 'bar', style: 'margin-top:14px' }, btn('증거 추가', add(c.ev, { name: '', date: '', author: '', aim: '' }, '.ev:not(.t):not(.d):not(.evh)'), { className: 'btn line' }), c.ev.length > 0 && btn('증거설명서 보기', () => openDoc('evlist'), { className: 'btn line' }))),
    el('section', { className: 'sect' }, el('h2', {}, '사건 경과'), el('p', {}, '날짜와 사실을 적어 두면 소장의 청구원인이나 준비서면에 불러올 수 있습니다.'),
      c.tl.map((e, i) => el('div', { className: 'ev t' }, cell(e, 'date', '날짜', { type: 'date' }), cell(e, 'text', '있었던 사실', { ph: '예: 피고가 문자메시지로 이번 달 안에 갚겠다고 함' }), rowTools(c.tl, i))),
      el('div', { className: 'bar', style: 'margin-top:14px' }, btn('사실 추가', add(c.tl, { date: '', text: '' }, '.ev.t'), { className: 'btn line' }), c.tl.length > 1 && btn('날짜순 정렬', () => { c.tl.sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); save(); drawCase(); }, { className: 'btn line' }))),
    el('section', { className: 'sect' }, el('h2', {}, '기한'), c.due.map((d, i) => el('div', { className: 'ev d' }, cell(d, 'date', '날짜', { type: 'date' }), cell(d, 'title', '내용'), el('span', { className: d.date < today ? 'red' : 'note' }, valid(d.date) ? d.date < today ? '지남' : `${daysBetween(today, d.date)}일 남음` : ''), rowTools(c.due, i))),
      el('div', { className: 'bar', style: 'margin-top:14px' }, btn('기한 추가', add(c.due, { date: today, title: '변론기일' }, '.ev.d'), { className: 'btn line' }), btn('송달일로 계산', () => go('calc'), { className: 'btn line' }), c.due.length > 0 && btn('달력 파일 받기', () => download(`${safe(c.name)} 기한.ics`, makeIcs(c.due.filter(d => valid(d.date)).map(d => ({ date: d.date, title: `[${c.name}] ${d.title}` })), new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar'), { className: 'btn line' }))),
    el('section', { className: 'sect' }, el('h2', {}, '보관'), el('p', {}, '다른 기기로 옮기거나 보관하려면 파일로 저장하십시오. 이름과 주소가 들어 있으니 안전하게 보관하십시오.'),
      el('div', { className: 'bar' }, btn('사건 파일 저장', () => download(`${safe(c.name)}.json`, JSON.stringify({ honso: 2, case: c }, null, 1), 'application/json'), { className: 'btn line' }), btn('사건 파일 열기', () => pick.click(), { className: 'btn line' }))));
}
const pick = el('input', { type: 'file', accept: '.json,application/json', onchange: async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (d.honso !== 2) throw 0; const c = cleanCase(d.case); c.id = uid(); S.cases.push(c); S.cur = c.id; save(); drawCase(); toast('사건을 불러왔습니다.'); } catch { toast('혼소에서 저장한 사건 파일이 아닙니다.'); } e.target.value = ''; } });

// ── 서면 작성 ──
const vals = () => values(S.doc, C());
function setVal(f, x) { C().f[fieldKey(S.doc, C().f.claim, f)] = x; save(); }
function courtHints(f, v) {
  const names = { youAddr: '상대방 주소지', meAddr: '내 주소지(금전채무의 의무이행지)', place: '임차주택 소재지' }, seen = new Set();
  return f.from.map(k => { const c = findCourt(v[k]); if (!c || seen.has(c)) return null; seen.add(c); return btn(`${c} 적용`, () => { setVal(f, c); $('f-' + f.id).value = c; paper(); }, { className: 'lnk', title: names[k] }).appendChild(el('span', { className: 'hint' }, names[k])).parentNode; });
}
function field(f, v) {
  const id = 'f-' + f.id; let i;
  const on = e => { if (f.type === 'money') commas(e.target); setVal(f, e.target.value); f.type === 'claim' || (S.doc === 'inquiry' && f.id === 'org') ? drawDoc() : paper(); };
  if (f.type === 'area') i = el('textarea', { rows: f.rows || 3, value: v[f.id], oninput: on });
  else if (f.type === 'select' || f.type === 'claim') i = el('select', { onchange: on }, ...(f.type === 'claim' ? Object.entries(CLAIMS).map(([k, c]) => [k, c.name]) : f.options).map(([k, t]) => el('option', { value: k, selected: k === v[f.id] }, t)));
  else i = el('input', { type: { date: 'date', tel: 'tel', time: 'time' }[f.type] || 'text', value: v[f.id], oninput: on });
  if (['money', 'num'].includes(f.type)) i.inputMode = f.type === 'num' ? 'decimal' : 'numeric';
  if (f.ex && !['select', 'claim', 'date', 'time'].includes(f.type)) i.placeholder = '예: ' + f.ex;
  i.id = id;
  const lab = el('label', { htmlFor: id, style: f.type === 'court' || f.tl ? 'margin-bottom:0' : '' }, f.label, f.opt && el('em', {}, ' (선택)'), f.hint && el('small', {}, f.hint), i);
  if (f.type === 'court') return el('div', { style: 'margin-bottom:16px' }, lab, el('div', { id: 'courtHints', 'data-f': f.id }));
  if (f.tl) return el('div', { style: 'margin-bottom:16px' }, lab, btn('사건 경과 불러오기', () => { const t = C().tl.filter(x => x.text.trim()).map(x => `${valid(x.date) ? krDate(x.date) + ' ' : ''}${x.text.trim()}`); if (!t.length) return toast('사건 관리에서 사건 경과를 먼저 등록하십시오.'); i.value = [i.value.trim(), ...t].filter(Boolean).join('\n'); setVal(f, i.value); paper(); }, { className: 'lnk' }));
  lab.className = f.half ? 'half' : ''; return lab;
}
function drawDoc() {
  const d = DOCS[S.doc], v = vals(), groups = Object.groupBy ? Object.groupBy(Object.entries(DOCS), ([, x]) => x.group) : Object.entries(DOCS).reduce((o, e) => ((o[e[1].group] ||= []).push(e), o), {});
  const pickDoc = k => { S.doc = k; example = false; save(); drawDoc(); scrollTo(0, 0); };
  put($('docList'), Object.entries(groups).map(([g, a]) => [el('h3', {}, g), a.map(([k, x]) => btn(x.name, () => pickDoc(k), { ariaPressed: String(k === S.doc) }))]));
  put($('docSel'), Object.entries(groups).map(([g, a]) => el('optgroup', { label: g }, ...a.map(([k, x]) => el('option', { value: k, selected: k === S.doc }, x.name))))); $('docSel').onchange = e => pickDoc(e.target.value);
  const focus = document.activeElement?.id, c = C();
  put($('docForm'), el('div', { className: 'dochead' }, el('h2', {}, d.name), el('p', {}, `${d.desc} 현재 사건: ${c.name}`)),
    docFields(d, v).map(g => el('fieldset', {}, el('legend', {}, g.title), ...g.fields.map(f => field(f, v)))),
    d.ev ? el('fieldset', {}, el('legend', {}, '증거'), el('div', { id: 'f-evidence', tabIndex: -1 }, c.ev.filter(e => e.name.trim()).length ? el('p', {}, `등록된 증거 ${c.ev.filter(e => e.name.trim()).length}건이 서면에 들어갑니다.`) : el('p', {}, '등록된 증거가 없습니다.'), btn('증거 등록·수정', () => go('case'), { className: 'btn line' }))) : null,
    el('fieldset', {}, el('legend', {}, '작성일'), field(F('today', '서면에 기재할 날짜', '', { type: 'date' }), { today: c.f.today ?? today })));
  if (focus?.startsWith('f-')) $(focus)?.focus();
  const n = digits(v.amount), fee = d.fee === 'appeal' ? () => { const a = digits(v.apAmt); return a ? `약 ${won(stampFee(a, 'appeal') + serviceFee(a, 'appeal'))} (인지액 ${won(stampFee(a, 'appeal'))}, 송달료 ${won(serviceFee(a, 'appeal'))})` : '항소심에서 다투는 금액을 입력하면 계산합니다.'; } : d.fee ? () => { if (!n) return '원금을 입력하면 계산합니다.'; const x = courtCost(n, d.fee, true); return `약 ${won(x.total)} (인지액 ${won(x.stamp)}, 송달료 ${won(x.service)}, 전자소송 기준)`; } : () => d.feeText;
  put($('docInfo'), el('dl', { className: 'facts' }, el('dt', {}, '제출처'), el('dd', {}, d.place), fee() && [el('dt', {}, '비용'), el('dd', { id: 'docFee' }, fee())], el('dt', {}, '함께 낼 것'), el('dd', {}, el('ul', {}, ...d.attach.map(x => el('li', {}, x)))), el('dt', {}, '유의사항'), el('dd', {}, el('ul', {}, ...d.tips.map(x => el('li', {}, x))))));
  drawDoc.fee = fee && (d.fee ? () => { const e = $('docFee'), w = vals(); if (!e) return; if (d.fee === 'appeal') { const a = digits(w.apAmt); e.textContent = a ? `약 ${won(stampFee(a, 'appeal') + serviceFee(a, 'appeal'))} (인지액 ${won(stampFee(a, 'appeal'))}, 송달료 ${won(serviceFee(a, 'appeal'))})` : '항소심에서 다투는 금액을 입력하면 계산합니다.'; } else { const m = digits(w.amount); if (!m) { e.textContent = '원금을 입력하면 계산합니다.'; return; } const x = courtCost(m, d.fee, true); e.textContent = `약 ${won(x.total)} (인지액 ${won(x.stamp)}, 송달료 ${won(x.service)}, 전자소송 기준)`; } } : null);
  paper();
}
const blocks = () => DOCS[S.doc].build(example ? sampleValues(S.doc, C().f.claim || 'loan', C().side) : vals());
function paper() {
  const marked = t => t.split(/(［[^］]*］)/).filter(Boolean).map(x => x[0] === '［' ? el('i', {}, x.slice(1, -1)) : x);
  put($('paper'), example && el('p', { className: 'exmark' }, '작성 예시입니다. 입력한 내용은 바뀌지 않습니다.'), blocks().map(b => {
    if (b.table) return el('table', {}, ...b.table.map((r, i) => el('tr', {}, ...r.map(c => el(i ? 'td' : 'th', {}, ...marked(c || ' '))))));
    const p = el('p', { className: [b.align, b.bold && 'b', b.gap && 'g', b.indent && 'n'].filter(Boolean).join(' ') }); if (b.size) p.style.fontSize = b.size * 1.3 + 'px'; p.append(...marked(b.text)); return p;
  }));
  $('docEx').setAttribute('aria-pressed', String(example)); $('docEx').textContent = example ? '내 서면으로 돌아가기' : '작성 예시';
  const v = vals(), h = $('courtHints'); if (h) { const f = docFields(DOCS[S.doc], v).flatMap(g => g.fields).find(x => x.id === h.dataset.f); put(h, courtHints(f, v)); }
  drawDoc.fee?.();
  if (S.doc === 'memo') return put($('docAudit'));
  const r = review(S.doc, v, today), stop = r.filter(x => x.lv === 'stop').length, warn = r.filter(x => x.lv === 'warn').length, cls = { stop: 'stopx', warn: 'warn', ok: 'ok' }, was = $('docAudit').querySelector('details');
  put($('docAudit'), el('details', { className: 'panel', open: was ? was.open : innerWidth > 820 }, el('summary', {}, stop ? `제출 전 점검: 고칠 점 ${stop}건${warn ? `, 확인할 점 ${warn}건` : ''}` : warn ? `제출 전 점검: 확인할 점 ${warn}건` : '제출 전 점검: 발견된 오류가 없습니다'),
    el('ul', { className: 'items' }, ...(r.length ? r : [{ lv: 'ok', t: '형식과 날짜·금액에서 어긋난 점을 찾지 못했습니다. 내용이 사실과 맞는지 다시 읽어 보십시오.' }]).map(x => el('li', { className: cls[x.lv] }, x.t, x.f && btn('이동', () => { if (x.f === 'evidence') return $('f-evidence') ? $('f-evidence').scrollIntoView({ block: 'center' }) : go('case'); const e = $('f-' + x.f); e?.scrollIntoView({ block: 'center' }); e?.focus({ preventScroll: true }); }, { className: 'lnk', ariaLabel: '해당 칸으로 이동' }))))));
}

// ── 계산 ──
function cost() {
  const v = commas($('cAmt')), o = Math.max(1, Math.min(20, +$('cOth').value || 1)), e = $('cEl').checked, out = $('costOut');
  if (!v) return put(out, el('p', {}, '청구금액을 입력하십시오.'));
  const a = courtCost(v, 'order', e, 1, o), b = courtCost(v, 'suit', e, 1, o), max = Math.max(a.total, b.total), w = x => `width:${x / max * 100}%`;
  const bar = (t, c) => el('div', { className: 'hb' }, t, el('div', {}, el('i', { style: w(c.stamp) }), el('i', { style: w(c.service) })), el('b', {}, won(c.total)));
  put(out, el('p', { className: 'sum' }, won(b.total)), el('p', {}, `${v <= RATES.smallClaim ? '소액사건' : '민사'} 소장 접수 시 납부액입니다. 인지액 ${won(b.stamp)}, 송달료 ${won(b.service)}.`), bar('소송', b), bar('지급명령', a), el('p', { className: 'note' }, `짙은 색은 인지액, 옅은 색은 송달료입니다. 송달료는 1회 ${won(RATES.serviceFee)}이며 남으면 환급됩니다.`),
    el('h3', { style: 'margin-top:24px' }, '패소 시 부담할 수 있는 상대방 변호사보수'), el('p', { className: 'sum' }, '기준액 ' + won(lawyerFeeCap(v))), el('p', { className: 'note' }, '전부 패소하고 상대방이 변호사를 선임한 경우의 한 심급 기준액입니다. 실제 지급한 보수가 더 적으면 그 금액까지만 부담하며, 법원이 늘리거나 줄일 수 있습니다.'));
}
function due() {
  const k = DEADLINES[$('dKind').value], g = $('dGot').value; $('dGotL').textContent = k.from || '송달받은 날';
  if (!valid(g)) return put($('dueOut'), el('p', {}, '날짜를 입력하십시오.'));
  const r = deadline(g, k), left = daysBetween(today, r.due);
  put($('dueOut'), el('p', { className: 'sum' }, `${krDate(r.due)} ${wd(r.due)}`), el('p', { className: left < 4 ? 'red' : '' }, left < 0 ? `${k.what}이 ${-left}일 지났습니다. 오늘 132 또는 담당 법원에 구제 방법을 확인하십시오.` : left === 0 ? `${k.what}이 오늘입니다.` : `${k.what}까지 ${left}일 남았습니다.`),
    r.moved && el('p', {}, `만료일 ${krDate(r.raw)}이 주말이어서 다음 월요일로 연장되었습니다.`), k.strict && el('p', {}, '하루라도 지나면 원칙적으로 받아들여지지 않습니다.'),
    btn('현재 사건에 등록', () => { const c = C(); if (c.due.some(d => d.date === r.due && d.title === k.what)) return toast('이미 등록된 기한입니다.'); c.due.push({ date: r.due, title: k.what }); save(); toast(`${c.name}에 기한을 등록했습니다.`); }, { className: 'btn line' }),
    el('p', { className: 'note', style: 'margin-top:14px' }, '송달받은 날은 빼고 계산합니다. 공휴일은 반영하지 않아 실제 기한이 더 늦을 수 있으나, 며칠 여유를 두고 제출하십시오. 전자소송은 문서를 확인한 날에 송달되고, 확인하지 않으면 통지 후 1주가 지난 날에 송달된 것으로 봅니다.'));
}
function interest() {
  const p = commas($('iAmt')), r = +$('iRate').value, a = $('iFrom').value, b = $('iTo').value, s = $('iServed').value, o = $('intOut');
  if (!p || !valid(a) || !valid(b)) return put(o, el('p', {}, '원금과 기산일, 계산 기준일을 입력하십시오.'));
  if (a > b) return put(o, el('p', { className: 'red' }, '계산 기준일이 기산일보다 빠릅니다.'));
  if (valid(s) && s < a) return put(o, el('p', { className: 'red' }, '송달일이 기산일보다 빠릅니다.'));
  const x = claimTotal(p, r, a, valid(s) ? s : '', b);
  put(o, el('p', { className: 'sum' }, won(x.interest)), el('p', {}, `원금을 더하면 ${won(p + x.interest)}입니다.`), el('p', { className: 'note' }, `연 ${r}% × ${x.a.days.toLocaleString('ko-KR')}일 = ${won(x.a.amount)}`, x.b && ` / 송달 다음 날부터 연 ${x.b.rate}% × ${x.b.days.toLocaleString('ko-KR')}일 = ${won(x.b.amount)}`, '. 1년을 365일로 본 단리 계산입니다.'), r > 20 && el('p', { className: 'red' }, '금전 대여의 이자는 연 20%를 넘을 수 없습니다.'));
}
function juris() {
  const t = $('jAddr').value.trim(), c = findCourt(t);
  put($('jOut'), !t ? el('p', { className: 'note' }, '시·도와 시·군·구를 입력하면 지방법원 본원·지원을 찾습니다.') : c ? [el('p', { className: 'sum' }, c), el('p', { className: 'note' }, '소는 원칙적으로 피고 주소지 법원에 제기합니다. 금전 지급을 구하는 소는 의무이행지인 채권자 주소지 법원에도 낼 수 있는 경우가 많습니다. 시·군법원이 있는 지역은 소액사건과 지급명령을 그곳에서 맡으므로 접수 화면의 안내를 확인하십시오.')] : el('p', {}, '한 곳으로 특정되지 않습니다. "경기도 성남시"처럼 시·도와 시·군·구를 함께 입력하십시오.'));
}

// ── 판례 검증 ──
const PORTAL = 'https://portal.scourt.go.kr/pgp/index.on';
function checkView(text) {
  const c = findCases(text, today), l = findLaws(text), bad = [...c, ...l].filter(x => x.level === 'bad').length;
  if (!c.length && !l.length) return el('p', {}, '판례 번호나 법조문을 찾지 못했습니다.');
  const hit = (x, isCase) => el('div', { className: 'hit' }, el('b', {}, x.id), el('span', { className: 'tag' + (x.level === 'bad' ? ' bad' : '') }, x.level === 'bad' ? '오류' : '원문 확인 필요'), isCase && el('p', { className: 'note' }, [x.court, x.kind].filter(Boolean).join(', ')), x.bad.map(t => el('p', { className: 'red' }, t)), (x.warn || []).map(t => el('p', {}, t)), isCase ? btn('번호 복사', () => copy(x.id, '사건번호를 복사했습니다.'), { className: 'lnk' }) : el('p', {}, link(x.url, '조문 원문')));
  return el('div', {}, el('h2', {}, `판례 ${c.length}건, 법조문 ${l.length}건`), el('p', { className: bad ? 'red' : '' }, bad ? `${bad}건은 번호 형식부터 잘못되었습니다. 그대로 제출하지 마십시오.` : '번호 형식의 오류는 없습니다. 실제로 존재하는 판례인지는 별도로 확인해야 합니다.'),
    c.length > 0 && el('p', {}, '법원 ', link(PORTAL, '사법정보공개포털'), '의 허위 사건번호 확인에서 존재 여부를 조회하고, 판결문을 열어 인용한 내용과 같은지 확인하십시오.'), c.map(x => hit(x, true)), l.map(x => hit(x, false)));
}
const runCheck = () => put($('kOut'), $('kText').value.trim() ? checkView($('kText').value) : el('p', {}, '검증할 글을 입력하십시오.'));

// ── AI 검토 ──
let ctl;
function drawAi() { put($('aiTabs'), Object.entries(AI_TASKS).map(([k, x]) => btn(x.name, () => { S.ai = k; drawAi(); idleAi(); save(); }, { ariaPressed: String(k === S.ai) }))); $('aiHint').textContent = AI_TASKS[S.ai].hint; $('aiKindBox').hidden = ['plain', 'polish'].includes(S.ai); }
function caseText() {
  const c = C(), v = values('suit', c), out = [], r = c.side === 'received' ? '피고' : '원고';
  out.push(`내 지위: ${r}`);
  if (c.side !== 'received') out.push(`청구 유형: ${CLAIMS[v.claim].name}`, digits(v.amount) ? `청구금액: ${money(v.amount)}` : '', ...docFields(DOCS.suit, v).flatMap(g => g.fields).filter(f => f.claimField && v[f.id]).map(f => `${f.label}: ${v[f.id]}`));
  for (const k of ['suit.more', 'answer.admit', 'answer.deny', 'answer.why', 'brief.point', 'brief.their', 'brief.reply']) if (c.f[k]) out.push(c.f[k]);
  if (c.tl.length) out.push('사건 경과', ...c.tl.map(t => `- ${t.date} ${t.text}`));
  if (c.ev.length) out.push('증거', ...c.ev.map((e, i) => `- ${i + 1}. ${e.name}${e.aim ? ` (${e.aim})` : ''}`));
  return out.filter(Boolean).join('\n');
}
function aiInput() {
  const raw = $('aiText').value.trim(); if (!raw) { toast('검토할 내용을 입력하십시오.'); $('aiText').focus(); return null; }
  let { text, count } = maskPrivate(raw);
  for (const [k, t] of [['meName', '[본인]'], ['youName', '[상대방]']]) { const n = (C().f[k] || '').trim(); if (n.length > 1 && text.includes(n)) { count += text.split(n).length - 1; text = text.replaceAll(n, t); } }
  if (count) toast(`개인정보 ${count}곳을 가렸습니다.`);
  return { text };
}
// 기본은 규칙으로 읽는 사건 분석. AI는 Claude·서버가 있을 때, 또는 이용자가 시험 기능을 설치했을 때만 쓴다.
const engine = () => cap.sample ? 'claude' : AI_SERVER && !window.claude?.use ? 'server' : localAI.ready && S.ai !== 'plain' ? 'local' : '';
function idleAi() {
  put($('aiOut'), el('div', { className: 'ans' }, el('h2', {}, '분석 방법'), el('p', {}, '사건 분석은 적힌 글에서 날짜, 금액, 증거와 빠진 내용을 찾아 정리합니다. 정해 둔 규칙으로 읽기 때문에 없는 사실을 만들어 내지 않습니다. 대신 표현이 특이하면 놓칠 수 있으므로 결과를 원문과 대조하십시오.'), el('p', { style: 'margin:0' }, '설치가 필요 없고, 입력한 글은 이 기기 밖으로 나가지 않습니다.')));
  drawEngine();
}
function runAnalysis() {
  const t = $('aiText').value.trim(); if (!t) { toast('분석할 내용을 입력하십시오.'); return $('aiText').focus(); }
  const r = analyze(S.ai, t, $('aiKind').value, C().side, today);
  if (r.redirect) return put($('aiOut'), el('div', { className: 'ans' }, el('p', { style: S.ai === 'plain' ? '' : 'margin:0' }, r.redirect), S.ai === 'plain' && btn('사실관계 정리로 분석', () => { S.ai = 'sort'; drawAi(); save(); runAnalysis(); }, { className: 'btn' })));
  const cases = findCases(t, today).length || findLaws(t).length, name = r.claim === 'wage' ? '임금' : CLAIMS[r.claim]?.name;
  put($('aiOut'), el('div', { className: 'ans' }, S.ai !== 'plain' && S.ai !== 'polish' && el('p', { className: 'note' }, `${name} 사건으로 보고 분석했습니다. 다르면 분쟁 유형을 바꾸십시오.`),
    r.out.map((s, i) => [el('h3', { style: i ? '' : 'margin-top:0' }, s.h), s.text ? el('div', { className: 'reply', style: 'background:var(--bg)' }, s.text) : el('ul', { className: 'found' }, ...s.items.map(x => el('li', { className: x.lv || '' }, x.b && el('b', {}, x.b), x.t && el('span', {}, x.t), x.note && el('small', {}, x.note), (x.doc || x.due) && el('div', { className: 'bar', style: 'margin:10px 0 0' }, x.doc && btn(`${DOCS[x.doc].name} 작성`, () => openDoc(x.doc), { className: 'btn line' }), x.due && btn('제출기한 계산', () => { $('dKind').value = x.due; due(); go('calc'); }, { className: 'btn line' })))))])),
    el('div', { className: 'bar', style: 'margin-top:16px' }, btn('결과 복사', () => copy(analysisText(r), '분석 결과를 복사했습니다.'), { className: 'btn line' })), cases > 0 && checkView(t));
}
async function clearModels() { try { const k = (await caches.keys()).filter(x => x.startsWith('webllm')); await Promise.all(k.map(x => caches.delete(x))); localAI.engine = localAI.ready = null; toast(k.length ? '내려받은 AI 파일을 삭제했습니다.' : '삭제할 AI 파일이 없습니다.'); drawEngine(); } catch { toast('삭제하지 못했습니다. 브라우저 설정에서 이 사이트의 데이터를 지우십시오.'); } }
async function drawEngine() {
  const e = engine(), box = $('aiEngine'); $('aiGo').hidden = !e;
  $('privacy').textContent = AI_SERVER && !window.claude?.use ? '서면과 사건 내용은 이 기기에만 있습니다. AI 검토를 요청한 글은 가림 처리한 뒤 AI 서버와 Anthropic으로 전송됩니다.' : '작성한 내용은 서버로 전송되지 않습니다. 질문을 복사해 다른 AI에 붙여 넣으면 그 AI로 전달됩니다.';
  if (e === 'claude') return put(box, el('p', { className: 'note' }, 'AI 검토 요청은 Claude가 답하며, 이용자의 Claude 사용량이 쓰입니다.'));
  if (e === 'server') return put(box, el('p', { className: 'note' }, 'AI 검토를 요청하면 개인정보를 가린 글이 AI 서버로 전송됩니다.'));
  if (window.claude?.use) return put(box);
  const s = await localAI.support(), had = await (globalThis.caches?.keys?.() || Promise.resolve([])).then(k => k.some(x => x.startsWith('webllm')), () => false);
  if (cap.sample || (!s.ok && !had)) return put(box);
  const open = box.querySelector('details')?.open, m = LOCAL_MODELS.strong;
  put(box, el('details', { className: 'engine', open: !!open || had }, el('summary', {}, '시험 기능: 기기 내 AI'), el('p', {}, '이 브라우저에서 실행되는 공개 모델입니다. 작은 모델이라 내용을 잘못 이해하거나 같은 말을 되풀이할 수 있습니다. 소송 서면에는 그대로 쓰지 마십시오.'),
    localAI.ready ? el('p', { className: 'note' }, `준비되었습니다. 한 번에 약 ${LOCAL_LIMIT.toLocaleString()}자까지 검토합니다. 법원 문서 풀이에는 사용할 수 없습니다.`) : null,
    el('div', { className: 'bar' }, s.ok && !localAI.ready && btn(`설치 (${m.size}, ${m.memory})`, () => install('strong'), { className: 'btn line' }), had && btn('내려받은 AI 파일 삭제', clearModels, { className: 'btn line' }))));
}
async function install(k) {
  const bar = el('progress', { max: 1, value: 0, ariaLabel: '내려받기 진행률' }), t = el('p', { className: 'note', role: 'status' }, '준비하고 있습니다.');
  put($('aiEngine'), el('div', { className: 'engine' }, el('h2', {}, '기기 내 AI를 설치하고 있습니다'), t, bar));
  try { await localAI.load(k, p => { bar.value = p; t.textContent = `${Math.round(p * 100)}% 진행했습니다. 이 화면을 닫지 마십시오.`; }); toast('기기 내 AI가 준비되었습니다.'); await drawEngine(); }
  catch (e) { console.error(e); await drawEngine(); toast('설치하지 못했습니다. 저장 공간과 그래픽 메모리를 확인하십시오.'); }
}
async function askAi() {
  const e = engine(), q = aiInput(); if (!q || !e) return;
  if (e === 'local' && q.text.length > LOCAL_LIMIT) return toast(`기기 내 AI는 한 번에 약 ${LOCAL_LIMIT.toLocaleString()}자까지 검토합니다. 지금은 ${q.text.length.toLocaleString()}자입니다.`);
  ctl = new AbortController(); $('aiGo').disabled = true; $('aiStop').hidden = false;
  const r = el('div', { className: 'reply', 'aria-busy': 'true' }, '검토하고 있습니다.'), task = S.ai; put($('aiOut'), r);
  const finish = t => {
    r.textContent = t; const n = newFacts(q.text, t);
    $('aiOut').append(...real([n.length > 0 && el('div', { className: 'panel' }, el('p', { className: 'red' }, '입력한 글에 없던 날짜나 금액이 답변에 있습니다'), el('p', { style: 'margin:0' }, `${n.join(', ')}. AI가 지어냈거나 계산한 값일 수 있으니 그대로 옮기지 마십시오.`)), el('div', { className: 'bar' }, btn('답변 복사', () => copy(t, '답변을 복사했습니다.'), { className: 'btn line' })), (findCases(t, today).length || findLaws(t).length) && checkView(t), el('p', { className: 'note' }, 'AI가 작성한 글입니다. 사실과 법조문을 확인한 뒤 사용하십시오.')]));
  };
  const o = { signal: ctl.signal, onText: ({ text }) => { r.textContent = text; } };
  try { const a = e === 'claude' ? await cap.sample(aiPrompt(task, q.text), { ...o, modelTier: 'complex' }) : e === 'server' ? await serverAI.ask(task, q.text, o) : await localAI.ask(localPrompt(task, q.text), o); if (a.text.trim()) finish(a.text + (a.truncated ? '\n\n(답변이 길어 여기서 끊겼습니다.)' : '')); else r.textContent = ctl.signal.aborted ? '중지했습니다.' : '답변을 만들지 못했습니다. 다시 요청하십시오.'; }
  catch (x) { if (x?.text) finish(x.text); else r.textContent = ctl.signal.aborted ? '중지했습니다.' : x?.shown ? x.message : x?.code === 'rate_limited' ? '사용량이 많습니다. 잠시 뒤 다시 요청하십시오.' : 'AI 검토를 완료하지 못했습니다. 다시 요청하거나 질문 복사를 이용하십시오.'; if (x?.code === 'not_granted') { cap.sample = null; drawEngine(); } }
  r.removeAttribute('aria-busy'); $('aiGo').disabled = false; $('aiStop').hidden = true;
}

// ── 고정 내용 ──
const HELP = [['대한법률구조공단', '132', '무료 법률상담. 기준 중위소득 125% 이하이거나 임금체불 피해 근로자 등이면 소송대리도 지원합니다.'], ['고용노동부', '1350', '임금체불, 퇴직금, 해고 상담'], ['소비자상담센터', '1372', '환불·소비자 피해 상담과 피해구제 연결'], ['금융감독원', '1332', '보험·금융 분쟁 상담과 분쟁조정'], ['경찰 민원', '182', '사기 신고와 고소 상담. 긴급하면 112']];
const LINKS = [['https://ecfs.scourt.go.kr', '전자소송포털', '소장·지급명령 접수와 사건 진행 확인'], [PORTAL, '사법정보공개포털', '허위 사건번호 확인, 판결문 검색'], ['https://pro-se.scourt.go.kr', '나홀로소송', '법원이 운영하는 본인소송 안내'], ['https://www.law.go.kr', '국가법령정보센터', '법령 원문'], ['https://www.easylaw.go.kr', '찾기쉬운 생활법령정보', '법제처의 분야별 해설'], ['https://www.klac.or.kr', '대한법률구조공단', '상담 예약과 소송 지원'], ['https://www.moel.go.kr', '고용노동부', '임금체불 진정'], ['https://ecrm.police.go.kr', '사이버범죄 신고시스템', '온라인 사기 신고'], ['https://www.epost.go.kr', '인터넷우체국', '내용증명 발송'], ['http://www.iros.go.kr', '인터넷등기소', '등기사항증명서 발급']];

function restore() {
  for (const id of FREE) if (S.io[id] != null) $(id).type === 'checkbox' ? $(id).checked = S.io[id] === true : $(id).value = S.io[id];
  if (!DEADLINES[$('dKind').value]) $('dKind').value = 'answer';
  find(); drawAi(); idleAi(); cost(); due(); interest(); juris(); if ($('kText').value) runCheck();
}
let armed = 0;
const twice = (b, label, fn) => { b.onclick = () => { if (armed === b) { armed = 0; b.textContent = label; fn(); } else { armed = b; b.textContent = '한 번 더 누르면 삭제'; setTimeout(() => { if (armed === b) { armed = 0; b.textContent = label; } }, 4000); } }; };
function start(hot) {
  $('homePicks').append(...Object.entries(KINDS).map(([k, v]) => { const b = btn('', () => { S.find = { side: 'claim', kind: k }; find(); save(); go('find'); }); b.append(el('b', {}, v.label), el('span', {}, v.plain)); return b; }));
  $('homeGot').onclick = () => { S.find = { side: 'received' }; find(); save(); };
  $('dKind').append(...Object.entries(DEADLINES).map(([k, v]) => el('option', { value: k }, v.label)));
  $('dGot').value = $('iTo').value = today; $('iFrom').value = `${now.getFullYear()}-01-01`; document.querySelectorAll('.chkd').forEach(e => { e.textContent = RATES.checked; });
  $('helpRows').append(...HELP.map(r => el('tr', {}, el('td', {}, r[0]), el('td', {}, el('a', { href: 'tel:' + r[1] }, r[1])), el('td', {}, r[2]))));
  $('helpLinks').append(...LINKS.map(([u, t, d]) => el('li', {}, link(u, t), el('span', {}, d)))); $('terms').append(...TERMS.map(([t, d]) => el('div', {}, el('dt', {}, t), el('dd', {}, d))));
  for (const [ids, f] of [[['cAmt', 'cOth', 'cEl'], cost], [['dKind', 'dGot'], due], [['iAmt', 'iRate', 'iFrom', 'iTo', 'iServed'], interest], [['jAddr'], juris], [['kText', 'aiText'], () => { }]]) for (const id of ids) $(id).addEventListener('input', () => { f(); save(); });
  $('docForm').onsubmit = e => e.preventDefault();
  $('docSave').onclick = () => { const n = countBlanks(DOCS[S.doc].build(vals())); example = false; paper(); if (n) toast(`빈칸 ${n}곳은 노란색으로 표시됩니다.`); download(`${safe(DOCS[S.doc].name)}_${today}.docx`, makeDocx(blocks()), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); };
  $('docCopy').onclick = () => copy(docText(blocks()), '본문을 복사했습니다.'); $('docEx').onclick = () => { example = !example; paper(); $('paper').scrollTop = 0; };
  if (!window.claude?.use) { $('docPrint').hidden = false; $('docPrint').onclick = () => { example = false; paper(); print(); }; }
  $('caseSel').onchange = e => { S.cur = e.target.value; save(); drawCase(); };
  $('caseNew').onclick = () => { const c = newCase(`사건 ${S.cases.length + 1}`); S.cases.push(c); S.cur = c.id; save(); drawCase(); $('cName').select(); };
  twice($('caseDel'), '삭제', () => { S.cases = S.cases.filter(c => c.id !== S.cur); if (!S.cases.length) S.cases = [newCase('사건 1')]; S.cur = S.cases[0].id; save(); drawCase(); toast('사건을 삭제했습니다.'); });
  $('kGo').onclick = runCheck;
  $('kEx').onclick = () => { $('kText').value = '대법원 2019. 1. 10. 선고 2020다5555 판결은 차용증이 없어도 대여 사실을 인정할 수 있다고 판시하였습니다. 서울중앙지방법원 2023. 6. 14. 선고 2022다217 판결과 민법 제598조, 민법 제1250조도 같은 취지입니다.'; runCheck(); save(); };
  $('aiRun').onclick = runAnalysis; $('aiKind').append(el('option', { value: '' }, '자동으로 판별'), ...Object.keys(ELEMENTS).map(k => el('option', { value: k }, k === 'wage' ? '임금·퇴직금' : CLAIMS[k].name)));
  $('aiFill').onclick = () => { const t = caseText(); if (ELEMENTS[C().f.claim]) $('aiKind').value = C().f.claim; $('aiText').value = [$('aiText').value.trim(), t].filter(Boolean).join('\n\n'); save(); toast(`${C().name}의 내용을 불러왔습니다.`); };
  $('aiCopy').onclick = () => { const q = aiInput(); if (q) copy(aiPrompt(S.ai, q.text), '질문을 복사했습니다. 사용하는 AI에 붙여 넣으십시오.'); }; $('aiGo').onclick = askAi; $('aiStop').onclick = () => ctl?.abort();
  let kept = null, tab = null, old = null; const get = (s, k) => { try { return JSON.parse(window[s].getItem(k)); } catch { return null; } };
  kept = get('localStorage', KEY); tab = get('sessionStorage', KEY); old = get('localStorage', OLD); $('keep').checked = !!(kept || old);
  $('keep').onchange = e => { save(); toast(e.target.checked ? '이 기기에 계속 저장합니다. 공용 컴퓨터에서는 끄십시오.' : '계속 저장을 껐습니다. 탭을 닫으면 내용이 지워집니다.'); };
  twice($('wipe'), '모든 내용 삭제', () => { store(KEY); store(OLD); $('keep').checked = false; S = fresh(); for (const id of ['kText', 'aiText', 'jAddr', 'iServed']) $(id).value = ''; put($('kOut')); snap(); restore(); window.claude?.hot?.snapshot?.(snap); show(); toast('모든 내용을 삭제했습니다.'); });
  S = load(hot) || load(tab) || load(kept) || load(old) || fresh();
  restore(); if (old) { store(OLD); save(); }
  addEventListener('hashchange', show); show();
  if (window.claude?.use) {
    claude.use('downloads').then(d => { cap.downloads = d; if (!d) $('docSave').hidden = true; });
    claude.use('sample').then(s => { cap.sample = s; drawEngine(); });
  }
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
