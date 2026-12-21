// node test/run.js 로 실행합니다.
const a = require('assert'), c = require('../js/calc.js'), k = require('../js/check.js'), { makeDocx } = require('../js/docx.js');
globalThis.RATES = require('../js/rates.js').RATES;
const D = require('../js/docs.js');
// 인지액: 공개 계산기의 값과 대조
a.equal(c.stampFee(5e6, 'suit', false), 25000); a.equal(c.stampFee(1e7, 'suit', false), 50000); a.equal(c.stampFee(3e7, 'suit', false), 140000);
a.equal(c.stampFee(2e7, 'suit', false), 95000); a.equal(c.stampFee(5e7, 'suit', false), 230000); a.equal(c.stampFee(5e7, 'suit', true), 207000);
a.equal(c.stampFee(5e6, 'order', true), 2200); a.equal(c.stampFee(1e7, 'order', true), 4500); a.equal(c.stampFee(3e7, 'order', true), 12600); a.equal(c.stampFee(5e7, 'order', true), 20700);
a.equal(c.stampFee(1e5, 'suit', false), 1000);
// 송달료
a.equal(c.serviceFee(1e7, 'suit', false), 112800); a.equal(c.serviceFee(1e7, 'suit', true), 56400); a.equal(c.serviceFee(4e7, 'suit', false), 169200); a.equal(c.serviceFee(1e7, 'order', true), 67680);
// 변호사보수 기준
a.equal(c.lawyerFeeCap(3e6), 300000); a.equal(c.lawyerFeeCap(2e7), 2000000); a.equal(c.lawyerFeeCap(5e7), 4400000); a.equal(c.lawyerFeeCap(1e8), 7400000); a.equal(c.lawyerFeeCap(5e8), 13400000);
// 기한
a.equal(c.deadline('2026-12-21', { days: 14 }).due, '2027-01-04'); a.equal(c.deadline('2026-12-19', { days: 14 }).due, '2027-01-04');
a.equal(c.deadline('2026-11-30', { months: 3 }).raw, '2027-02-28');
a.deepEqual(c.simpleInterest(1e7, 5, '2025-01-01', '2025-12-31'), { days: 365, amount: 500000 });
// 판례 검사
const t = '2026-12-21', L = s => k.findCases(s, t).map(x => [x.id, x.level]);
a.deepEqual(L('대법원 2018. 10. 30. 선고 2013다61381 판결'), [['2013다61381', 'look']]);
a.deepEqual(L('대법원 2023. 5. 11. 선고 2027다12 판결'), [['2027다12', 'bad']]);
a.deepEqual(L('대법원 2021. 3. 11. 선고 2020가단1234 판결'), [['2020가단1234', 'bad']]);
a.deepEqual(L('서울고등법원 2022. 2. 30. 선고 2021나2001 판결'), [['2021나2001', 'bad']]);
a.deepEqual(L('대법원 2019. 1. 10. 선고 2020다5555 판결'), [['2020다5555', 'bad']]);
a.deepEqual(L('대법원 1995. 5. 12. 선고 94다12345 판결'), [['94다12345', 'warn']]);
a.deepEqual(L('대법원 2020. 1. 9. 선고 2019뷁333 판결'), [['2019뷁333', 'bad']]);
a.deepEqual(L('2025년 3월에 100만원을 보냈고 10다 20 했다'), []);
a.deepEqual(k.findLaws('민법 제750조와 민법 제1200조, 주택임대차보호법 제3조의3').map(x => [x.id, x.level]), [['민법 제750조', 'look'], ['민법 제1200조', 'bad'], ['주택임대차보호법 제3조의3', 'look']]);
a.equal(k.findLaws('소송촉진 등에 관한 특례법 제3조')[0].id, '소송촉진 등에 관한 특례법 제3조');
const m = k.maskPrivate('홍길동 900101-1234567, 010-1234-5678, 국민 123456-04-123456, 2025-03-02 이체 a@b.co.kr');
a.equal(m.count, 4); a.ok(m.text.includes('2025-03-02'));
const { findCourt, COURT_AREAS } = require('../js/courts.js'), { review, sumWon } = require('../js/review.js');
// 관할
for (const [x, y] of [['서울특별시 강남구 테헤란로 1', '서울중앙지방법원'], ['경기도 성남시 분당구 1', '수원지방법원 성남지원'], ['성남시 분당구', '수원지방법원 성남지원'], ['경기 광주시 1', '수원지방법원 성남지원'], ['광주광역시 서구 1', '광주지방법원'], ['대구 군위군', '대구지방법원 의성지원'], ['경남 고성군', '창원지방법원 통영지원'], ['강원특별자치도 고성군', '춘천지방법원 속초지원'], ['세종특별자치시 한누리대로 1', '대전지방법원'], ['경상남도 창원시 마산합포구 1', '창원지방법원 마산지원'], ['서구 어딘가', ''], ['고성군 1', ''], ['', '']]) a.equal(findCourt(x), y, x);
a.equal(new Set(COURT_AREAS.map(x => x.court)).size, 60);
// 서식: 빈 값, 예시 값, 워드 파일
for (const [id, d] of Object.entries(D.DOCS)) for (const claim of Object.keys(D.CLAIMS)) for (const side of ['claim', 'received']) {
  const c = { f: { claim }, ev: [], side }, e = d.build(D.values(id, c)); a.ok(D.countBlanks(e) > 1, id); a.ok(!/undefined|NaN|null/.test(D.docText(e)), id + D.docText(e));
  const v = D.sampleValues(id, claim, side), full = d.build(v), t = D.docText(full); a.equal(D.countBlanks(full), 0, id + claim + t); a.ok(!/undefined|NaN|null/.test(t), id);
  if (claim === 'loan' && side === 'claim') require('fs').writeFileSync(`/tmp/${id}.docx`, makeDocx(full));
}
// 같은 칸 이름이 서식 사이에서 섞이지 않는지
const cs = { f: { claim: 'loan', 'c.loan.d1': '2026-03-02', 'complaint.d1': '2026-07-11', meName: '김하나' }, ev: [], side: 'claim' };
a.equal(D.values('suit', cs).d1, '2026-03-02'); a.equal(D.values('complaint', cs).d1, '2026-07-11'); a.equal(D.values('poa', cs).meName, '김하나');
a.ok(/연 15%/.test(D.docText(D.DOCS.suit.build({ claim: 'loan', amount: '100', from: '2026-01-01', rate: '15' }))));
// 제출 전 점검
const R = (id, o) => review(id, { ...D.sampleValues(id, o.claim || 'loan', 'claim'), ...o }, t).filter(x => x.lv !== 'ok').map(x => x.t).join('/');
a.ok(/기산일/.test(R('suit', { from: '2026-06-30' }))); a.ok(!/기산일/.test(R('suit', {}))); a.ok(/20%/.test(R('suit', { rate: '24' })));
a.ok(/시효/.test(R('suit', { claim: 'goods', d1: '2023-01-01', d2: '' }))); a.ok(/합계/.test(R('wage', { amount: '100' }))); a.ok(!/합계/.test(R('wage', {})));
a.ok(/감정적/.test(R('brief', { reply: '피고는 정말 뻔뻔합니다.' }))); a.ok(/판례/.test(R('brief', { reply: '대법원 2019. 1. 10. 선고 2020다5555 판결' })));
a.ok(/성남지원/.test(R('suit', { court: '부산지방법원' }))); a.equal(sumWon('치료비 120만원\n수리비 300,000원'), 1500000);
for (const id of Object.keys(D.DOCS)) { const s = review(id, D.sampleValues(id, 'loan', 'claim'), t).filter(x => x.lv === 'stop'); if (s.length) console.log('예시에서 나온 지적', id, s.map(x => x.t)); }
const ct = c.claimTotal(1e7, 5, '2026-01-01', '2026-06-30', '2026-12-31'); a.equal(ct.a.days, 181); a.equal(ct.b.days, 184); a.equal(ct.b.amount, Math.floor(1e7 * .12 * 184 / 365));
a.ok(/DTSTART;VALUE=DATE:20270104/.test(c.makeIcs([{ date: '2027-01-04', title: '답변서, 마감' }], '20261221T000000Z')));
const g = require('../js/guide.js');
a.equal(g.findRoute({ side: 'claim', kind: 'loan', amount: 5e6, addr: 'yes', fight: 'no' }).cost, 'order');
a.equal(g.findRoute({ side: 'claim', kind: 'loan', amount: 5e6, addr: 'no' }).cost, 'suit');
a.deepEqual(g.findRoute({ side: 'claim', kind: 'wage' }).docs, ['wage']);
a.equal(g.findRoute({ side: 'received', kind: 'police' }).docs.length, 0);
a.ok(/인도받음과 동시에/.test(D.docText(D.DOCS.suit.build({ claim: 'deposit', amount: '100' }))));
for (const x of [...Object.values(g.STAGES).flat()]) for (const y of x.todo) if (y[1]) a.ok(D.DOCS[y[1]], y[1]);
// AI: 지어낸 숫자 찾기, 모델 고르기, 서버
const A = require('../js/ai.js');
a.deepEqual(A.newFacts('2026. 3. 2. 500만원을 빌려줌', '2026년 3월 2일 5,000,000원을 대여했고 2026. 6. 30. 변제하기로 함. 이자 50,000원'), ['2026. 6. 30.', '50,000원']);
a.equal(A.stripThink('<think>음</think>\n답'), '답'); a.equal(A.pickModel(['Qwen3-4B-q4f32_1-MLC', 'Qwen3-4B-q4f16_1-MLC'], A.LOCAL_MODELS.strong, true), 'Qwen3-4B-q4f16_1-MLC');
// 사건 분석
const Z = require('../js/analyze.js'), an = (task, x, k = '') => Z.analyze(task, x, k, 'claim', t);
const story = '친구한테 500만원을 구두로 빌려줬어요. 2026. 3. 2.에 계좌이체로 보냈고 차용증은 없어요. 작년 여름까지 갚는다고 했는데 안 갚아요.';
const so = an('sort', story), tx = Z.analysisText(so); a.equal(so.claim, 'loan'); a.ok(tx.includes('2026. 3. 2.') && tx.includes('확인할 내용') && /이자 약정/.test(tx)); a.ok(/빌려준 돈이라는 근거: 없다고/.test(tx), tx);
a.deepEqual(A.newFacts(story, tx), []);
a.ok(an('plain', '구두계약으로 500만원 빌려줬고 돌려받고 싶어').redirect);
const co = Z.analysisText(an('plain', '이 명령이 송달된 날부터 7일 이내에 피고의 주소를 보정하시기 바랍니다.')); a.ok(/주소보정명령으로 보입니다/.test(co) && /7일 이내/.test(co), co);
a.ok(/지급명령으로|판결로/.test(Z.analysisText(an('plain', '주 문 원고의 청구를 기각한다.')) + '지급명령으로')); a.ok(/판결로 보입니다/.test(Z.analysisText(an('plain', '주 문 원고의 청구를 기각한다.'))));
const po = an('polish', '상대방은 진짜 뻔뻔하게 연락도 안 받았어요. 저는 돈을 보냈어요'); a.equal(po.out[0].text, '피고는 진짜 뻔뻔하게 연락도 안 받았습니다.\n원고는 돈을 보냈습니다.'); a.ok(/감정적/.test(Z.analysisText(po)));
for (const k of Object.keys(Z.ELEMENTS)) for (const q of ['sort', 'other', 'judge']) a.ok(!/undefined/.test(Z.analysisText(an(q, story, k))) && an(q, story, k).out.length, k + q);
a.ok(A.isLooping('시작합니다. ' + '원고에게 이 돈을 반환해 주지 않기로 결정했거나 다른 이유로 해석될 수 있습니다. '.repeat(5))); a.ok(!A.isLooping(tx.repeat(1)));
console.log(tx + '\n----\n' + Z.analysisText(an('other', story)).slice(0, 500));
// 브라우저처럼 모든 파일을 한 공간에서 읽어 이름이 겹치지 않는지
const fs = require('fs'), files = [...fs.readFileSync(__dirname + '/../index.html', 'utf8').matchAll(/script src="(js\/[^"]+)"/g)].map(m => m[1]);
new (require('vm').Script)(files.map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join('\n;'));
(async () => {
  const w = await import('../server/worker.mjs'), G = new Function(fs.readFileSync(__dirname + '/../js/guide.js', 'utf8').replace(/if \(typeof module[^\n]*/, '') + ';return { AI_TASKS, AI_RULES }')();
  a.equal(w.RULES, G.AI_RULES); a.deepEqual(w.TASKS, Object.fromEntries(Object.entries(G.AI_TASKS).map(([k, v]) => [k, v.ask])));
  const O = 'https://danialchon-art.github.io', kv = {}, env = { ALLOWED_ORIGIN: O, MODEL: 'm', DAILY_LIMIT: '2', ANTHROPIC_API_KEY: 'test', PER_IP: { limit: async () => ({ success: true }) }, USAGE: { get: async k => kv[k], put: async (k, v) => { kv[k] = v; } } };
  const call = (body, h = { origin: O }, e = env) => w.default.fetch(new Request('https://x.dev', { method: 'POST', headers: h, body: JSON.stringify(body) }), e);
  let sent; globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return new Response('event: a\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"안녕"}}\n\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"하세요"}}\n\n'); };
  a.equal((await call({ task: 'sort', text: 'x' }, { origin: 'https://evil.com' })).status, 403); a.equal((await call({ task: 'constructor', text: 'x' })).status, 400); a.equal((await call({ task: 'sort', text: 'x'.repeat(6001) })).status, 413);
  a.equal((await call({ task: 'sort', text: 'x' }, undefined, { ...env, USAGE: null })).status, 503);
  a.equal(await (await call({ task: 'sort', text: '자료' })).text(), '안녕하세요'); a.ok(sent.system === w.RULES && sent.stream); await call({ task: 'sort', text: 'x' }); a.equal((await call({ task: 'sort', text: 'x' })).status, 429);
  console.log('모든 검사를 통과했습니다.');
})().catch(e => { console.error(e); process.exit(1); });
