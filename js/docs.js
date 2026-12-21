// 서식. 이용자가 적은 말을 정해진 자리에 그대로 넣는다. 사건을 평가하거나 판단하지 않는다.
if (typeof require !== 'undefined' && typeof krDate === 'undefined') Object.assign(globalThis, require('./calc.js'), require('./rates.js'));

const F = (id, label, ex, o = {}) => ({ id, label, ex, ...o });
const half = { half: 1 }, day = { type: 'date', half: 1 }, area = { type: 'area' };
// 여러 서식이 함께 쓰는 칸. 나머지는 서식(또는 청구 유형)별로 따로 저장한다.
const SHARED = new Set(['meName', 'meTel', 'meAddr', 'youName', 'youTel', 'youAddr', 'court', 'caseNo', 'amount', 'rate', 'from', 'claim', 'today']);

const ME = who => [F('meName', `${who} 성명`, '김하나', half), F('meTel', '연락처', '010-0000-0000', { half: 1, type: 'tel' }), F('meAddr', '주소', '서울특별시 마포구 ○○로 12, 301호', { hint: '우편물을 받을 수 있는 곳' })];
const YOU = who => [F('youName', `${who} 성명`, '이두리', { half: 1, hint: '법인은 상호와 대표자' }), F('youTel', '연락처', '010-0000-0001', { half: 1, type: 'tel', opt: 1 }), F('youAddr', '주소', '경기도 성남시 분당구 ○○로 34', { hint: '모르면 비워 두십시오' })];
const PARTIES = (a, b) => ({ title: '당사자', fields: [...ME(a), ...YOU(b)] });
const COURT_FIELD = (from, o = {}) => F('court', '관할법원', '수원지방법원 성남지원', { type: 'court', from, ...o });
const CASE = [F('court', '담당 법원', '수원지방법원 성남지원', half), F('caseNo', '사건번호', '2027가소12345', half)];
const MONEY = { title: '청구 금액', fields: [F('amount', '원금', '5,000,000', { type: 'money', half: 1 }), F('rate', '이율(연 %)', '5', { type: 'num', def: '5', half: 1, hint: '약정이 없으면 민사 5, 상사 6' }), F('from', '지연손해금 기산일', '2026-07-01', { type: 'date', opt: 1, hint: '통상 변제기 다음 날. 비우면 서류가 송달된 다음 날부터 청구합니다.' })] };
const MORE = F('more', '추가로 적을 사정', '피고는 2026. 8. 10. 문자메시지로 "이번 달 안에 갚겠다"고 하였습니다.', { type: 'area', rows: 5, opt: 1, tl: 1, hint: '한 줄에 한 문장. 줄마다 번호가 붙습니다.' });

const CLAIMS = {
  loan: { name: '대여금', years: 10, base: v => v.d2 || v.d1, ask: [F('d1', '대여일', '2026-03-02', day), F('d2', '변제기', '2026-06-30', { ...day, opt: 1, hint: '갚기로 한 날' }), F('how', '교부 방법', '원고 명의 계좌에서 피고 명의 계좌로 이체', { opt: 1 })],
    text: (v, p) => [`${p.me}는 ${date(v.d1, '대여일')} ${p.you}에게 금 ${money(v.amount)}을 대여하였습니다.${v.how ? ` (${v.how.trim()})` : ''}`, v.d2 ? `${p.you}는 위 돈을 ${date(v.d2)}까지 변제하기로 약정하였습니다.` : `변제기는 정하지 않았고, ${p.me}는 ${p.you}에게 변제를 요구하였습니다.`] },
  deposit: { name: '임대차보증금', years: 10, base: v => v.d2, ask: [F('place', '임차 목적물', '경기도 성남시 분당구 ○○로 34, 2층 201호'), F('d1', '계약일', '2024-05-01', day), F('d2', '계약 종료일', '2026-05-31', day), F('d3', '인도일', '2026-06-30', { ...day, opt: 1, hint: '집을 비워 준 날. 거주 중이면 비워 두십시오.' }), F('end', '종료 경위', '계약기간 만료 2개월 전에 갱신하지 않겠다고 통지함', { opt: 1 })],
    text: (v, p) => [`${p.me}는 ${date(v.d1, '계약일')} ${p.you}로부터 ${blank(v.place, '임차 목적물')}을(를) 임차하고 보증금을 지급하였습니다.`, `위 임대차계약은 ${date(v.d2, '계약 종료일')} 종료되었습니다.${v.end ? ` (${v.end.trim()})` : ''}`, v.d3 ? `${p.me}는 ${date(v.d3)} 위 목적물을 ${p.you}에게 인도하였습니다. 반환받지 못한 보증금은 금 ${money(v.amount)}입니다.` : `${p.you}가 반환하여야 할 보증금은 금 ${money(v.amount)}입니다.`] },
  goods: { name: '물품대금', years: 3, base: v => v.d2 || v.d1, ask: [F('item', '공급한 물품', '사무용 의자 50개'), F('d1', '인도일', '2026-04-10', day), F('d2', '대금 지급기일', '2026-05-10', { ...day, opt: 1 })],
    text: (v, p) => [`${p.me}는 ${date(v.d1, '인도일')} ${p.you}에게 ${blank(v.item, '공급한 물품')}을(를) 공급하였습니다.`, `${p.you}는 그 대금 ${money(v.amount)}을 ${v.d2 ? date(v.d2) + '까지 ' : ''}지급하기로 하였습니다.`] },
  service: { name: '용역대금', years: 3, base: v => v.d2 || v.d1, ask: [F('item', '수행한 업무', '홈페이지 제작'), F('d1', '완료일', '2026-04-10', day), F('d2', '대금 지급기일', '2026-04-30', { ...day, opt: 1 })],
    text: (v, p) => [`${p.me}는 ${p.you}의 의뢰로 ${blank(v.item, '수행한 업무')} 업무를 맡아 ${date(v.d1, '완료일')} 이를 완료하였습니다.`, `${p.you}가 ${v.d2 ? date(v.d2) + '까지 ' : ''}지급하여야 할 대금은 금 ${money(v.amount)}입니다.`] },
  insurance: { name: '보험금', years: 3, base: v => v.d1, ask: [F('item', '보험계약', '○○실손의료보험(증권번호 000-0000)'), F('d1', '보험사고일', '2026-02-15', { ...day, hint: '사고·진단·수술일' }), F('d2', '보험금 청구일', '2026-03-05', day), F('refuse', '지급 거절 사유', '외모 개선 목적의 치료라는 이유로 약관상 면책을 주장함', { type: 'area', rows: 2 }), F('counter', '거절이 부당한 이유', '담당 의사는 통증 치료 목적의 수술이었다고 소견서에 밝혔습니다.', { type: 'area', rows: 3 })],
    text: (v, p) => [`${p.me}는 ${p.you}와 체결된 ${blank(v.item, '보험계약')}의 피보험자입니다.`, `${date(v.d1, '보험사고일')} 보험금 지급 사유가 발생하였고, ${p.me}는 ${date(v.d2, '청구일')} ${p.you}에게 보험금 ${money(v.amount)}의 지급을 청구하였습니다.`, `${p.you}가 밝힌 거절 사유는 다음과 같습니다. ${blank(v.refuse, '지급 거절 사유')}`, `그러나 위 거절은 다음과 같은 이유로 부당합니다. ${blank(v.counter, '거절이 부당한 이유')}`] },
  damage: { name: '손해배상(기)', years: 3, base: v => v.d1, ask: [F('d1', '사고일', '2026-05-03', day), F('place', '장소', '서울특별시 마포구 ○○로 앞 보도', half), F('fault', '상대방의 잘못', '피고가 전방을 살피지 않고 자전거를 운행하여 원고와 충돌하였습니다.', { type: 'area', rows: 3 }), F('loss', '손해 내역', '치료비 1,200,000원\n휴대전화 수리비 300,000원', { type: 'area', rows: 3, hint: '한 줄에 한 항목. 합계와 원금이 맞는지 점검합니다.' })],
    text: (v, p) => [`${date(v.d1, '사고일')} ${blank(v.place, '장소')}에서 다음과 같은 사고가 발생하였습니다. ${blank(v.fault, '상대방의 잘못')}`, `이로 인하여 ${p.me}가 입은 손해는 합계 금 ${money(v.amount)}이고, 그 내역은 다음과 같습니다.\n${blank(v.loss, '손해 내역')}`] },
  sale: { name: '매매대금반환', years: 10, base: v => v.d1, ask: [F('item', '매매 목적물', '중고 카메라 1대'), F('d1', '대금 지급일', '2026-07-12', day), F('why', '반환을 구하는 이유', '피고는 대금을 받은 뒤 물건을 인도하지 않았고, 원고는 2026. 7. 25. 계약 해제를 통지하였습니다.', { type: 'area', rows: 3 })],
    text: (v, p) => [`${p.me}는 ${date(v.d1, '대금 지급일')} ${p.you}로부터 ${blank(v.item, '매매 목적물')}을(를) 매수하기로 하고 금 ${money(v.amount)}을 지급하였습니다.`, `그러나 다음과 같은 이유로 ${p.you}는 위 대금을 반환할 의무가 있습니다. ${blank(v.why, '반환을 구하는 이유')}`] },
};

// ── 문장 조각 ──
const blank = (s, name) => (s && String(s).trim()) ? String(s).trim() : `［${name}］`;
const digits = s => +String(s || '').replace(/[^\d]/g, '');
const money = s => digits(s) ? digits(s).toLocaleString('ko-KR') + '원' : '［금액］';
const date = (s, name = '날짜') => s ? krDate(s) : `［${name}］`;
const rateOf = v => { const r = parseFloat(v.rate); return Number.isFinite(r) && r >= 0 ? r : RATES.interest.civil; };
const P = (text, o = {}) => ({ text, ...o });
const T = text => P(text, { align: 'c', bold: 1, size: 20 });
const H = text => P(text, { align: 'c', bold: 1, size: 14, gap: 1 });
const B = text => P(text, { bold: 1, gap: 1 });
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const numbered = a => a.map((t, i) => P(`${i + 1}. ${t}`));
const claimOf = v => CLAIMS[v.claim] || CLAIMS.loan;
function party(role, v, who) {
  const g = k => v[who + k], n = who === 'me' ? '내' : '상대방';
  return [B(`${role}    ${blank(g('Name'), n + ' 성명')}`), P(`주소  ${blank(g('Addr'), n + ' 주소')}`, { indent: 1 }), ...(g('Tel') ? [P(`연락처  ${g('Tel')}`, { indent: 1 })] : who === 'me' ? [P('연락처  ［내 연락처］', { indent: 1 })] : [])];
}
const evs = v => (v.ev || []).filter(e => e.name && e.name.trim());
// 원고의 증거는 갑, 피고의 증거는 을
function evidence(v, side) {
  const e = evs(v); if (!e.length) return [];
  return side ? [H('입 증 방 법'), ...e.map((x, i) => P(`${i + 1}. ${side} 제${i + 1}호증    ${x.name.trim()}`))] : [H('첨 부 서 류'), ...e.map((x, i) => P(`${i + 1}. ${x.name.trim()}`))];
}
const sign = (role, v, to, name = v.meName) => [P(date(v.today, '작성일'), { align: 'c', gap: 1 }), P(`${role}   ${blank(name, '내 성명')}   (서명 또는 날인)`, { align: 'r' }), ...(to ? [P(to, { bold: 1, size: 15, gap: 1 })] : [])];
// 재판 중 서면의 머리. 내가 원고인지 피고인지에 따라 이름을 놓는다.
const roles = v => v.side === 'received' ? { me: '피고', you: '원고', mark: '을', pl: v.youName, df: v.meName, pn: '상대방 성명', dn: '내 성명' } : { me: '원고', you: '피고', mark: '갑', pl: v.meName, df: v.youName, pn: '내 성명', dn: '상대방 성명' };
const head = v => { const r = roles(v); return [P(`사건    ${blank(v.caseNo, '사건번호')}`, { gap: 1 }), P(`원고    ${blank(r.pl, r.pn)}`), P(`피고    ${blank(r.df, r.dn)}`)]; };
const to = (v, k = 'court') => `${blank(v[k], '관할법원')} 귀중`;

function claimMoney(v, me, you, served) {
  const r = rateOf(v), s = RATES.interest.suit;
  // 거주 중이면 보증금 반환과 인도는 동시이행 관계라 지연손해금을 붙이지 않는다.
  if (v.claim === 'deposit' && !v.d3) return `${you}는 ${me}로부터 ${blank(v.place, '임차 목적물')}을(를) 인도받음과 동시에 ${me}에게 금 ${money(v.amount)}`;
  if (!v.from) return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${served} 송달일 다음 날부터 다 갚는 날까지 연 ${s}%의 비율로 계산한 돈`;
  // 약정이율이 연 12%보다 높으면 송달 뒤에도 약정이율을 그대로 쓴다.
  if (r >= s) return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${date(v.from)}부터 다 갚는 날까지 연 ${r}%의 비율로 계산한 돈`;
  return `${you}는 ${me}에게 금 ${money(v.amount)} 및 이에 대하여 ${date(v.from)}부터 ${served} 송달일까지는 연 ${r}%, 그 다음 날부터 다 갚는 날까지는 연 ${s}%의 각 비율로 계산한 돈`;
}
const claimGroups = (a, b, from) => [{ title: '청구 유형과 법원', fields: [F('claim', '청구 유형', 'loan', { type: 'claim' }), COURT_FIELD(from)] }, PARTIES(a, b), MONEY, { title: '청구 원인', dynamic: 1, fields: [MORE] }];

const DOCS = {
  notice: { group: '분쟁 초기', name: '내용증명', desc: '소송 전에 이행을 정식으로 촉구합니다.', place: '우체국 창구 또는 인터넷우체국', ev: 0,
    attach: ['같은 문서 3부(창구 접수 기준)'], tips: ['발송만으로 소멸시효 문제가 해결되지 않습니다. 시효가 임박했다면 6개월 안에 지급명령·소송 등 재판상 절차를 밟아야 합니다.', '배달증명을 함께 신청하면 도달일이 남습니다.', '모욕이나 협박으로 읽힐 표현은 쓰지 마십시오.'],
    groups: [PARTIES('발신인', '수신인'), { title: '요구 내용', fields: [F('subject', '제목', '대여금 반환 청구'), F('story', '경위', '발신인은 2026. 3. 2. 수신인에게 5,000,000원을 대여하였고, 변제기는 2026. 6. 30.이었습니다. 그러나 수신인은 현재까지 변제하지 않고 있습니다.', { ...area, rows: 6, tl: 1, hint: '날짜와 금액을 넣어 사실만 적으십시오.' }), F('demand', '요구 사항', '대여금 5,000,000원을 지급하여 주시기 바랍니다.', { ...area, rows: 2 }), F('due', '이행 기한', '2026-12-31', day), F('account', '입금 계좌', '○○은행 000-000-000000 김하나', { half: 1, opt: 1 })] }],
    build: v => [T('내 용 증 명'), B(`수신인  ${blank(v.youName, '상대방 성명')}`), P(`주소  ${blank(v.youAddr, '상대방 주소')}`, { indent: 1 }), P(`발신인  ${blank(v.meName, '내 성명')}`, { bold: 1 }), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), B(`제목: ${blank(v.subject, '제목')}`), ...numbered([blank(v.story, '경위'), `이에 발신인은 수신인에게 다음과 같이 요구합니다. ${blank(v.demand, '요구 사항')}`, `위 사항을 ${date(v.due, '이행 기한')}까지 이행하여 주시기 바랍니다.${v.account ? ` 입금 계좌는 ${v.account}입니다.` : ''}`, '위 기한까지 이행하지 않을 경우 지급명령 신청, 소 제기 등 법적 절차를 진행할 예정임을 알려 드립니다.']), ...sign('발신인', v)] },

  settle: { group: '분쟁 초기', name: '지급약정서', desc: '상대방이 나누어 갚겠다고 할 때 작성합니다.', place: '당사자끼리 1부씩 보관', ev: 0,
    attach: ['신분증 사본', '인감증명서 또는 본인서명사실확인서(권장)'], tips: ['이 약정서만으로 곧바로 압류할 수는 없습니다. 공증인 사무소에서 강제집행을 승낙하는 공정증서로 작성하면 소송 없이 집행할 수 있습니다.', '지급일과 금액을 표처럼 분명히 적으십시오.'],
    groups: [PARTIES('채권자', '채무자'), { title: '약정 내용', fields: [F('cause', '채무의 원인', '2026. 3. 2.자 대여금', half), F('amount', '총 채무액', '5,000,000', { type: 'money', half: 1 }), F('plan', '지급 일정', '2027. 1. 31.까지 2,000,000원\n2027. 2. 28.까지 3,000,000원', { ...area, rows: 4, hint: '한 줄에 한 번씩. 합계가 총액과 맞는지 점검합니다.' }), F('account', '입금 계좌', '○○은행 000-000-000000 김하나'), F('late', '연체 시 이율(연 %)', '12', { type: 'num', def: '12', half: 1 })] }],
    build: v => [T('지 급 약 정 서'), ...party('채권자', v, 'me'), ...party('채무자', v, 'you'), H('약 정 내 용'), ...numbered([`채무자는 채권자에게 ${blank(v.cause, '채무의 원인')}(으)로 금 ${money(v.amount)}의 채무가 있음을 확인한다.`, `채무자는 위 돈을 다음과 같이 나누어 지급한다.\n${blank(v.plan, '지급 일정')}`, `지급은 다음 계좌로 한다. ${blank(v.account, '입금 계좌')}`, `채무자가 위 지급을 한 번이라도 지체한 때에는 기한의 이익을 잃고, 남은 돈 전부와 이에 대하여 지체한 날부터 다 갚는 날까지 연 ${blank(v.late, '이율')}%의 비율로 계산한 돈을 즉시 지급한다.`, '채무자가 위 약정을 모두 이행한 때에는 채권자는 이 채무에 관하여 더 이상 청구하지 않는다.']), P('위 약정을 증명하기 위하여 이 약정서를 2부 작성하고, 각자 서명 또는 날인한 뒤 1부씩 보관한다.', { gap: 1 }), P(date(v.today, '작성일'), { align: 'c', gap: 1 }), P(`채권자   ${blank(v.meName, '내 성명')}   (서명 또는 날인)`, { align: 'r' }), P(`채무자   ${blank(v.youName, '상대방 성명')}   (서명 또는 날인)`, { align: 'r' })] },

  order: { group: '소 제기·신청', name: '지급명령 신청서', desc: '서면 심리만으로 집행권원을 얻습니다.', place: '관할법원 또는 전자소송', ev: 1, fee: 'order',
    attach: ['계약서·이체내역 등 소명자료', '법인은 법인등기사항증명서'], tips: ['상대방이 송달받고 2주 안에 이의신청을 하면 소송으로 넘어가고, 부족한 인지액과 송달료를 더 냅니다.', '공시송달로는 진행할 수 없습니다. 주소를 모르면 소장을 선택하십시오.'],
    groups: claimGroups('채권자', '채무자', ['youAddr', 'meAddr']),
    build: v => { const c = claimOf(v), p = { me: '채권자', you: '채무자' }, n = digits(v.amount), f = n && courtCost(n, 'order', true);
      return [T('지 급 명 령 신 청 서'), ...party('채권자', v, 'me'), ...party('채무자', v, 'you'), B(`청구금액  금 ${money(v.amount)}`), P(`${c.name} 청구의 독촉사건`, { bold: 1 }), H('신 청 취 지'), P(`${claimMoney(v, '채권자', '채무자', '이 사건 지급명령 정본')} 및 아래 독촉절차비용을 지급하라는 지급명령을 구합니다.`), P(`독촉절차비용  ${n ? `금 ${won(f.total)} (인지액 ${won(f.stamp)}, 송달료 ${won(f.service)})` : '［금액 입력 후 자동 계산］'}`), H('신 청 원 인'), ...numbered([...c.text(v, p), ...lines(v.more), '그럼에도 채무자는 현재까지 위 돈을 지급하지 않고 있으므로, 채권자는 신청취지와 같은 지급명령을 구합니다.']), ...evidence(v), ...sign('채권자', v, to(v))]; } },

  suit: { group: '소 제기·신청', name: '소장', desc: '상대방이 다투거나 주소가 불분명할 때 냅니다.', place: '관할법원 또는 전자소송', ev: 1, fee: 'suit',
    attach: ['서증 사본', '소장 부본(종이 접수 시 상대방 수만큼)', '법인은 법인등기사항증명서'], tips: ['3,000만원 이하의 금전 청구는 소액사건으로 처리되고, 배우자·직계혈족·형제자매가 법원 허가 없이 소송대리를 할 수 있습니다.', '주소를 모르면 주소란에 "불명"이라 적고 사실조회신청서를 함께 준비하십시오.', '소액사건 특례를 받으려고 한 채권을 나누어 청구할 수는 없습니다.'],
    groups: claimGroups('원고', '피고', ['youAddr', 'meAddr']),
    build: v => { const c = claimOf(v), p = { me: '원고', you: '피고' };
      return [T('소    장'), ...party('원고', v, 'me'), ...party('피고', v, 'you'), B(`${c.name} 청구의 소`), H('청 구 취 지'), ...numbered([`${claimMoney(v, '원고', '피고', '이 사건 소장 부본')}을 지급하라.`, '소송비용은 피고가 부담한다.', '제1항은 가집행할 수 있다.']), P('라는 판결을 구합니다.'), H('청 구 원 인'), ...numbered([...c.text(v, p), ...lines(v.more), '그럼에도 피고는 현재까지 위 돈을 지급하지 않고 있으므로, 원고는 청구취지와 같은 판결을 구합니다.']), ...evidence(v, '갑'), H('첨 부 서 류'), P('1. 위 입증방법    각 1통'), P('2. 소장 부본    1통'), ...sign('원고', v, to(v))]; } },

  lease: { group: '소 제기·신청', name: '주택임차권등기명령 신청서', desc: '보증금을 받지 못한 채 이사해야 할 때 신청합니다.', place: '임차주택 소재지 관할법원 또는 전자소송', ev: 0, feeText: '인지 2,000원, 송달료, 등록면허세 등. 임대인이 1명이면 합계 5만원 안팎',
    attach: ['부동산 등기사항증명서', '확정일자 있는 임대차계약서 사본', '주민등록등본 또는 초본(주소 변동 포함)', '계약 종료를 증명하는 자료(문자, 내용증명 등)', '일부만 임차했다면 해당 부분 도면'], tips: ['접수나 결정만으로 이사하지 마십시오. 등기사항증명서에 임차권등기가 기재된 것을 확인한 뒤 전출해야 대항력과 우선변제권이 유지됩니다.', '묵시적으로 갱신된 계약은 해지 통지가 임대인에게 도달하고 3개월이 지나야 끝납니다.'],
    groups: [{ title: '법원', fields: [COURT_FIELD(['place'], { hint: '임차주택이 있는 곳의 법원' })] }, PARTIES('신청인(임차인)', '피신청인(임대인)'), { title: '임대차 내용', fields: [F('place', '임차주택의 표시', '경기도 성남시 분당구 ○○로 34, 제2층 제201호', { hint: '등기사항증명서의 표시와 똑같이 적으십시오.' }), F('d1', '임대차계약일', '2024-05-01', day), F('d2', '계약 종료일', '2026-05-31', day), F('full', '임차보증금', '100,000,000', { type: 'money', half: 1 }), F('left', '반환받지 못한 금액', '100,000,000', { type: 'money', half: 1 }), F('rent', '월 차임', '없음', { half: 1, def: '없음' }), F('move', '주민등록일(전입일)', '2024-05-31', day), F('hold', '점유개시일', '2024-05-31', day), F('stamp', '확정일자', '2024-05-02', day), F('end', '종료 경위', '신청인은 2026. 3. 20. 피신청인에게 계약을 갱신하지 않겠다고 통지하였습니다.', { ...area, rows: 3 })] }],
    build: v => [T('주택임차권등기명령신청서'), ...party('신청인(임차인)', v, 'me'), ...party('피신청인(임대인)', v, 'you'), H('신 청 취 지'), P('별지 목록 기재 건물에 관하여 아래와 같은 주택임차권등기를 명한다.\n라는 결정을 구합니다.'), H('아    래'), ...numbered([`임대차계약일자: ${date(v.d1, '임대차계약일')}`, `임차보증금액: 금 ${money(v.full)} (반환받지 못한 금액: 금 ${money(v.left)})`, `차임: ${blank(v.rent, '월 차임')}`, `주민등록일자: ${date(v.move, '전입일')}`, `점유개시일자: ${date(v.hold, '점유개시일')}`, `확정일자: ${date(v.stamp, '확정일자')}`]), H('신 청 이 유'), ...numbered([`신청인은 ${date(v.d1, '임대차계약일')} 피신청인과 별지 목록 기재 건물에 관하여 임대차계약을 체결하고 보증금을 지급하였습니다.`, blank(v.end, '종료 경위'), `위 임대차는 ${date(v.d2, '계약 종료일')} 종료되었으나, 신청인은 보증금 중 금 ${money(v.left)}을 반환받지 못하였습니다. 이에 신청취지와 같은 결정을 구합니다.`]), H('첨 부 서 류'), ...numbered(['부동산 등기사항증명서 1통', '임대차계약서 사본 1통', '주민등록표 등(초)본 1통', '임대차 종료 소명자료 1통']), ...sign('신청인', v, to(v)), P('별지', { align: 'c', bold: 1, size: 15, gap: 1, pageBreak: 1 }), P('부동산의 표시', { align: 'c', bold: 1 }), P(blank(v.place, '임차주택의 표시'))] },

  answer: { group: '소송 대응', name: '답변서', desc: '소장을 송달받은 날부터 30일 안에 냅니다.', place: '담당 재판부 또는 전자소송', ev: 1, side: 'received', due: 'answer',
    attach: ['서증 사본', '답변서 부본(종이 접수 시)'], tips: ['답변서를 내지 않으면 변론 없이 패소 판결이 나올 수 있습니다. 자세한 반박은 준비서면으로 보충할 수 있으므로 기한을 먼저 지키십시오.', '재판에서 인정한 사실은 되돌리기 어렵습니다. 확실하지 않은 사실은 인정하지 마십시오.'],
    groups: [{ title: '사건', fields: CASE }, { title: '당사자', fields: [F('youName', '원고 성명', '이두리', half), ...ME('피고')] }, { title: '답변 내용', fields: [F('admit', '인정하는 사실', '피고가 2026. 3. 2. 원고로부터 5,000,000원을 송금받은 사실은 인정합니다.', { ...area, opt: 1 }), F('deny', '다투는 사실', '위 돈이 대여금이라는 주장은 사실과 다릅니다.', area), F('why', '다투는 이유', '위 돈은 피고가 원고에게 공급한 물품의 대금입니다(을 제1호증).\n원고는 위 송금 뒤 1년 동안 반환을 요구한 적이 없습니다.', { ...area, rows: 6, tl: 1, hint: '한 줄에 한 문장. 줄마다 번호가 붙습니다.' })] }],
    build: v => { const s = { ...v, side: 'received' }, n = v.admit ? ['가', '나', '다'] : ['', '가', '나'];
      return [T('답  변  서'), ...head(s), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), P('위 사건에 관하여 피고는 다음과 같이 답변합니다.', { gap: 1 }), H('청구취지에 대한 답변'), ...numbered(['원고의 청구를 기각한다.', '소송비용은 원고가 부담한다.']), P('라는 판결을 구합니다.'), H('청구원인에 대한 답변'), ...(v.admit ? [B(`${n[0]}. 인정하는 사실`), P(v.admit.trim())] : []), B(`${n[1]}. 다투는 사실`), P(blank(v.deny, '다투는 사실')), B(`${n[2]}. 다투는 이유`), ...(lines(v.why).length ? lines(v.why).map((t, i) => P(`${i + 1}) ${t}`)) : [P('［다투는 이유］')]), P('원고의 나머지 주장에 대하여는 추후 준비서면으로 답변하겠습니다.', { gap: 1 }), ...evidence(v, '을'), ...sign('피고', v, to(v))]; } },

  objection: { group: '소송 대응', name: '이의신청서', desc: '지급명령·이행권고결정을 받은 날부터 2주 안에 냅니다.', place: '결정을 보낸 법원 또는 전자소송', ev: 0, side: 'received', due: 'order',
    attach: ['송달받은 결정문 사본(권장)'], tips: ['이유를 자세히 쓰지 않아도 됩니다. 2주를 넘기지 않는 것이 가장 중요합니다.', '이의신청 뒤에는 소송으로 진행됩니다. 이후 답변서를 내십시오.'],
    groups: [{ title: '송달받은 결정', fields: [F('okind', '결정의 종류', 'order', { type: 'select', options: [['order', '지급명령'], ['recommend', '이행권고결정']], half: 1 }), F('got', '송달받은 날', '2026-12-15', day), ...CASE] }, { title: '당사자', fields: [F('youName', '상대방 성명', '이두리', half), ...ME('신청인')] }, { title: '이유', fields: [F('why', '간단한 이유', '채무자는 이미 2026. 8. 1. 위 돈을 모두 변제하였습니다.', { ...area, opt: 1 })] }],
    build: v => { const rec = v.okind === 'recommend', a = rec ? '원고' : '채권자', b = rec ? '피고' : '채무자', d = rec ? '이행권고결정' : '지급명령';
      return [T(`${d}에 대한 이의신청서`), P(`사건    ${blank(v.caseNo, '사건번호')}`, { gap: 1 }), P(`${a}    ${blank(v.youName, '상대방 성명')}`), P(`${b}    ${blank(v.meName, '내 성명')}`), P(`주소  ${blank(v.meAddr, '내 주소')}`, { indent: 1 }), P(`연락처  ${blank(v.meTel, '내 연락처')}`, { indent: 1 }), H('신 청 취 지'), P(`위 사건에 관하여 ${b}는 ${date(v.got, '송달받은 날')} ${d}을 송달받았으나, 이에 불복하므로 이의를 신청합니다.`), ...(v.why ? [H('신 청 이 유'), P(v.why.trim())] : []), ...sign(b, v, to(v))]; } },

  brief: { group: '소송 진행', name: '준비서면', desc: '주장을 보충하고 상대방 주장을 반박합니다.', place: '담당 재판부 또는 전자소송', ev: 1,
    attach: ['새로 내는 서증 사본', '준비서면 부본(종이 접수 시)'], tips: ['상대방이 검토할 시간이 필요하므로 변론기일 7일 전까지는 내십시오.', '주장마다 뒷받침하는 호증 번호를 괄호로 표시하십시오.', '판례를 인용했다면 판례 검증을 거치고 판결문 원문을 확인하십시오.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '내 성명', '김하나', half), F('youName', '상대방 성명', '이두리', half)] }, { title: '주장', fields: [F('point', '결론', '피고는 원고에게 대여금 5,000,000원을 지급할 의무가 있습니다.', { ...area, rows: 2 }), F('their', '상대방 주장의 요지', '피고는 위 돈이 투자금이라고 주장합니다.', { ...area, rows: 3 }), F('reply', '반박', '피고는 2026. 4. 5. 문자메시지에서 "빌린 돈"이라고 표현하였습니다(갑 제2호증).\n투자 약정이 있었다면 있어야 할 수익 배분에 관한 자료가 전혀 없습니다.', { ...area, rows: 7, tl: 1, hint: '한 줄에 한 가지 이유' })] }],
    build: v => { const r = roles(v); return [T('준 비 서 면'), ...head(v), P(`위 사건에 관하여 ${r.me}는 다음과 같이 변론을 준비합니다.`, { gap: 1 }), B('1. 결론'), P(blank(v.point, '결론')), B(`2. ${r.you} 주장의 요지`), P(blank(v.their, '상대방 주장의 요지')), B('3. 반박'), ...(lines(v.reply).length ? lines(v.reply).map((t, i) => P(`${'가나다라마바사아자차카타파하'[i] || i + 1}. ${t}`)) : [P('［반박］')]), ...evidence(v, r.mark), ...sign(r.me, v, to(v))]; } },

  evlist: { group: '소송 진행', name: '증거설명서', desc: '각 증거로 무엇을 증명하는지 표로 정리합니다.', place: '담당 재판부 또는 전자소송', ev: 1,
    attach: ['표에 적은 서증 사본(상대방 수 + 1부)'], tips: ['문서의 제목, 작성일, 작성자를 밝혀야 합니다. 일부만 필요해도 문서 전체를 내는 것이 원칙입니다.', '휴대전화 대화는 상대방 이름, 날짜, 앞뒤 대화가 보이게 캡처하십시오.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '내 성명', '김하나', half), F('youName', '상대방 성명', '이두리', half)] }],
    build: v => { const r = roles(v), e = evs(v); return [T('증 거 설 명 서'), ...head(v), P(`위 사건에 관하여 ${r.me}는 다음과 같이 증거를 설명합니다.`, { gap: 1 }), { table: [['호증', '서증명', '작성일', '작성자', '입증취지'], ...(e.length ? e.map((x, i) => [`${r.mark} 제${i + 1}호증`, x.name.trim(), x.date ? krDate(x.date) : '-', x.author || '-', blank(x.aim, '입증취지')]) : [[`${r.mark} 제1호증`, '［증거를 등록하십시오］', '', '', '']])], widths: [15, 22, 14, 14, 35], text: '' }, ...sign(r.me, v, to(v))]; } },

  inquiry: { group: '소송 진행', name: '사실조회신청서', desc: '상대방 주소나 제3자가 가진 자료를 법원을 통해 확인합니다.', place: '담당 재판부 또는 전자소송', ev: 0,
    attach: ['주소보정명령을 받았다면 그 사본'], tips: ['번호, 기간, 항목을 좁혀서 적어야 받아들여지기 쉽습니다.', '통신사는 가입 회사를 모르면 세 곳 모두에 신청합니다.', '은행 자료는 금융거래정보 제출명령신청으로 내라고 안내하는 재판부가 있습니다. 담당 재판부에 먼저 확인하십시오.', '회신이 오면 확인된 주소로 주소보정서를 내야 송달이 다시 진행됩니다.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '내 성명', '김하나', half), F('youName', '상대방 성명', '이두리', half)] }, { title: '조회 내용', fields: [F('org', '조회할 기관', 'phone', { type: 'select', options: [['phone', '이동통신사'], ['bank', '은행'], ['etc', '그 밖의 기관']] }), F('orgName', '기관 명칭', '○○텔레콤 주식회사', half), F('orgAddr', '기관 주소', '서울특별시 중구 ○○로 65', half), F('clue', '알고 있는 정보', '010-0000-0001', { hint: '전화번호, 계좌번호 등' }), F('basis', '조회 기준일', '2026-07-12', { ...day, hint: '연락하거나 거래한 날' }), F('ask', '조회할 사항', '2026. 7. 1.부터 2026. 7. 31.까지의 배송 처리 내역', { ...area, only: v => v.org === 'etc' }), F('goal', '신청 목적', '피고의 주소를 확인하여 소장 부본을 송달하기 위함', { ...area, rows: 2, def: '피고의 인적사항과 주소를 확인하여 소장 부본을 송달하기 위함' })] }],
    build: v => { const r = roles(v), c = blank(v.clue, '알고 있는 정보'), d = v.basis ? `${krDate(v.basis)} 기준 ` : '';
      const q = v.org === 'etc' ? lines(v.ask).length ? lines(v.ask) : ['［조회할 사항］'] : v.org === 'bank' ? [`계좌번호 ${c}의 ${d}예금주 성명, 생년월일, 주소`] : [`전화번호 ${c}의 ${d}가입자 성명, 생년월일, 주소`, '위 번호가 해지되었거나 번호이동된 경우 그 일자와 이동한 통신사'];
      return [T('사 실 조 회 신 청 서'), ...head(v), P(`위 사건에 관하여 ${r.me}는 주장사실을 증명하기 위하여 다음과 같이 사실조회를 신청합니다.`, { gap: 1 }), B('1. 사실조회의 목적'), P(blank(v.goal, '신청 목적')), B('2. 사실조회 기관'), P(`명칭  ${blank(v.orgName, '기관 명칭')}`), P(`주소  ${blank(v.orgAddr, '기관 주소')}`), B('3. 사실조회 사항'), ...q.map((t, i) => P(`${'가나다라마바사'[i] || i + 1}. ${t}`)), ...sign(r.me, v, to(v))]; } },

  poa: { group: '소송 진행', name: '소송위임장', desc: '소액사건에서 가족에게 소송대리를 맡깁니다.', place: '담당 재판부 또는 전자소송', ev: 0,
    attach: ['가족관계증명서 등 신분관계 증명서류', '위임인 신분증 사본(권장)'], tips: ['배우자, 직계혈족(부모·자녀·조부모·손주), 형제자매만 허가 없이 대리할 수 있습니다. 사위·며느리·사촌은 해당하지 않습니다.', '청구금액이 3,000만원을 넘으면 이 위임장만으로는 부족하고 소송대리허가신청이 필요합니다.', '화해나 소 취하는 따로 맡긴다고 적어야 대리인이 할 수 있습니다.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '위임하는 사람(나)', '김하나', half), F('youName', '상대방 성명', '이두리', half), F('meAddr', '내 주소', '서울특별시 마포구 ○○로 12, 301호')] }, { title: '대리인', fields: [F('agName', '대리인 성명', '김철수', half), F('rel', '나와의 관계', '배우자', { type: 'select', options: ['배우자', '부모', '자녀', '조부모', '손자녀', '형제자매'].map(x => [x, x]), half: 1 }), F('agTel', '대리인 연락처', '010-0000-0002', { type: 'tel', half: 1 }), F('agAddr', '대리인 주소', '서울특별시 마포구 ○○로 12, 301호'), F('scope', '위임 범위', 'full', { type: 'select', options: [['full', '화해·소 취하·항소까지 포함'], ['basic', '통상의 소송행위만']] })] }],
    build: v => { const r = roles(v); return [T('소 송 위 임 장'), ...head(v), P(`위 사건에 관하여 ${r.me} ${blank(v.meName, '내 성명')}은(는) 아래 사람을 소송대리인으로 선임하고, 다음 권한을 위임합니다.`, { gap: 1 }), H('수 임 인'), P(`성명  ${blank(v.agName, '대리인 성명')}  (위임인과의 관계: ${blank(v.rel, '관계')})`), P(`주소  ${blank(v.agAddr, '대리인 주소')}`), P(`연락처  ${blank(v.agTel, '대리인 연락처')}`), H('위 임 사 항'), ...numbered(['위 사건에 관한 일체의 소송행위', '변제의 영수', ...(v.scope === 'basic' ? [] : ['반소의 제기', '소의 취하, 화해, 청구의 포기 및 인낙', '항소의 제기 또는 취하'])]), H('첨 부 서 류'), P('1. 가족관계증명서    1통'), P(date(v.today, '작성일'), { align: 'c', gap: 1 }), P(`위임인   ${blank(v.meName, '내 성명')}   (서명 또는 날인)`, { align: 'r' }), P(to(v), { bold: 1, size: 15, gap: 1 })]; } },

  postpone: { group: '소송 진행', name: '변론기일 변경신청서', desc: '지정된 기일에 출석하기 어려울 때 냅니다.', place: '담당 재판부 또는 전자소송', ev: 0,
    attach: ['진단서, 출장명령서 등 사유를 증명하는 자료'], tips: ['신청했다고 기일이 저절로 바뀌지 않습니다. 재판부에 전화해 결정을 확인하고, 허가가 없으면 반드시 출석하십시오.', '사유가 생기면 바로 내십시오.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '내 성명', '김하나', half), F('youName', '상대방 성명', '이두리', half)] }, { title: '기일', fields: [F('when', '지정된 기일', '2027-02-10', day), F('time', '시각', '14:30', { half: 1, type: 'time' }), F('why', '변경이 필요한 사유', '원고는 위 기일에 수술이 예정되어 있어 출석할 수 없습니다.', area), F('hope', '희망하는 시기', '2027년 3월 이후', { opt: 1 })] }],
    build: v => { const r = roles(v); return [T('변론기일 변경신청서'), ...head(v), P(`위 사건에 관하여 변론기일이 ${date(v.when, '지정된 기일')} ${blank(v.time, '시각')}으로 지정되었으나, ${r.me}는 다음과 같은 사유로 출석할 수 없으므로 기일을 변경하여 주시기 바랍니다.`, { gap: 1 }), H('변 경 사 유'), P(blank(v.why, '변경 사유')), ...(v.hope ? [P(`희망하는 시기: ${v.hope}`)] : []), H('첨 부 서 류'), P('1. 소명자료    1통'), ...sign(r.me, v, to(v))]; } },

  memo: { group: '소송 진행', name: '변론기일 준비 메모', desc: '법정에 들고 가는 개인용 메모입니다. 제출하지 않습니다.', place: '제출하지 않음(본인 보관)', ev: 1,
    attach: ['신분증', '증거 원본', '제출한 서면 사본'], tips: ['법정에서는 결론부터 한두 문장으로 답하십시오.', '모르는 내용은 확인한 뒤 서면으로 제출하겠다고 답하십시오.'],
    groups: [{ title: '사건', fields: [...CASE, F('meName', '내 성명', '김하나', half), F('youName', '상대방 성명', '이두리', half), F('claim', '청구 유형', 'loan', { type: 'claim' })] }, { title: '기일', fields: [F('when', '기일', '2027-02-10', day), F('time', '시각', '14:30', { half: 1, type: 'time' }), F('room', '법정', '제201호 법정', half), F('say', '한 문장 결론', '피고가 빌려 간 500만원을 변제기가 지나도록 갚지 않아 청구합니다.', { ...area, rows: 2 }), F('floor', '합의 가능 범위', '원금 전액을 3개월 안에 나누어 받는 조건', { opt: 1 })] }],
    build: v => { const r = roles(v), q = JUDGE_Q[v.claim] || JUDGE_Q.loan; return [T('변론기일 준비 메모'), ...head(v), P(`기일    ${date(v.when, '기일')} ${blank(v.time, '시각')}  ${v.room || ''}`), B('처음에 할 말'), P(blank(v.say, '한 문장 결론')), B('내 증거'), ...(evs(v).length ? evs(v).map((e, i) => P(`${r.mark} 제${i + 1}호증  ${e.name.trim()}${e.aim ? `  (${e.aim})` : ''}`)) : [P('［증거를 등록하십시오］')]), B('재판부가 물을 수 있는 질문'), ...numbered(q), ...(v.floor ? [B('합의 가능 범위'), P(v.floor)] : []), B('기일이 끝나기 전에 확인할 것'), ...numbered(['다음 기일의 날짜와 시각', '추가로 제출할 서면과 증거, 제출 기한', '조정이나 화해를 권유받았다면 금액, 지급일, 불이행 시 조건'])]; } },

  appeal: { group: '판결 이후', name: '항소장', desc: '1심 판결문을 송달받은 날부터 2주 안에 냅니다.', place: '1심 판결을 한 법원 또는 전자소송', ev: 0, fee: 'appeal', due: 'appeal',
    attach: ['항소장 부본(종이 접수 시)'], tips: ['항소법원이 아니라 1심 법원에 냅니다.', '항소이유를 적지 않았다면 항소기록 접수통지를 받은 날부터 40일 안에 항소이유서를 내야 합니다.', '"사실오인의 위법이 있다"처럼 형식적으로만 적으면 항소이유를 적지 않은 것으로 볼 수 있습니다. 어느 판단이 왜 틀렸는지 적으십시오.'],
    groups: [{ title: '1심 사건', fields: [...CASE, F('d1', '판결 선고일', '2027-03-10', day), F('got', '판결문 송달일', '2027-03-15', day), F('claimName', '사건명', '대여금', half), F('lost', '1심 결과', 'all', { type: 'select', options: [['all', '전부 패소'], ['part', '일부 패소']], half: 1 })] }, { title: '당사자', fields: [...ME('항소인'), ...YOU('피항소인')] }, { title: '항소 내용', fields: [F('main', '1심 판결 주문', '원고의 청구를 기각한다. 소송비용은 원고가 부담한다.', { ...area, rows: 3, hint: '판결문의 주문을 그대로 옮기십시오.' }), F('apAmt', '항소심에서 다투는 금액', '5,000,000', { type: 'money', half: 1 }), F('reason', '항소이유', '1심은 갑 제2호증 문자메시지의 "빌린 돈"이라는 표현을 판단하지 않았습니다.', { ...area, rows: 5, opt: 1 })] }],
    build: v => { const r = roles(v), all = v.lost !== 'part', first = all ? '원심판결을 취소한다.' : `원심판결 중 ${r.me} 패소 부분을 취소한다.`;
      return [T('항    소    장'), ...party(`항소인(${r.me})`, v, 'me'), ...party(`피항소인(${r.you})`, v, 'you'), P(`위 당사자 사이의 ${blank(v.court, '담당 법원')} ${blank(v.caseNo, '사건번호')} ${blank(v.claimName, '사건명')} 사건에 관하여 위 법원이 ${date(v.d1, '판결 선고일')} 선고한 판결에 대하여 ${r.me}는 불복하므로 항소를 제기합니다. (판결정본 송달일: ${date(v.got, '판결문 송달일')})`, { gap: 1 }), H('원심판결의 표시'), P(blank(v.main, '1심 판결 주문')), H('항 소 취 지'), ...numbered(v.side === 'received' ? [first, `${all ? '' : '위 취소 부분에 해당하는 '}원고의 청구를 기각한다.`, '소송총비용은 원고가 부담한다.'] : [first, `피고는 원고에게 금 ${money(v.apAmt)} 및 이에 대하여 이 사건 소장 부본 송달일 다음 날부터 다 갚는 날까지 연 ${RATES.interest.suit}%의 비율로 계산한 돈을 지급하라.`, '소송총비용은 피고가 부담한다.', '제2항은 가집행할 수 있다.']), P('라는 판결을 구합니다.'), H('항 소 이 유'), P(v.reason ? v.reason.trim() : '항소이유는 항소기록 접수통지를 받은 날부터 40일 이내에 항소이유서로 제출하겠습니다.'), ...sign(`항소인(${r.me})`, v, to(v))]; } },

  property: { group: '판결 이후', name: '재산명시신청서', desc: '확정판결 뒤 채무자에게 재산목록을 내게 합니다.', place: '채무자 주소지 지방법원(시·군법원 제외) 또는 전자소송', ev: 0, side: 'claim', feeText: '인지 1,000원과 송달료',
    attach: ['집행력 있는 판결정본 등 집행권원', '송달증명원', '확정증명원'], tips: ['가집행선고만 있고 확정되지 않은 판결로는 신청할 수 없습니다.', '채무자가 정당한 사유 없이 출석하지 않거나 목록 제출을 거부하면 20일 이내의 감치에 처해질 수 있습니다.', '목록을 받은 뒤 예금·급여·부동산에 대한 압류를 따로 신청해야 돈을 받을 수 있습니다.'],
    groups: [{ title: '법원', fields: [F('court2', '신청할 법원', '수원지방법원 성남지원', { type: 'court', from: ['youAddr'], hint: '채무자 주소지의 지방법원 본원 또는 지원' })] }, PARTIES('채권자', '채무자'), { title: '집행권원', fields: [F('tk', '종류', '확정판결', { type: 'select', options: ['확정판결', '확정된 지급명령', '확정된 이행권고결정', '조정조서', '화해권고결정'].map(x => [x, x]), half: 1 }), F('caseNo', '사건번호', '2027가소12345', half), F('court', '결정한 법원', '수원지방법원 성남지원'), F('title', '집행권원에 적힌 채무', '금 5,000,000원 및 이에 대하여 2026. 7. 1.부터 다 갚는 날까지 연 12%의 비율로 계산한 돈', { ...area, rows: 3 }), F('unpaid', '이행하지 않은 금액', '5,000,000', { type: 'money', half: 1, hint: '원금 기준' })] }],
    build: v => [T('재 산 명 시 신 청 서'), ...party('채권자', v, 'me'), ...party('채무자', v, 'you'), B('집행권원의 표시'), P(`${blank(v.court, '결정한 법원')} ${blank(v.caseNo, '사건번호')} 사건의 ${v.tk || '확정판결'}`), B('집행권원에 적힌 채무'), P(blank(v.title, '집행권원에 적힌 채무')), B('채무자가 이행하지 않은 금전채무액'), P(`금 ${money(v.unpaid)} 및 이에 대한 지연손해금`), H('신 청 취 지'), P('채무자는 재산상태를 명시한 재산목록을 제출하라.\n라는 명령을 구합니다.'), H('신 청 사 유'), ...numbered(['채권자는 채무자에 대하여 위 집행권원을 가지고 있습니다.', '채무자는 현재까지 위 채무를 이행하지 않고 있고, 채권자는 채무자의 재산을 쉽게 찾을 수 없습니다.', '이에 강제집행을 위하여 채무자의 재산을 명시할 필요가 있어 이 신청을 합니다.']), H('첨 부 서 류'), ...numbered(['집행력 있는 집행권원 정본 1통', '송달증명원 1통', '확정증명원 1통']), ...sign('채권자', v, to(v, 'court2'))] },

  wage: { group: '행정·수사기관', name: '임금체불 진정서', desc: '체불된 임금·퇴직금을 노동청에 신고합니다.', place: '사업장 관할 지방고용노동청 또는 고용노동부 누리집', ev: 1, feeText: '없음',
    attach: ['근로계약서', '급여 입금 내역', '출퇴근 기록'], tips: ['진정을 냈다고 소멸시효 3년이 멈추지 않습니다. 오래된 임금은 소송을 함께 준비하십시오.', '체불이 확인되면 확인서를 받아 대지급금이나 법률구조공단의 소송 지원을 신청할 수 있습니다.'],
    groups: [{ title: '진정인', fields: ME('진정인') }, { title: '사업장', fields: [F('youName', '대표자 성명', '박대표', half), F('co', '상호', '○○상사', half), F('youAddr', '사업장 주소', '경기도 성남시 분당구 ○○로 34'), F('youTel', '사업장 연락처', '031-000-0000', { opt: 1, type: 'tel' })] }, { title: '근로 내용과 체불액', fields: [F('d1', '입사일', '2025-01-06', day), F('d2', '퇴사일', '2026-09-30', { ...day, opt: 1, hint: '재직 중이면 비워 두십시오.' }), F('job', '담당 업무', '매장 관리', half), F('pay', '약정 임금', '월 2,500,000원, 매월 10일 지급', half), F('unpaid', '체불 내역', '2026년 9월분 임금 2,500,000원\n퇴직금 4,000,000원', { ...area, rows: 4, hint: '한 줄에 한 항목' }), F('amount', '체불액 합계', '6,500,000', { type: 'money' }), F('more', '그 밖의 사정', '사업주는 2026. 10. 20. 문자메시지로 체불 사실을 인정하였습니다.', { ...area, opt: 1, tl: 1 }), F('office', '제출할 노동청', '중부지방고용노동청 성남지청', { opt: 1 })] }],
    build: v => [T('진    정    서'), P('(임금 등 체불)', { align: 'c' }), ...party('진정인', v, 'me'), B(`피진정인    ${blank(v.youName, '대표자 성명')} (${blank(v.co, '상호')} 대표)`), P(`주소  ${blank(v.youAddr, '사업장 주소')}`, { indent: 1 }), ...(v.youTel ? [P(`연락처  ${v.youTel}`, { indent: 1 })] : []), H('진 정 취 지'), P('피진정인이 체불한 금품을 지급하도록 조사하여 조치하여 주시기 바랍니다.'), H('진 정 이 유'), ...numbered([`진정인은 ${date(v.d1, '입사일')}부터 ${v.d2 ? date(v.d2) + '까지' : '현재까지'} 위 사업장에서 ${blank(v.job, '담당 업무')} 업무에 종사하였습니다.`, `약정 임금은 ${blank(v.pay, '약정 임금')}입니다.`, `피진정인은 다음 금품을 지급하지 않았습니다.\n${blank(v.unpaid, '체불 내역')}\n합계 금 ${money(v.amount)}`, ...lines(v.more)]), ...evidence(v), ...sign('진정인', v, `${v.office || '○○지방고용노동청'}장 귀하`)] },

  complaint: { group: '행정·수사기관', name: '고소장(사기)', desc: '거래 대금을 편취당했을 때 수사를 요청합니다.', place: '경찰서 민원실', ev: 1, feeText: '없음',
    attach: ['이체확인증', '대화 내역', '판매 게시글 캡처'], tips: ['허위 사실로 고소하면 무고죄가 될 수 있습니다. 직접 겪은 일과 추측을 구별하십시오.', '단순히 약속을 지키지 못한 것만으로는 사기가 아닐 수 있습니다. 처음부터 속인 정황을 적으십시오.', '형사재판이 열리면 배상명령을 신청할 수 있습니다.'],
    groups: [{ title: '고소인', fields: ME('고소인') }, { title: '피고소인', fields: [F('youName', '성명', '이두리', { opt: 1, half: 1, hint: '모르면 비워 두십시오.' }), F('youTel', '연락처·아이디', '010-0000-0001', { opt: 1, half: 1 }), F('youAcc', '입금 계좌', '○○은행 000-000-000000', { opt: 1 })] }, { title: '범죄 사실', fields: [F('d1', '최초 연락일', '2026-07-11', day), F('d2', '송금일', '2026-07-12', day), F('where', '거래 경로', '중고거래 앱의 판매 게시글'), F('item', '거래 대상', '중고 카메라 1대', half), F('amount', '송금액', '800,000', { type: 'money', half: 1 }), F('lie', '속인 내용', '입금하면 당일 택배로 보내겠다고 하였습니다.', area), F('then', '송금 뒤의 경과', '물건을 보내지 않고 2026. 7. 14.부터 연락을 받지 않습니다.', area), F('sign', '처음부터 속였다고 보는 정황', '같은 계좌로 피해를 입었다는 신고 글이 여러 건 있습니다.', { ...area, opt: 1 }), F('office', '제출할 경찰서', '서울마포경찰서', { opt: 1 })] }],
    build: v => [T('고    소    장'), ...party('고소인', v, 'me'), B(`피고소인    ${v.youName || '성명불상'}`), ...(v.youTel ? [P(`연락처·아이디  ${v.youTel}`, { indent: 1 })] : []), ...(v.youAcc ? [P(`입금 계좌  ${v.youAcc}`, { indent: 1 })] : []), H('고 소 취 지'), P('고소인은 피고소인을 사기죄로 고소하오니 철저히 수사하여 처벌하여 주시기 바랍니다.'), H('범 죄 사 실'), ...numbered([`고소인은 ${date(v.d1, '최초 연락일')} ${blank(v.where, '거래 경로')}을(를) 통하여 피고소인과 연락하게 되었습니다.`, `피고소인은 고소인에게 다음과 같이 말하였습니다. ${blank(v.lie, '속인 내용')}`, `고소인은 이를 믿고 ${date(v.d2, '송금일')} ${blank(v.item, '거래 대상')}의 대금으로 금 ${money(v.amount)}을 송금하였습니다.`, blank(v.then, '송금 뒤의 경과'), ...(v.sign ? [v.sign.trim()] : [])]), ...evidence(v), P('이 고소장에 적은 내용은 고소인이 알고 있는 사실과 다름이 없습니다.', { gap: 1 }), ...sign('고소인', v, `${v.office || '○○경찰서'}장 귀하`)] },
};

const JUDGE_Q = {
  loan: ['돈은 언제, 어떤 방법으로 건넸습니까?', '차용증을 쓰지 않은 이유는 무엇입니까?', '갚기로 한 날과 이자는 어떻게 정했습니까?', '지금까지 일부라도 받은 돈이 있습니까?', '증여나 투자금이라는 상대방 주장에 어떻게 답하겠습니까?'],
  deposit: ['계약은 언제, 어떤 방식으로 끝났습니까?', '갱신하지 않겠다는 통지는 언제 했습니까?', '집은 비워 주었습니까? 열쇠나 비밀번호는 언제 전달했습니까?', '밀린 차임이나 수리비가 있습니까?'],
  goods: ['물건은 언제, 몇 개를 넘겼습니까?', '상대방이 받았다는 자료가 있습니까?', '하자가 있다는 연락을 받은 적이 있습니까?', '일부라도 받은 대금이 있습니까?'],
  service: ['계약에서 정한 업무 범위는 어디까지였습니까?', '일을 마쳤다는 확인을 받았습니까?', '수정이나 하자 요구가 있었습니까?', '일부라도 받은 대금이 있습니까?'],
  insurance: ['보험사가 근거로 든 약관은 몇 조입니까?', '치료 목적이었다는 자료는 무엇입니까?', '가입할 때 과거 병력을 알렸습니까?', '청구한 금액은 어떻게 계산했습니까?'],
  damage: ['사고는 어떻게 일어났습니까?', '본인의 부주의는 없었습니까?', '치료비와 사고 사이의 관계를 보여 주는 자료가 있습니까?', '보험금이나 합의금을 받은 적이 있습니까?'],
  sale: ['계약을 해제한다고 언제 알렸습니까?', '받은 물건이 있다면 돌려주었습니까?', '환불 규정을 안내받았습니까?', '상대방과 나눈 대화가 남아 있습니까?'],
};

function docFields(doc, v) {
  return doc.groups.map(g => ({ ...g, fields: (g.dynamic ? [...claimOf(v).ask.map(f => ({ ...f, claimField: 1 })), ...g.fields] : g.fields).filter(f => !f.only || f.only(v)) }));
}
const fieldKey = (docId, claim, f) => f.claimField ? `c.${claim || 'loan'}.${f.id}` : SHARED.has(f.id) ? f.id : `${docId}.${f.id}`;
// 사건에 저장된 값을 서식이 쓰는 이름으로 모은다.
function values(docId, c) {
  const v = { claim: c.f.claim || 'loan', today: c.f.today, ev: c.ev, side: DOCS[docId].side || c.side };
  for (const g of docFields(DOCS[docId], v)) for (const f of g.fields) { const x = c.f[fieldKey(docId, v.claim, f)]; v[f.id] = x ?? f.def ?? (f.type === 'select' ? f.options[0][0] : f.type === 'claim' ? 'loan' : ''); }
  for (const g of docFields(DOCS[docId], v)) for (const f of g.fields) if (!(f.id in v)) v[f.id] = c.f[fieldKey(docId, v.claim, f)] ?? f.def ?? '';
  return v;
}
function sampleValues(docId, claim, side) {
  const v = { claim, today: '2026-12-21', side: DOCS[docId].side || side, ev: [{ name: '계좌이체 확인증', date: '2026-03-02', author: '○○은행', aim: '돈을 보낸 사실과 금액' }, { name: '문자메시지 출력물', date: '2026-04-05', author: '원고, 피고', aim: '상대방이 "빌린 돈"이라고 표현한 사실' }] };
  for (const g of docFields(DOCS[docId], v)) for (const f of g.fields) if (f.type !== 'claim') v[f.id] = f.ex;
  return v;
}
const cells = b => b.table ? b.table.flat().join(' ') : b.text;
const countBlanks = blocks => blocks.reduce((n, b) => n + (cells(b).match(/［[^］]*］/g) || []).length, 0);
const docText = blocks => blocks.map(b => b.table ? '\n' + b.table.map(r => r.join(' | ')).join('\n') : (b.gap ? '\n' : '') + (b.align === 'r' ? '          ' : '') + b.text).join('\n').trim();
if (typeof module !== 'undefined') module.exports = { JUDGE_Q, DOCS, CLAIMS, SHARED, docFields, fieldKey, values, sampleValues, countBlanks, docText, digits, lines };
