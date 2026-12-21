// 서류 서식. 사용자가 적은 말을 정해진 자리에 그대로 넣습니다. 사건을 평가하거나 판단하지 않습니다.
if (typeof require !== 'undefined' && typeof krDate === 'undefined') Object.assign(globalThis, require('./calc.js'), require('./rates.js'));

const F = (id, label, o = {}) => ({ id, label, ...o });
const PARTY = (me, you) => [
  { title: '당사자', fields: [
    F('meName', `${me} 이름`, { hint: '내 이름', half: 1 }), F('meTel', '내 연락처', { half: 1, type: 'tel' }), F('meAddr', '내 주소', { hint: '법원 우편을 받을 곳' }),
    F('youName', `${you} 이름`, { hint: '회사면 상호와 대표자 이름', half: 1 }), F('youTel', '상대방 연락처', { half: 1, type: 'tel', opt: 1 }), F('youAddr', '상대방 주소', { hint: '주민등록상 주소나 사업장' }),
  ] },
];
const EVID = F('evidence', '증거 목록', { type: 'area', rows: 4, hint: '한 줄에 하나씩. 번호는 자동으로 붙습니다.', ph: '계좌이체 확인증\n카카오톡 대화 캡처', opt: 1 });
const COURTF = F('court', '낼 법원', { hint: '예: 서울중앙지방법원', ph: '○○지방법원' });
const CASEF = [F('court', '법원', { hint: '받은 서류에 적힌 법원', half: 1 }), F('caseNo', '사건번호', { hint: '예: 2026가소○○○○', half: 1 })];
const MONEY = [
  F('amount', '받을 원금(원)', { type: 'money', half: 1 }),
  F('rate', '이자율(연 %)', { type: 'num', def: '5', half: 1, hint: '약정이 없으면 민사 5%, 상거래 6%' }),
  F('from', '이자 시작일', { type: 'date', opt: 1, hint: '보통 갚기로 한 날의 다음 날. 비우면 상대방이 법원 서류를 받은 다음 날부터 청구합니다.' }),
];

const CLAIMS = {
  loan: { name: '대여금', ask: [F('d1', '빌려준 날', { type: 'date', half: 1 }), F('d2', '갚기로 한 날', { type: 'date', half: 1, opt: 1 })],
    text: (v, P) => [`${P.me}는 ${date(v.d1, '빌려준 날')} ${P.you}에게 금 ${money(v.amount)}을 빌려주었습니다.`, v.d2 ? `${P.you}는 이 돈을 ${date(v.d2)}까지 갚기로 하였습니다.` : `갚을 날짜는 따로 정하지 않았고, ${P.me}는 ${P.you}에게 돈을 갚으라고 요구하였습니다.`] },
  deposit: { name: '임대차보증금', ask: [F('place', '빌린 집의 주소'), F('d1', '계약한 날', { type: 'date', half: 1 }), F('d2', '계약이 끝난 날', { type: 'date', half: 1 }), F('d3', '집을 비워 준 날', { type: 'date', half: 1, opt: 1, hint: '아직 살고 있으면 비워 두세요' })],
    text: (v, P) => [`${P.me}는 ${date(v.d1, '계약한 날')} ${P.you}로부터 ${blank(v.place, '빌린 집의 주소')}을(를) 임차하고 보증금을 지급하였습니다.`, `위 임대차계약은 ${date(v.d2, '계약이 끝난 날')} 종료되었습니다.`, v.d3 ? `${P.me}는 ${date(v.d3)} 위 집을 ${P.you}에게 비워 주었습니다. ${P.you}가 돌려주지 않은 보증금은 금 ${money(v.amount)}입니다.` : `${P.you}가 돌려주어야 할 보증금은 금 ${money(v.amount)}입니다.`] },
  goods: { name: '물품대금', ask: [F('item', '판 물건'), F('d1', '넘겨준 날', { type: 'date', half: 1 }), F('d2', '대금 지급일', { type: 'date', half: 1, opt: 1 })],
    text: (v, P) => [`${P.me}는 ${date(v.d1, '넘겨준 날')} ${P.you}에게 ${blank(v.item, '판 물건')}을(를) 팔고 넘겨주었습니다.`, `${P.you}는 그 대금 ${money(v.amount)}을 ${v.d2 ? date(v.d2) + '까지 ' : ''}지급하기로 하였습니다.`] },
  service: { name: '용역대금', ask: [F('item', '해 준 일'), F('d1', '일을 마친 날', { type: 'date', half: 1 }), F('d2', '대금 지급일', { type: 'date', half: 1, opt: 1 })],
    text: (v, P) => [`${P.me}는 ${P.you}의 의뢰로 ${blank(v.item, '해 준 일')} 일을 하기로 하고, ${date(v.d1, '일을 마친 날')} 이를 마쳤습니다.`, `${P.you}가 ${v.d2 ? date(v.d2) + '까지 ' : ''}지급하여야 할 대금은 금 ${money(v.amount)}입니다.`] },
  insurance: { name: '보험금', ask: [F('item', '보험 상품 이름'), F('d1', '사고·진단·수술일', { type: 'date', half: 1 }), F('d2', '보험금 청구일', { type: 'date', half: 1 }), F('reason2', '보험사가 말한 거절 이유', { type: 'area', rows: 2 })],
    text: (v, P) => [`${P.me}는 ${P.you}와 ${blank(v.item, '보험 상품 이름')} 보험계약을 맺은 피보험자입니다.`, `${P.me}에게 ${date(v.d1, '사고일')} 보험금 지급 사유가 발생하였고, ${P.me}는 ${date(v.d2, '청구일')} ${P.you}에게 보험금 ${money(v.amount)}을 청구하였습니다.`, `${P.you}는 다음과 같은 이유로 지급을 거절하였습니다. ${blank(v.reason2, '거절 이유')}`] },
  damage: { name: '손해배상(기)', ask: [F('d1', '사고가 난 날', { type: 'date', half: 1 }), F('place', '장소', { half: 1 }), F('how', '상대방이 한 잘못', { type: 'area', rows: 3 }), F('loss', '손해 내역', { type: 'area', rows: 3, ph: '치료비 000원\n수리비 000원' })],
    text: (v, P) => [`${date(v.d1, '사고가 난 날')} ${blank(v.place, '장소')}에서 다음과 같은 일이 있었습니다. ${blank(v.how, '상대방이 한 잘못')}`, `이로 인하여 ${P.me}가 입은 손해는 합계 금 ${money(v.amount)}이며, 내역은 다음과 같습니다.\n${blank(v.loss, '손해 내역')}`] },
  sale: { name: '매매대금반환', ask: [F('item', '산 물건'), F('d1', '돈을 보낸 날', { type: 'date', half: 1 }), F('why', '돌려받아야 하는 이유', { type: 'area', rows: 3, ph: '물건을 받지 못함 / 설명과 다름' })],
    text: (v, P) => [`${P.me}는 ${date(v.d1, '돈을 보낸 날')} ${P.you}에게서 ${blank(v.item, '산 물건')}을(를) 사기로 하고 금 ${money(v.amount)}을 지급하였습니다.`, `그러나 다음과 같은 사정으로 ${P.you}는 이 돈을 돌려줄 의무가 있습니다. ${blank(v.why, '돌려받아야 하는 이유')}`] },
};

// ── 문장 조각 ───────────────────────────────
const blank = (s, name) => (s && String(s).trim()) ? String(s).trim() : `［${name}］`;
const digits = s => +String(s || '').replace(/[^\d]/g, '');
const money = s => digits(s) ? digits(s).toLocaleString('ko-KR') + '원' : '［금액］';
const date = (s, name = '날짜') => s ? krDate(s) : `［${name}］`;
const rateOf = v => { const r = parseFloat(v.rate); return Number.isFinite(r) && r >= 0 ? r : RATES.interest.civil; };
const P = (text, o = {}) => ({ text, ...o });
const T = text => P(text, { align: 'c', bold: 1, size: 20 });
const H = text => P(text, { align: 'c', bold: 1, size: 14, gap: 1 });
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
function party(role, v, who) {
  const g = k => v[who + k], n = who === 'me' ? '내' : '상대방';
  return [P(`${role}    ${blank(g('Name'), n + ' 이름')}`, { bold: 1, gap: 1 }), P(`주소  ${blank(g('Addr'), n + ' 주소')}`, { indent: 1 }), ...(g('Tel') ? [P(`연락처  ${g('Tel')}`, { indent: 1 })] : who === 'me' ? [P('연락처  ［내 연락처］', { indent: 1 })] : [])];
}
function evidence(v, side) {
  const e = lines(v.evidence);
  if (!e.length) return [];
  return [H(side === '첨부' ? '첨 부 서 류' : '입 증 방 법'), ...e.map((x, i) => P(side === '첨부' ? `${i + 1}. ${x}` : `${i + 1}. ${side} 제${i + 1}호증    ${x}`))];
}
const sign = (role, v, to) => [P(date(v.today, '제출일'), { align: 'c', gap: 1 }), P(`${role}   ${blank(v.meName, '내 이름')}   (서명 또는 날인)`, { align: 'r' }), P(to, { bold: 1, size: 15, gap: 1 })];

// 약정이율이 연 12%보다 높으면 송달 뒤에도 약정이율을 그대로 쓴다.
function claimMoney(v, me, you, servedDoc) {
  const r = rateOf(v), s = RATES.interest.suit;
  // 아직 집에 살고 있으면 보증금과 집 인도는 동시에 이행할 관계라 지연이자를 붙이지 않는다.
  if (v.claim === 'deposit' && !v.d3) return `${you}는 ${me}로부터 ${blank(v.place, '빌린 집의 주소')}을(를) 인도받음과 동시에 ${me}에게 금 ${money(v.amount)}`;
  if (!v.from) return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${servedDoc} 송달일 다음 날부터 다 갚는 날까지 연 ${s}%의 비율로 계산한 돈`;
  if (r >= s) return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${date(v.from)}부터 다 갚는 날까지 연 ${r}%의 비율로 계산한 돈`;
  return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${date(v.from)}부터 ${servedDoc} 송달일까지는 연 ${r}%, 그 다음 날부터 다 갚는 날까지는 연 ${s}%의 각 비율로 계산한 돈`;
}
const claimOf = v => CLAIMS[v.claim] || CLAIMS.loan;
const numbered = a => a.map((t, i) => P(`${i + 1}. ${t}`));

const DOCS = {
  notice: { name: '내용증명', short: '보내기 전에 정식으로 요구하기', when: '소송 전에 돈이나 이행을 요구할 때', kind: '우체국',
    after: ['같은 문서 3부를 준비해 우체국 창구나 인터넷우체국에서 보냅니다.', '내용증명만으로 소멸시효가 멈추지는 않습니다. 시효가 임박했다면 보낸 뒤 6개월 안에 지급명령·소송 같은 절차를 밟아야 합니다.', '배달증명을 함께 신청하면 상대가 받은 날짜까지 남습니다.'],
    groups: [...PARTY('보내는 사람', '받는 사람'), { title: '요구하는 내용', fields: [F('subject', '제목', { ph: '대여금 반환 요청' }), F('story', '있었던 일', { type: 'area', rows: 6, hint: '날짜와 금액을 넣어 사실만 적으세요' }), F('demand', '요구하는 것', { type: 'area', rows: 2, ph: '빌려 간 5,000,000원을 갚아 주십시오.' }), F('due', '언제까지', { type: 'date', half: 1 }), F('account', '받을 계좌', { half: 1, opt: 1 })] }],
    build: v => [T('내 용 증 명'), P(`수신  ${blank(v.youName, '상대방 이름')}`, { gap: 1 }), P(`주소  ${blank(v.youAddr, '상대방 주소')}`, { indent: 1 }), P(`발신  ${blank(v.meName, '내 이름')}`), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), P(`제목: ${blank(v.subject, '제목')}`, { bold: 1, gap: 1 }), P(blank(v.story, '있었던 일'), { gap: 1 }), P(`이에 다음과 같이 요구합니다. ${blank(v.demand, '요구하는 것')}`), P(`${date(v.due, '기한')}까지 이행하여 주시기 바랍니다.${v.account ? ` 받을 계좌는 ${v.account}입니다.` : ''}`), P('위 기한까지 이행하지 않으시면 지급명령 신청, 소송 등 법적 절차를 진행할 예정입니다.'), P(date(v.today, '보내는 날'), { align: 'c', gap: 1 }), P(`발신인   ${blank(v.meName, '내 이름')}   (서명 또는 날인)`, { align: 'r' })] },

  order: { name: '지급명령 신청서', short: '재판 없이 돈 받기', when: '상대방 주소를 알고, 상대가 크게 다투지 않을 때', kind: '법원',
    after: ['보통 상대방 주소지를 맡는 법원에 냅니다. 전자소송 누리집에서 바로 접수할 수 있습니다.', '상대방이 받고 2주 안에 이의신청을 하면 일반 소송으로 넘어가고, 인지액과 송달료를 더 냅니다.', '상대방 주소를 몰라 우편이 전달되지 않으면 이 절차로는 끝낼 수 없습니다.'],
    groups: [{ title: '무슨 돈인가요', fields: [F('claim', '돈의 종류', { type: 'claim' }), COURTF] }, ...PARTY('채권자', '채무자'), { title: '금액', fields: MONEY }, { title: '사실관계', dynamic: 1, fields: [F('more', '더 적을 사정', { type: 'area', rows: 4, opt: 1 }), EVID] }],
    build: v => { const c = claimOf(v), p = { me: '채권자', you: '채무자' }, ok = digits(v.amount), cost = ok && courtCost(digits(v.amount), 'order', true);
      return [T('지 급 명 령 신 청 서'), ...party('채권자', v, 'me'), ...party('채무자', v, 'you'), P(`${c.name} 청구의 독촉사건`, { bold: 1, gap: 1 }), H('신 청 취 지'), P(`${claimMoney(v, '채권자', '채무자', '이 사건 지급명령 정본')}과 아래 독촉절차비용을 지급하라는 지급명령을 구합니다.`), P(`독촉절차비용: ${ok ? `금 ${won(cost.total)} (인지액 ${won(cost.stamp)}, 송달료 ${won(cost.service)})` : '［금액 입력 후 자동 계산］'}`), H('신 청 이 유'), ...numbered([...c.text(v, p), ...lines(v.more), `그런데도 채무자는 지금까지 위 돈을 지급하지 않고 있습니다. 이에 채권자는 신청취지와 같은 지급명령을 구합니다.`]), ...evidence(v, '첨부'), ...sign('채권자', v, `${blank(v.court, '낼 법원')} 귀중`)]; } },

  suit: { name: '소장', short: '재판으로 돈 받기', when: '상대가 다투거나 주소가 불확실할 때', kind: '법원',
    after: ['3,000만원 이하의 돈을 청구하면 소액사건으로 처리되고, 배우자·부모·자녀·형제자매가 법원 허가 없이 대신 나갈 수 있습니다.', '상대방 주소를 모르면 소장을 내면서 통신사·은행 등에 사실조회를 신청해 주소를 찾을 수 있습니다.', '증거는 원본을 보관하고 사본을 냅니다.'],
    groups: [{ title: '무슨 돈인가요', fields: [F('claim', '돈의 종류', { type: 'claim' }), COURTF] }, ...PARTY('원고', '피고'), { title: '금액', fields: MONEY }, { title: '사실관계', dynamic: 1, fields: [F('more', '더 적을 사정', { type: 'area', rows: 5, opt: 1, hint: '상대방의 변명과 그것이 사실과 다른 이유' }), EVID] }],
    build: v => { const c = claimOf(v), p = { me: '원고', you: '피고' };
      return [T('소    장'), ...party('원고', v, 'me'), ...party('피고', v, 'you'), P(`${c.name} 청구의 소`, { bold: 1, gap: 1 }), H('청 구 취 지'), ...numbered([`${claimMoney(v, '원고', '피고', '이 사건 소장 부본')}을 지급하라.`, '소송비용은 피고가 부담한다.', '제1항은 가집행할 수 있다.']), P('라는 판결을 구합니다.'), H('청 구 원 인'), ...numbered([...c.text(v, p), ...lines(v.more), '그런데도 피고는 지금까지 위 돈을 지급하지 않고 있습니다. 이에 원고는 청구취지와 같은 판결을 구합니다.']), ...evidence(v, '갑'), H('첨 부 서 류'), P('1. 위 입증방법    각 1통'), P('2. 소장 부본    1통'), ...sign('원고', v, `${blank(v.court, '낼 법원')} 귀중`)]; } },

  answer: { name: '답변서', short: '소장을 받았을 때', when: '소장을 받은 날부터 30일 안', kind: '법원', due: 'answer',
    after: ['답변서를 내지 않으면 재판 없이 질 수 있습니다. 자세한 내용은 나중에 준비서면으로 보충할 수 있으니 기한부터 지키세요.', '인정하는 사실과 다투는 사실을 섞어 쓰지 마세요. 한번 인정한 사실은 뒤집기 어렵습니다.'],
    groups: [{ title: '사건', fields: [...CASEF, F('plName', '원고 이름', { half: 1 }), F('meName', '내 이름(피고)', { half: 1 }), F('meAddr', '내 주소'), F('meTel', '내 연락처')] }, { title: '내 답변', fields: [F('admit', '원고 말 중 맞는 부분', { type: 'area', rows: 3, opt: 1, ph: '2025년 3월에 돈을 받은 사실은 맞습니다.' }), F('deny', '사실과 다른 부분', { type: 'area', rows: 3 }), F('why', '그렇게 말하는 이유', { type: 'area', rows: 5, hint: '한 줄에 하나씩 적으면 번호가 붙습니다' }), EVID] }],
    build: v => [T('답  변  서'), P(`사건    ${blank(v.caseNo, '사건번호')}`, { gap: 1 }), P(`원고    ${blank(v.plName, '원고 이름')}`), P(`피고    ${blank(v.meName, '내 이름')}`), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), P('위 사건에 관하여 피고는 다음과 같이 답변합니다.', { gap: 1 }), H('청구취지에 대한 답변'), ...numbered(['원고의 청구를 기각한다.', '소송비용은 원고가 부담한다.']), P('라는 판결을 구합니다.'), H('청구원인에 대한 답변'), ...(v.admit ? [P('가. 인정하는 부분', { bold: 1 }), P(v.admit.trim())] : []), P(`${v.admit ? '나' : '가'}. 다투는 부분`, { bold: 1 }), P(blank(v.deny, '사실과 다른 부분')), P(`${v.admit ? '다' : '나'}. 다투는 이유`, { bold: 1 }), ...(lines(v.why).length ? lines(v.why).map((t, i) => P(`${i + 1}) ${t}`)) : [P('［다투는 이유］')]), P('원고의 나머지 주장에 대한 답변은 추후 준비서면으로 제출하겠습니다.'), ...evidence(v, '을'), ...sign('피고', v, `${blank(v.court, '법원')} 귀중`)] },

  objection: { name: '이의신청서', short: '지급명령·이행권고결정을 받았을 때', when: '받은 날부터 2주 안', kind: '법원', due: 'order',
    after: ['이의신청서에는 이유를 길게 쓰지 않아도 됩니다. 2주를 넘기지 않는 것이 가장 중요합니다.', '이의를 하면 일반 재판으로 넘어갑니다. 그 뒤 답변서로 이유를 적어 냅니다.', '빚의 일부만 맞다면 다투는 금액에 대해서만 이의할 수도 있습니다.'],
    groups: [{ title: '받은 서류', fields: [F('okind', '서류 종류', { type: 'select', options: [['order', '지급명령'], ['recommend', '이행권고결정']] }), ...CASEF, F('got', '받은 날', { type: 'date' })] }, { title: '당사자', fields: [F('plName', '상대방 이름(신청한 사람)', { half: 1 }), F('meName', '내 이름', { half: 1 }), F('meAddr', '내 주소'), F('meTel', '내 연락처')] }, { title: '이유(선택)', fields: [F('why', '간단한 이유', { type: 'area', rows: 3, opt: 1 })] }],
    build: v => { const rec = v.okind === 'recommend', a = rec ? '원고' : '채권자', b = rec ? '피고' : '채무자', d = rec ? '이행권고결정' : '지급명령';
      return [T(`${d}에 대한 이의신청서`), P(`사건    ${blank(v.caseNo, '사건번호')}`, { gap: 1 }), P(`${a}    ${blank(v.plName, '상대방 이름')}`), P(`${b}    ${blank(v.meName, '내 이름')}`), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), H('신 청 취 지'), P(`위 사건에 관하여 ${b}는 ${date(v.got, '받은 날')} ${d}을 송달받았으나, 이에 불복하므로 이의신청을 합니다.`), ...(v.why ? [H('이    유'), P(v.why.trim())] : []), ...sign(b, v, `${blank(v.court, '법원')} 귀중`)]; } },

  brief: { name: '준비서면', short: '재판 중에 주장 보태기', when: '재판 날짜 전에 여유 있게', kind: '법원',
    after: ['상대방이 읽고 답할 시간이 필요합니다. 재판 날짜 일주일 전까지는 내는 것이 좋습니다.', '판례를 적었다면 판례 검사를 거친 뒤 판결문을 직접 열어 보세요.', '주장마다 어떤 증거가 뒷받침하는지 번호로 적으면 읽기 쉽습니다.'],
    groups: [{ title: '사건', fields: [...CASEF, F('side', '나는', { type: 'select', options: [['원고', '원고'], ['피고', '피고']] }), F('plName', '원고 이름', { half: 1 }), F('dfName', '피고 이름', { half: 1 })] }, { title: '주장', fields: [F('point', '이 서면의 결론', { type: 'area', rows: 2 }), F('their', '상대방이 하는 말', { type: 'area', rows: 3 }), F('reply', '그 말이 틀린 이유', { type: 'area', rows: 6, hint: '한 줄에 하나씩. 뒷받침하는 증거 번호를 괄호로 적으세요' }), EVID] }],
    build: v => { const s = v.side || '원고', me = s === '원고' ? v.plName : v.dfName;
      return [T('준 비 서 면'), P(`사건    ${blank(v.caseNo, '사건번호')}`, { gap: 1 }), P(`원고    ${blank(v.plName, '원고 이름')}`), P(`피고    ${blank(v.dfName, '피고 이름')}`), P(`위 사건에 관하여 ${s}는 다음과 같이 변론을 준비합니다.`, { gap: 1 }), P('1. 결론', { bold: 1, gap: 1 }), P(blank(v.point, '이 서면의 결론')), P(`2. ${s === '원고' ? '피고' : '원고'}의 주장`, { bold: 1, gap: 1 }), P(blank(v.their, '상대방이 하는 말')), P('3. 위 주장에 대한 반박', { bold: 1, gap: 1 }), ...(lines(v.reply).length ? lines(v.reply).map((t, i) => P(`${'가나다라마바사아자차카타파하'[i] || i + 1}. ${t}`)) : [P('［그 말이 틀린 이유］')]), ...evidence(v, s === '원고' ? '갑' : '을'), ...sign(s, { ...v, meName: me }, `${blank(v.court, '법원')} 귀중`)]; } },

  wage: { name: '임금체불 진정서', short: '밀린 월급·퇴직금', when: '소송 전에 노동청에 먼저', kind: '노동청',
    after: ['일한 곳을 맡는 지방고용노동청에 냅니다. 고용노동부 누리집에서도 접수할 수 있고 비용은 없습니다.', '진정만으로 소멸시효 3년이 멈추지는 않습니다. 오래된 임금이면 소송이나 지급명령을 함께 준비하세요.', '체불이 확인되면 확인서를 받아 대지급금이나 법률구조공단의 무료 소송 지원을 신청할 수 있습니다.'],
    groups: [{ title: '진정인(나)', fields: [F('meName', '내 이름', { half: 1 }), F('meTel', '내 연락처', { half: 1 }), F('meAddr', '내 주소')] }, { title: '회사', fields: [F('youName', '대표자 이름', { half: 1 }), F('co', '회사 이름', { half: 1 }), F('youAddr', '회사 주소'), F('youTel', '회사 연락처', { opt: 1 })] }, { title: '일한 내용', fields: [F('d1', '일 시작한 날', { type: 'date', half: 1 }), F('d2', '그만둔 날', { type: 'date', half: 1, opt: 1, hint: '재직 중이면 비워 두세요' }), F('job', '한 일', { half: 1 }), F('pay', '약속한 급여', { half: 1, ph: '월 2,500,000원, 매달 10일' }), F('unpaid', '못 받은 돈의 내역', { type: 'area', rows: 4, ph: '2026년 9월분 월급 2,500,000원\n퇴직금 3,000,000원' }), F('amount', '합계(원)', { type: 'money' }), F('more', '그 밖의 사정', { type: 'area', rows: 3, opt: 1 }), EVID, F('office', '낼 노동청', { ph: '서울지방고용노동청', opt: 1 })] }],
    build: v => [T('진  정  서'), P('제목: 임금체불', { align: 'c' }), ...party('진정인', v, 'me'), P(`피진정인    ${blank(v.youName, '대표자 이름')} (${blank(v.co, '회사 이름')} 대표)`, { bold: 1, gap: 1 }), P(`주소  ${blank(v.youAddr, '회사 주소')}`, { indent: 1 }), ...(v.youTel ? [P(`연락처  ${v.youTel}`, { indent: 1 })] : []), H('진 정 내 용'), ...numbered([`진정인은 ${date(v.d1, '일 시작한 날')}부터 ${v.d2 ? date(v.d2) + '까지' : '현재까지'} 위 회사에서 ${blank(v.job, '한 일')} 업무를 하였습니다.`, `약속한 급여는 ${blank(v.pay, '약속한 급여')}입니다.`, `피진정인은 다음 금품을 지급하지 않았습니다.\n${blank(v.unpaid, '못 받은 돈의 내역')}\n합계 ${money(v.amount)}`, ...lines(v.more), '피진정인이 밀린 금품을 지급하도록 조사하여 조치하여 주시기 바랍니다.']), ...evidence(v, '첨부'), ...sign('진정인', v, `${v.office || '○○지방고용노동청'}장 귀하`)] },

  complaint: { name: '고소장(사기)', short: '돈만 받고 연락을 끊었을 때', when: '중고거래·대금 사기를 당했을 때', kind: '경찰',
    after: ['가까운 경찰서 민원실이나 경찰청 사이버범죄 신고시스템에 냅니다.', '사실과 다른 내용을 일부러 적어 고소하면 무고죄가 될 수 있습니다. 추측은 추측이라고 적으세요.', '형사 재판이 열리면 배상명령을 신청해 별도 소송 없이 피해액을 청구할 수 있습니다.'],
    groups: [{ title: '고소인(나)', fields: [F('meName', '내 이름', { half: 1 }), F('meTel', '내 연락처', { half: 1 }), F('meAddr', '내 주소')] }, { title: '상대방', fields: [F('youName', '이름', { opt: 1, half: 1, hint: '모르면 비워 두세요' }), F('youTel', '연락처·아이디', { opt: 1, half: 1 }), F('youAcc', '돈을 보낸 계좌', { opt: 1 })] }, { title: '있었던 일', fields: [F('d1', '처음 연락한 날', { type: 'date', half: 1 }), F('d2', '돈을 보낸 날', { type: 'date', half: 1 }), F('where', '거래한 곳', { ph: '중고거래 앱, 단체 채팅방 등' }), F('item', '사려던 물건이나 약속'), F('amount', '보낸 돈(원)', { type: 'money' }), F('lie', '상대방이 한 말', { type: 'area', rows: 3 }), F('then', '돈을 보낸 뒤의 일', { type: 'area', rows: 3, ph: '물건을 보내지 않고 연락을 차단함' }), EVID, F('office', '낼 경찰서', { ph: '○○경찰서', opt: 1 })] }],
    build: v => [T('고  소  장'), ...party('고소인', v, 'me'), P(`피고소인    ${v.youName || '성명불상'}`, { bold: 1, gap: 1 }), ...(v.youTel ? [P(`연락처·아이디  ${v.youTel}`, { indent: 1 })] : []), ...(v.youAcc ? [P(`입금 계좌  ${v.youAcc}`, { indent: 1 })] : []), H('고 소 취 지'), P('고소인은 피고소인을 사기죄로 고소하오니 조사하여 처벌하여 주시기 바랍니다.'), H('고 소 사 실'), ...numbered([`고소인은 ${date(v.d1, '처음 연락한 날')} ${blank(v.where, '거래한 곳')}에서 피고소인을 알게 되었습니다.`, `피고소인은 고소인에게 다음과 같이 말하였습니다. ${blank(v.lie, '상대방이 한 말')}`, `고소인은 이 말을 믿고 ${blank(v.item, '사려던 물건이나 약속')}의 대가로 ${date(v.d2, '돈을 보낸 날')} 금 ${money(v.amount)}을 보냈습니다.`, `그 뒤의 일은 다음과 같습니다. ${blank(v.then, '돈을 보낸 뒤의 일')}`]), ...evidence(v, '첨부'), P('이 고소장에 적은 내용은 고소인이 알고 있는 사실 그대로입니다.', { gap: 1 }), ...sign('고소인', v, `${v.office || '○○경찰서'}장 귀하`)] },
};
function docFields(doc, v) {
  return doc.groups.map(g => g.dynamic ? { ...g, fields: [...claimOf(v).ask, ...g.fields] } : g);
}
const countBlanks = blocks => blocks.reduce((n, b) => n + (b.text.match(/［[^］]*］/g) || []).length, 0);
const docText = blocks => blocks.map(b => (b.gap ? '\n' : '') + (b.align === 'r' ? '          ' : '') + b.text).join('\n').trim();
if (typeof module !== 'undefined') module.exports = { DOCS, CLAIMS, docFields, countBlanks, docText };
