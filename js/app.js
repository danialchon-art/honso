{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const put = (e, ...kids) => e.replaceChildren(...kids.filter(k => k != null && k !== false));
const btn = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);
const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
let toastT; const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); };
async function copy(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast('복사가 막혔습니다. 글을 직접 선택해 복사해 주세요.'); } }
const commas = i => { const n = digits(i.value); i.value = n ? n.toLocaleString('ko-KR') : ''; return n; };
const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && +d.slice(0, 4) > 1900;

// ── 상태: 새 버전이 열려도 쓰던 글이 남고, 기기 저장은 사용자가 켤 때만 한다
const KEY = 'honso-v1';
const fresh = () => ({ find: { side: 'claim' }, doc: 'suit', docs: { today }, ai: 'sort', io: {} });
let S = fresh(), claude_ = {};
const FREE = ['cAmt', 'cOth', 'cEl', 'dKind', 'dGot', 'iAmt', 'iRate', 'iFrom', 'iTo', 'kText', 'aiText'];
const snap = () => { for (const id of FREE) S.io[id] = $(id).type === 'checkbox' ? $(id).checked : $(id).value; return S; };
const save = () => { window.claude?.hot?.snapshot?.(snap); if (!$('keep').checked) return; try { localStorage.setItem(KEY, JSON.stringify(snap())); } catch { } };

// ── 화면 이동
const VIEWS = ['home', 'find', 'write', 'calc', 'check', 'ai', 'help'];
function show() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const x of VIEWS) $('v-' + x).hidden = x !== v;
  document.querySelectorAll('nav a').forEach(a => { const on = a.hash === '#' + v; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 40; });
  scrollTo(0, 0);
}
const go = v => { if (location.hash === '#' + v) show(); else location.hash = v; };

// ── 길 찾기
function question(title, key, opts) {
  return el('fieldset', {}, el('legend', {}, title), el('div', { className: 'opt' }, ...opts.map(([v, t]) => btn(t, () => { if (key === 'side') S.find = { side: v }; else S.find[key] = v; find(); save(); $('findQ').querySelector(`[data-o="${key}-${v}"]`)?.focus(); }, { ariaPressed: String(S.find[key] === v), 'data-o': `${key}-${v}` }))));
}
function find() {
  const f = S.find, q = $('findQ'), claim = f.side !== 'received';
  const list = Object.entries(claim ? KINDS : RECEIVED).map(([k, v]) => [k, v.label]);
  const parts = [question('나는 어느 쪽인가요?', 'side', [['claim', '돈을 받아야 한다'], ['received', '서류를 받았다']]), question(claim ? '무슨 돈인가요?' : '무엇을 받았나요?', 'kind', list)];
  if (claim && f.kind) {
    const amt = el('input', { id: 'fAmt', inputMode: 'numeric', value: f.amount ? f.amount.toLocaleString('ko-KR') : '', placeholder: '5,000,000', oninput: e => { f.amount = commas(e.target); answer(); save(); } });
    parts.push(el('label', { htmlFor: 'fAmt' }, '금액(원)', amt));
    if (f.kind === 'deposit') parts.push(question('아직 그 집에 살고 있나요?', 'living', [['yes', '살고 있다'], ['no', '비워 줬다']]));
    if (!['wage', 'fraud'].includes(f.kind)) parts.push(question('상대방 주소를 아나요?', 'addr', [['yes', '안다'], ['no', '모른다']]), question('상대방이 다툴 것 같나요?', 'fight', [['yes', '그렇다'], ['no', '아니다'], ['idk', '모르겠다']]));
    parts.push(question('오래된 일이라 시효가 걱정되나요?', 'old', [['yes', '그렇다'], ['no', '아니다']]), question('상대방이 재산을 빼돌릴 것 같나요?', 'hide', [['yes', '그렇다'], ['no', '아니다']]));
  }
  q.replaceChildren(...parts); answer();
}
function openDoc(id, extra = {}) { S.doc = id; Object.assign(S.docs, extra); drawDoc(); go('write'); save(); }
function answer() {
  const f = S.find, r = findRoute(f), a = $('findA');
  if (!r) return a.replaceChildren(el('div', { className: 'ans' }, el('p', { style: 'margin:0' }, '왼쪽에서 해당하는 것을 고르면 여기에 순서가 나옵니다.')));
  const extra = {};
  if (r.claim) extra.claim = r.claim;
  if (r.amount) extra.amount = r.amount.toLocaleString('ko-KR');
  if (['order', 'recommend'].includes(r.okind)) extra.okind = r.okind;
  const box = el('div', { className: 'ans' }, el('h2', {}, r.head), r.why && el('p', {}, r.why),
    ...r.warn.map(w => el('p', { className: 'red' }, w)),
    el('ol', { className: 'steps' }, ...r.steps.map(s => el('li', {}, s.t, s.doc && el('div', {}, btn(`${DOCS[s.doc].name} 쓰기`, () => openDoc(s.doc, extra), { className: 'go' }))))));
  if (f.side === 'received' && r.docs[0]) box.append(btn(`${DOCS[r.docs[0]].name} 쓰기`, () => openDoc(r.docs[0], extra), { className: 'btn' }), ' ', r.due ? btn('마감일 계산하기', () => { $('dKind').value = r.due; due(); go('calc'); }, { className: 'btn line' }) : '');
  if (r.cost && r.amount) { const c = courtCost(r.amount, r.cost, true); box.append(el('h3', {}, '법원에 낼 돈'), el('p', { className: 'sum' }, '약 ' + won(c.total)), el('p', {}, `전자소송, 상대방 1명 기준입니다. 인지액 ${won(c.stamp)}과 송달료 ${won(c.service)}을 더한 금액이고, 남은 송달료는 돌려받습니다.`)); }
  if (r.tip) box.append(el('h3', {}, '먼저 알아 두세요'), el('p', {}, r.tip));
  if (r.proof) box.append(el('h3', {}, '모을 증거'), el('ul', {}, ...r.proof.map(x => el('li', {}, x))));
  if (r.limit) box.append(el('h3', {}, '청구할 수 있는 기간(소멸시효)'), el('p', {}, r.limit));
  if (r.help) box.append(el('h3', {}, r.help[0]), el('p', {}, r.help[1]));
  a.replaceChildren(box);
}

// ── 서류
function field(f) {
  const id = 'f-' + f.id, v = S.docs[f.id] ?? f.def ?? '';
  if (f.def && S.docs[f.id] == null) S.docs[f.id] = f.def;
  let i;
  const on = e => { if (f.type === 'money') commas(e.target); S.docs[f.id] = e.target.value; if (f.type === 'claim') drawDoc(); else paper(); save(); };
  if (f.type === 'area') i = el('textarea', { rows: f.rows || 3, value: v, oninput: on });
  else if (f.type === 'select' || f.type === 'claim') {
    const o = f.type === 'claim' ? Object.entries(CLAIMS).map(([k, c]) => [k, c.name]) : f.options;
    if (!o.some(([k]) => k === S.docs[f.id])) S.docs[f.id] = o[0][0];
    i = el('select', { onchange: on }, ...o.map(([k, t]) => el('option', { value: k, selected: k === S.docs[f.id] }, t)));
  } else i = el('input', { type: { date: 'date', tel: 'tel' }[f.type] || 'text', value: v, oninput: on });
  if (f.type === 'money' || f.type === 'num') i.inputMode = f.type === 'num' ? 'decimal' : 'numeric';
  if (f.ph) i.placeholder = f.ph;
  i.id = id;
  return el('label', { htmlFor: id, className: f.half ? 'half' : '' }, f.label + (f.opt ? ' (선택)' : ''), f.hint && el('small', {}, f.hint), i);
}
function drawDoc() {
  const d = DOCS[S.doc];
  $('docTabs').replaceChildren(...Object.entries(DOCS).map(([k, x]) => btn('', () => { S.doc = k; drawDoc(); save(); }, { ariaPressed: String(k === S.doc) })));
  [...$('docTabs').children].forEach((b, i) => { const x = Object.values(DOCS)[i]; b.append(el('b', {}, x.name), el('span', {}, x.short)); });
  const focus = document.activeElement?.id;
  $('docForm').replaceChildren(...docFields(d, S.docs).map(g => el('fieldset', {}, el('legend', {}, g.title), ...g.fields.map(field))), el('fieldset', {}, el('legend', {}, '날짜'), field(F('today', '서류에 적을 날짜', { type: 'date' }))));
  if (focus?.startsWith('f-')) $(focus)?.focus();
  $('docAfter').replaceChildren(el('h3', {}, '내기 전에'), el('ul', {}, ...d.after.map(t => el('li', {}, t))));
  paper();
}
const blocks = () => DOCS[S.doc].build(S.docs);
function paper() {
  const b = blocks(), n = countBlanks(b);
  $('paper').replaceChildren(...b.map(x => { const p = el('p', { className: [x.align, x.bold && 'b', x.gap && 'g', x.indent && 'n'].filter(Boolean).join(' ') }); if (x.size) p.style.fontSize = x.size * 1.35 + 'px'; p.append(...x.text.split(/(［[^］]*］)/).filter(Boolean).map(t => t[0] === '［' ? el('i', {}, t.slice(1, -1)) : t)); return p; }));
  $('docLeft').textContent = n ? `빈칸 ${n}곳이 남았습니다` : '빈칸을 모두 채웠습니다';
  const r = parseFloat(S.docs.rate);
  $('docLeft').className = '';
  if (['order', 'suit'].includes(S.doc) && r > RATES.interest.max) { $('docLeft').textContent = '빌려준 돈의 이자는 연 20%를 넘길 수 없습니다'; $('docLeft').className = 'red'; }
}
async function saveDoc() {
  const d = DOCS[S.doc], name = `${d.name.replace(/[()]/g, ' ').trim()}_${today}.docx`, data = new Blob([makeDocx(blocks())], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  if (window.claude?.use) {
    if (!claude_.downloads) return toast('여기서는 파일을 받을 수 없습니다. 글 복사를 써 주세요.');
    try { await claude_.downloads.save({ filename: name, data }); toast('워드 파일을 저장했습니다.'); } catch (e) { if (e.code !== 'declined') toast('파일을 저장하지 못했습니다. 글 복사를 써 주세요.'); }
    return;
  }
  const u = URL.createObjectURL(data), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4);
}

// ── 계산
function cost() {
  const v = commas($('cAmt')), o = Math.max(1, Math.min(20, +$('cOth').value || 1)), e = $('cEl').checked, out = $('costOut');
  if (!v) return out.replaceChildren(el('p', {}, '금액을 넣으면 계산합니다.'));
  const a = courtCost(v, 'order', e, 1, o), b = courtCost(v, 'suit', e, 1, o), max = Math.max(a.total, b.total);
  const bar = (t, c) => { const w = x => `width:${x / max * 100}%`; return el('div', { className: 'hb' }, t, el('div', { title: `인지액 ${won(c.stamp)}, 송달료 ${won(c.service)}` }, el('i', { style: w(c.service) }), el('i', { style: w(c.stamp) })), el('b', {}, won(c.total))); };
  out.replaceChildren(el('p', { className: 'sum' }, won(b.total)), el('p', {}, `${v <= RATES.smallClaim ? '소액소송' : '민사소송'}을 낼 때 처음 내는 돈입니다. 인지액 ${won(b.stamp)}, 송달료 ${won(b.service)}.`), bar('소송', b), bar('지급명령', a),
    el('p', { className: 'note' }, `노란색은 송달료, 빨간색은 인지액입니다. 송달료는 1회 ${won(RATES.serviceFee)}이고 남으면 돌려받습니다. 최종 금액은 전자소송 화면에 나오는 금액이 맞습니다.`),
    el('h3', { style: 'margin-top:26px' }, '졌을 때 물어줄 수 있는 상대방 변호사비'), el('p', { className: 'sum' }, '최대 ' + won(lawyerFeeCap(v))), el('p', {}, '상대가 변호사를 썼고 내가 전부 졌을 때, 한 심급의 기준 금액입니다. 상대가 실제로 낸 돈이 더 적으면 그만큼만 냅니다. 법원이 줄이거나 늘릴 수 있습니다. 반대로 내가 이기면 인지액과 송달료를 상대에게 청구할 수 있습니다.'));
}
function due() {
  const k = DEADLINES[$('dKind').value], g = $('dGot').value; $('dGotL').textContent = k.from || '받은 날';
  if (!valid(g)) return $('dueOut').replaceChildren(el('p', {}, '날짜를 넣으면 마지막 날을 알려 줍니다.'));
  const r = deadline(g, k), left = daysBetween(today, r.due);
  put($('dueOut'), el('p', { className: 'sum' }, krDate(r.due) + ' ' + '일월화수목금토'[weekday(r.due)] + '요일'), el('p', { className: left < 4 ? 'red' : '' }, left < 0 ? `${k.what}이 ${-left}일 지났습니다. 포기하지 말고 오늘 132나 해당 법원에 전화해 방법이 있는지 확인하세요.` : left === 0 ? `${k.what}이 오늘입니다. 전자소송은 밤 12시 전까지 접수할 수 있습니다.` : `${k.what}까지 ${left}일 남았습니다.`),
    r.moved && el('p', {}, `원래 마지막 날 ${krDate(r.raw)}이 주말이라 월요일로 넘어갔습니다.`), !!k.strict && el('p', {}, '법으로 정해진 기간이라 하루만 늦어도 원칙적으로 받아 주지 않습니다.'),
    el('p', { className: 'note' }, '받은 날은 빼고 셌습니다. 공휴일은 반영하지 않았으니 실제 마감은 더 늦을 수 있지만, 이 날짜보다 며칠 먼저 내세요. 전자소송은 문서를 열어 본 날이 받은 날이고, 열지 않아도 알림이 온 뒤 1주가 지나면 받은 것으로 봅니다.'));
}
function interest() {
  const p = commas($('iAmt')), r = +$('iRate').value, a = $('iFrom').value, b = $('iTo').value, o = $('intOut');
  if (!p || !valid(a) || !valid(b)) return o.replaceChildren(el('p', {}, '원금과 두 날짜를 넣으면 계산합니다.'));
  const x = simpleInterest(p, r, a, b);
  if (!x.days) return o.replaceChildren(el('p', { className: 'red' }, '계산할 날이 시작일보다 빠릅니다.'));
  put(o, el('p', { className: 'sum' }, won(x.amount)), el('p', {}, `${x.days.toLocaleString('ko-KR')}일 동안의 이자이고, 원금을 더하면 ${won(p + x.amount)}입니다. 1년을 365일로 보고 이자에 이자를 붙이지 않았습니다.`), r > 20 && el('p', { className: 'red' }, '빌려준 돈의 이자는 연 20%를 넘길 수 없습니다.'));
}

// ── 판례 검사
const PORTAL = 'https://portal.scourt.go.kr/pgp/index.on';
const link = (href, t) => el('a', { href, target: '_blank', rel: 'noopener' }, t);
function checkView(text) {
  const c = findCases(text, today), l = findLaws(text), bad = [...c, ...l].filter(x => x.level === 'bad').length;
  const hit = (x, isCase) => el('div', { className: 'hit' }, el('b', {}, x.id), el('span', { className: 'tag' + (x.level === 'bad' ? ' bad' : '') }, x.level === 'bad' ? '틀린 곳 있음' : '직접 확인 필요'), isCase && el('p', { className: 'note' }, [x.court, x.kind].filter(Boolean).join(', ')), ...x.bad.map(t => el('p', { className: 'red' }, t)), ...(x.warn || []).map(t => el('p', {}, t)),
    isCase ? btn('번호 복사', () => copy(x.id, '번호를 복사했습니다.'), { className: 'go' }) : el('p', {}, link(x.url, '조문 열어 보기')));
  if (!c.length && !l.length) return el('p', {}, '판례 번호나 법조문을 찾지 못했습니다.');
  const box = el('div', {}, el('h2', {}, `판례 ${c.length}건, 법조문 ${l.length}개를 찾았습니다`), el('p', { className: bad ? 'red' : '' }, bad ? `이 중 ${bad}개는 번호부터 잘못되었습니다. 그대로 내지 마세요.` : '번호 모양에는 이상이 없습니다. 하지만 실제로 있는 판례인지는 아직 모릅니다.'));
  if (c.length) box.append(el('p', {}, '법원 누리집의 ', link(PORTAL, '허위 사건번호 확인'), '에 번호를 넣어 보고, 있는 사건이면 판결문을 열어 내용까지 읽으세요. 번호는 진짜인데 내용이 전혀 다른 경우도 많습니다.'));
  box.append(...c.map(x => hit(x, true)), ...l.map(x => hit(x, false)));
  return box;
}
const runCheck = () => $('kOut').replaceChildren($('kText').value.trim() ? checkView($('kText').value) : el('p', {}, '검사할 글을 먼저 붙여 넣으세요.'));

// ── AI
let ctl;
function drawAi() {
  const t = AI_TASKS[S.ai];
  $('aiTabs').replaceChildren(...Object.entries(AI_TASKS).map(([k, x]) => btn(x.name, () => { S.ai = k; drawAi(); save(); }, { ariaPressed: String(k === S.ai) })));
  $('aiHint').textContent = t.hint; $('aiText').placeholder = t.ph;
}
function idleAi() {
  $('aiOut').replaceChildren(el('div', { className: 'ans' }, el('h3', { style: 'margin-top:0' }, 'AI 답을 쓰는 순서'), el('ol', { className: 'steps', style: 'margin:0' }, ...(claude_.sample ? ['왼쪽에 글을 적고 AI에게 맡깁니다.'] : ['왼쪽에 글을 적고 질문을 복사합니다.', '챗GPT, 클로드 등 쓰는 AI에 붙여 넣습니다. 개인정보를 가리고 판례를 지어내지 말라는 지시가 함께 들어 있습니다.']).concat(['답에 나온 사실, 날짜, 금액이 내가 말한 것과 같은지 비교합니다.', '판례나 법조문이 있으면 판례 검사를 거칩니다.', '내 말로 고쳐 서류에 옮깁니다.']).map(x => el('li', {}, x)))));
}
function aiInput() {
  const raw = $('aiText').value.trim(); if (!raw) { toast('글을 먼저 적어 주세요.'); $('aiText').focus(); return null; }
  const m = maskPrivate(raw); if (m.count) toast(`개인정보 ${m.count}곳을 가렸습니다.`);
  return aiPrompt(S.ai, m.text);
}
async function askAi() {
  const q = aiInput(); if (!q || !claude_.sample) return;
  ctl = new AbortController(); $('aiGo').disabled = true; $('aiStop').hidden = false;
  const r = el('div', { className: 'reply', 'aria-busy': 'true' }, '답을 쓰고 있습니다.'); $('aiOut').replaceChildren(r);
  const finish = t => { r.removeAttribute('aria-busy'); r.textContent = t; $('aiOut').append(el('div', { className: 'bar' }, btn('답 복사', () => copy(t, '답을 복사했습니다.'), { className: 'btn line' }))); if (findCases(t, today).length || findLaws(t).length) $('aiOut').append(checkView(t)); $('aiOut').append(el('p', { className: 'note' }, 'AI가 쓴 글입니다. 틀릴 수 있으니 사실과 법조문을 확인한 뒤에 쓰세요.')); };
  try { const a = await claude_.sample(q, { signal: ctl.signal, modelTier: 'complex', onText: ({ text }) => { r.textContent = text; } }); finish(a.text + (a.truncated ? '\n\n(답이 길어 여기서 끊겼습니다.)' : '')); }
  catch (e) {
    if (e?.text) finish(e.text);
    else r.textContent = ctl.signal.aborted ? '멈췄습니다.' : e?.code === 'rate_limited' ? '지금은 사용량이 많습니다. 잠시 뒤에 다시 눌러 주세요.' : 'AI를 쓸 수 없습니다. 질문 복사하기로 다른 AI에 붙여 넣을 수 있습니다.';
    r.removeAttribute('aria-busy'); if (e?.code === 'not_granted') $('aiGo').hidden = true;
  }
  $('aiGo').disabled = false; $('aiStop').hidden = true;
}

// ── 고정 내용
const HELP = [['대한법률구조공단', '132', '무료 법률상담. 기준 중위소득 125% 이하이거나 임금체불 피해자 등이면 소송도 맡아 줍니다.'], ['고용노동부', '1350', '임금체불, 퇴직금, 해고 상담'], ['소비자상담센터', '1372', '환불과 소비자 피해 상담, 피해구제 연결'], ['금융감독원', '1332', '보험금과 금융 분쟁 상담, 분쟁조정'], ['경찰 민원', '182', '사기 신고와 고소 상담. 급하면 112']];
const LINKS = [['https://ecfs.scourt.go.kr', '대한민국 법원 전자소송', '소장·지급명령 접수, 진행 확인'], [PORTAL, '사법정보공개포털', '허위 사건번호 확인, 판결문 찾기'], ['https://www.law.go.kr', '국가법령정보센터', '법조문 원문'], ['https://www.easylaw.go.kr', '찾기쉬운 생활법령정보', '정부가 쉽게 풀어 쓴 법'], ['https://www.klac.or.kr', '대한법률구조공단', '상담 예약, 소송 지원 신청'], ['https://www.moel.go.kr', '고용노동부', '임금체불 진정 접수'], ['https://ecrm.police.go.kr', '경찰청 사이버범죄 신고시스템', '온라인 사기 신고'], ['https://www.epost.go.kr', '인터넷우체국', '내용증명 보내기']];
const TERMS = [['원고, 피고', '소송을 낸 사람이 원고, 소송을 당한 사람이 피고입니다. 피고는 죄를 지은 사람이라는 뜻이 아닙니다.'], ['청구취지, 청구원인', '무엇을 해 달라는지가 청구취지, 왜 그래야 하는지가 청구원인입니다.'], ['송달', '법원이 서류를 정식으로 전달하는 일입니다. 많은 기한이 이날부터 시작합니다.'], ['갑 제1호증', '원고가 낸 첫 번째 증거라는 뜻입니다. 피고의 증거는 을 제1호증입니다.'], ['보정명령', '서류를 고치거나 채우라는 법원의 지시입니다. 기한을 넘기면 소장이 각하될 수 있습니다.'], ['가집행', '판결이 확정되기 전에도 미리 강제집행을 할 수 있게 하는 것입니다.'], ['기각, 각하', '기각은 내용을 따져 보고 받아들이지 않는 것, 각하는 형식이 맞지 않아 내용을 따지지 않고 끝내는 것입니다.'], ['소송구조', '형편이 어려운 사람에게 법원이 인지액과 송달료 등을 미뤄 주는 제도입니다. 소장과 함께 신청할 수 있습니다.']];

function restore(d) {
  if (d && typeof d === 'object') S = { ...fresh(), ...d, docs: { today, ...d.docs }, io: d.io || {} };
  if (!DOCS[S.doc]) S.doc = 'suit'; if (!AI_TASKS[S.ai]) S.ai = 'sort';
  for (const id of FREE) if (S.io[id] != null) $(id).type === 'checkbox' ? $(id).checked = S.io[id] : $(id).value = S.io[id];
  find(); drawDoc(); drawAi(); idleAi(); cost(); due(); interest(); if ($('kText').value) runCheck();
}
function start(hot) {
  $('homePicks').append(...Object.entries(KINDS).map(([k, v]) => btn(v.label, () => { S.find = { side: 'claim', kind: k }; find(); go('find'); save(); })));
  $('homeGot').onclick = () => { S.find = { side: 'received' }; find(); save(); };
  $('dKind').append(...Object.entries(DEADLINES).map(([k, v]) => el('option', { value: k }, v.label)));
  $('dGot').value = $('iTo').value = today; $('iFrom').value = `${now.getFullYear()}-01-01`; $('chk').textContent = RATES.checked;
  $('helpRows').append(...HELP.map(r => el('tr', {}, el('td', {}, r[0]), el('td', {}, el('a', { href: 'tel:' + r[1] }, r[1])), el('td', {}, r[2]))));
  $('helpLinks').append(...LINKS.map(([u, t, d]) => el('li', {}, link(u, t), el('br'), d)));
  $('terms').append(...TERMS.map(([t, d]) => el('div', {}, el('dt', {}, t), el('dd', {}, d))));
  for (const [ids, f] of [[['cAmt', 'cOth', 'cEl'], cost], [['dKind', 'dGot'], due], [['iAmt', 'iRate', 'iFrom', 'iTo'], interest], [['kText', 'aiText'], () => { }]]) for (const id of ids) $(id).addEventListener('input', () => { f(); save(); });
  $('docForm').onsubmit = e => e.preventDefault();
  $('docSave').onclick = saveDoc; $('docCopy').onclick = () => copy(docText(blocks()), '서류 글을 복사했습니다.');
  if (!window.claude?.use) { $('docPrint').hidden = false; $('docPrint').onclick = () => print(); }
  $('kGo').onclick = runCheck;
  $('kEx').onclick = () => { $('kText').value = '대법원 2019. 1. 10. 선고 2020다5555 판결에 따르면 차용증이 없어도 대여 사실을 인정할 수 있습니다. 또한 서울중앙지방법원 2023. 6. 14. 선고 2022다217 판결과 민법 제598조, 민법 제1250조도 같은 취지입니다.'; runCheck(); save(); };
  $('aiCopy').onclick = () => { const q = aiInput(); if (q) copy(q, '질문을 복사했습니다. 쓰는 AI에 붙여 넣으세요.'); };
  $('aiGo').onclick = askAi; $('aiStop').onclick = () => ctl?.abort();
  let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { }
  $('keep').checked = !!kept;
  $('keep').onchange = e => { if (e.target.checked) { save(); toast('이 기기에 저장합니다. 함께 쓰는 컴퓨터라면 꺼 두세요.'); } else { try { localStorage.removeItem(KEY); } catch { } toast('저장을 껐습니다.'); } };
  $('wipe').onclick = () => { try { localStorage.removeItem(KEY); } catch { } $('keep').checked = false; S = fresh(); $('kText').value = $('aiText').value = ''; $('kOut').replaceChildren(); find(); drawDoc(); idleAi(); window.claude?.hot?.snapshot?.(snap); toast('적은 내용을 모두 지웠습니다.'); };
  restore(hot?.docs ? hot : kept);
  addEventListener('hashchange', show); show();
  if (window.claude?.use) {
    claude.use('downloads').then(d => { claude_.downloads = d; if (!d) $('docSave').hidden = true; });
    claude.use('sample').then(s => { claude_.sample = s; if (s) { $('aiGo').hidden = false; $('aiCopy').className = 'btn line'; if (!$('aiOut').querySelector('.reply')) idleAi(); } });
  }
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
