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
// 모든 서식이 빈 값과 채운 값에서 만들어지는지
for (const [id, d] of Object.entries(D.DOCS)) for (const claim of Object.keys(D.CLAIMS)) {
  const empty = d.build({ claim }); a.ok(D.countBlanks(empty) > 2, id); a.ok(!/undefined|NaN|null/.test(D.docText(empty)), id);
  const v = { claim, today: '2026-12-21' };
  for (const g of D.docFields(d, v)) for (const f of g.fields) v[f.id] ??= f.type === 'claim' ? claim : f.type === 'select' ? f.options[0][0] : f.type === 'money' ? '5,000,000' : f.type === 'date' ? '2026-03-02' : f.type === 'num' ? '5' : f.label;
  const full = d.build(v); a.equal(D.countBlanks(full), 0, id + claim); a.ok(!/undefined|NaN|null/.test(D.docText(full)), id);
  if (claim === 'loan') require('fs').writeFileSync(`/tmp/${id}.docx`, makeDocx(full));
}
a.ok(/연 15%/.test(D.docText(D.DOCS.suit.build({ claim: 'loan', amount: '100', from: '2026-01-01', rate: '15' }))));
console.log('모든 검사를 통과했습니다.');
const g = require('../js/guide.js');
a.equal(g.findRoute({ side: 'claim', kind: 'loan', amount: 5e6, addr: 'yes', fight: 'no' }).cost, 'order');
a.equal(g.findRoute({ side: 'claim', kind: 'loan', amount: 5e6, addr: 'no' }).cost, 'suit');
a.deepEqual(g.findRoute({ side: 'claim', kind: 'wage' }).docs, ['wage']);
a.equal(g.findRoute({ side: 'received', kind: 'police' }).docs.length, 0);
a.ok(/인도받음과 동시에/.test(D.docText(D.DOCS.suit.build({ claim: 'deposit', amount: '100' }))));
console.log('길 찾기 검사도 통과했습니다.');
