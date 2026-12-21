// 제출 전 점검. 형식과 앞뒤가 맞는지만 본다. 이길 수 있는지는 판단하지 않는다.
if (typeof require !== 'undefined' && typeof DOCS === 'undefined') Object.assign(globalThis, require('./docs.js'), require('./check.js'), require('./courts.js'), require('./calc.js'));
function sumWon(text) {
  const n = lines(text).map(l => { const m = [...l.matchAll(/(\d[\d,]*)\s*(만)?\s*원/g)].pop(); return m ? +m[1].replace(/,/g, '') * (m[2] ? 1e4 : 1) : null; }).filter(x => x != null);
  return n.length ? n.reduce((a, b) => a + b, 0) : null;
}
const HARSH = /사기꾼|파렴치|뻔뻔|양심(이|도)? ?없|쓰레기|나쁜 ?(놈|년|인간|사람)|괘씸|거짓말쟁이|미친|개새끼|도둑놈/g;
const GUESS = /아마도?|것 같(습니다|다|아)|모르겠지만|~?인 듯|추측/g;

function review(id, v, today) {
  const d = DOCS[id], out = [], add = (lv, t, f) => out.push({ lv, t, f });
  const fields = docFields(d, v).flatMap(g => g.fields), has = k => fields.some(f => f.id === k);
  const empty = fields.filter(f => !f.opt && !String(v[f.id] ?? '').trim());
  if (empty.length) add('stop', `필수 항목 ${empty.length}개가 비어 있습니다: ${empty.slice(0, 5).map(f => f.label).join(', ')}${empty.length > 5 ? ' 등' : ''}`, empty[0].id);
  if (d.ev && !(v.ev || []).some(e => e.name?.trim())) add('warn', '등록된 증거가 없습니다. 사건 관리에서 증거를 등록하면 서류에 번호가 붙어 들어갑니다.', 'evidence');
  if (id === 'evlist') (v.ev || []).forEach((e, i) => { if (e.name?.trim() && !e.aim?.trim()) add('stop', `${i + 1}번째 증거의 입증취지가 비어 있습니다.`, 'evidence'); });
  const n = digits(v.amount), claim = ['order', 'suit'].includes(id) ? CLAIMS[v.claim] : null;
  if (claim) {
    const due = v.claim === 'loan' || v.claim === 'goods' || v.claim === 'service' ? v.d2 : v.claim === 'deposit' ? v.d3 : '';
    if (v.from && due && v.from <= due) add('stop', `지연손해금 기산일(${krDate(v.from)})이 ${v.claim === 'deposit' ? '인도일' : '변제기'}(${krDate(due)})보다 빠르거나 같습니다. 통상 그 다음 날인 ${krDate(addDays(due, 1))}부터 청구합니다.`, 'from');
    const r = parseFloat(v.rate);
    if (v.claim === 'loan' && r > RATES.interest.max) add('stop', `이율 연 ${r}%는 이자제한법의 최고이자율 연 ${RATES.interest.max}%를 넘습니다.`, 'rate');
    else if (r > RATES.interest.commercial) add('warn', `연 ${r}%는 법정이율보다 높습니다. 약정이율이 적힌 계약서나 대화를 증거로 넣었는지 확인하십시오.`, 'rate');
    const base = claim.base(v);
    if (base) { const end = addMonths(base, claim.years * 12), left = daysBetween(today, end); if (left < 0) add('stop', `기준일부터 ${claim.years}년이 지났습니다. 소멸시효가 완성되었을 수 있으니 제출하기 전에 132에서 상담하십시오.`); else if (left < 180) add('warn', `소멸시효가 ${krDate(end)} 무렵 완성될 수 있습니다(${claim.years}년 기준). 서둘러 접수하고 정확한 기간을 상담받으십시오.`); }
    if (['goods', 'service'].includes(v.claim) && !v.from) add('warn', '상인 사이의 거래라면 지급기일 다음 날부터 연 6%를 청구할 수 있습니다. 기산일을 비워 두었는지 확인하십시오.', 'from');
    if (v.claim === 'deposit' && !v.d3 && v.from) add('warn', '아직 집을 비워 주지 않았다면 지연손해금은 서류에 넣지 않습니다. 인도한 뒤라면 인도일을 적으십시오.', 'd3');
    if (n > RATES.smallClaim && id === 'suit') add('warn', '청구금액이 3,000만원을 넘어 소액사건이 아닙니다. 가족이 대리하려면 법원의 허가가 필요합니다.', 'amount');
    if (id === 'order' && !String(v.youAddr || '').trim()) add('stop', '상대방 주소를 모르면 지급명령은 송달되지 않습니다. 소장을 내고 사실조회를 신청하는 방법을 검토하십시오.', 'youAddr');
    const loss = v.claim === 'damage' ? sumWon(v.loss) : null;
    if (loss != null && n && loss !== n) add('stop', `손해 내역의 합계(${won(loss)})와 원금(${won(n)})이 다릅니다.`, 'amount');
  }
  if (id === 'wage') { const s = sumWon(v.unpaid); if (s != null && n && s !== n) add('stop', `체불 내역의 합계(${won(s)})와 적은 합계(${won(n)})가 다릅니다.`, 'amount'); }
  if (id === 'settle') { const s = sumWon(v.plan); if (s != null && n && s !== n) add('stop', `지급 일정의 합계(${won(s)})와 총 채무액(${won(n)})이 다릅니다.`, 'plan'); if (parseFloat(v.late) > 20) add('stop', '빌린 돈의 연체이율은 연 20%를 넘길 수 없습니다.', 'late'); }
  if (id === 'lease' && digits(v.left) > digits(v.full)) add('stop', '반환받지 못한 금액이 보증금보다 큽니다.', 'left');
  if (id === 'poa' && n > RATES.smallClaim) add('stop', '청구금액이 3,000만원을 넘습니다. 위임장 외에 소송대리허가신청이 필요합니다.');
  const ck = { objection: 14, appeal: 14 }[id];
  if (ck && v.got) { const e = deadline(v.got, { days: ck }), left = daysBetween(today, e.due); add(left < 0 ? 'stop' : left < 5 ? 'warn' : 'ok', left < 0 ? `제출기한 ${krDate(e.due)}이 지났습니다. 책임질 수 없는 사유로 늦었다면 추후보완이 가능한지 바로 상담하십시오.` : `제출기한은 ${krDate(e.due)}입니다. ${left}일 남았습니다.`, 'got'); }
  const cf = fields.find(f => f.type === 'court');
  if (cf && v[cf.id]) { const s = [...new Set(cf.from.map(k => findCourt(v[k])).filter(Boolean))]; if (s.length && !s.some(c => v[cf.id].replace(/\s/g, '').includes(c.replace(/\s/g, '')))) add('warn', `주소로 찾은 관할은 ${s.join(' 또는 ')}입니다. 적은 법원과 다르니 확인하십시오. 시·군법원이 맡는 지역이면 그대로 두어도 됩니다.`, cf.id); }
  for (const f of fields) {
    const x = String(v[f.id] ?? ''); if (!x) continue;
    if (f.type === 'date' && x > today && !['due', 'when', 'hope'].includes(f.id)) add('warn', `${f.label}이 오늘보다 뒤입니다.`, f.id);
    if (/\d{6}\s?-\s?[1-8]\d{6}/.test(x)) add('stop', `${f.label}에 주민등록번호가 있습니다. 이 서류는 상대방에게도 전달되므로 지우십시오.`, f.id);
    if (f.type !== 'area') continue;
    const h = x.match(HARSH), g = x.match(GUESS);
    if (h) add('warn', `${f.label}에 감정적인 표현이 있습니다: ${[...new Set(h)].join(', ')}. 사실로 바꾸십시오.`, f.id);
    if (g) add('warn', `${f.label}에 추측으로 읽히는 표현이 있습니다: ${[...new Set(g)].join(', ')}. 아는 사실만 적으십시오.`, f.id);
    for (const c of findCases(x, today)) add(c.bad.length ? 'stop' : 'warn', c.bad.length ? `판례 ${c.id}: ${c.bad[0]}` : `판례 ${c.id}가 실제로 있는지, 내용이 맞는지 원문으로 확인하십시오.`, f.id);
    for (const l of findLaws(x)) if (l.bad.length) add('stop', `${l.id}: ${l.bad[0]}`, f.id);
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { review, sumWon, HARSH, GUESS };
