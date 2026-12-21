// 비용·이자·기한 계산. 화면과 무관한 순수 함수만 둡니다.
if (typeof require !== 'undefined' && typeof RATES === 'undefined') globalThis.RATES = require('./rates.js').RATES;

const floor100 = n => Math.floor(Math.round(n * 100) / 100 / 100) * 100;

// kind: suit(소장) | order(지급명령) | mediation(조정) | appeal(항소)
function stampFee(value, kind = 'suit', electronic = true) {
  if (!(value > 0)) return 0;
  const row = RATES.stamp.find(r => value < r.under);
  let fee = value * row.rate + row.add;
  if (kind === 'order' || kind === 'mediation') fee /= 10;
  if (kind === 'appeal') fee *= 1.5;
  fee = Math.max(RATES.stampMin, floor100(fee));
  return electronic ? floor100(fee * RATES.eDiscount) : fee;
}

function roundsFor(value, kind = 'suit') {
  if (kind === 'suit') return value <= RATES.smallClaim ? RATES.rounds.small : RATES.rounds.single;
  return RATES.rounds[kind];
}

// 전자소송이고 1인당 6회분을 넘으면 내는 쪽 본인 몫은 빠집니다.
function serviceFee(value, kind = 'suit', electronic = true, mine = 1, others = 1) {
  const n = roundsFor(value, kind);
  const people = electronic && n > 6 && others > 0 ? others : mine + others;
  return people * n * RATES.serviceFee;
}

function courtCost(value, kind, electronic, mine = 1, others = 1) {
  const stamp = stampFee(value, kind, electronic), service = serviceFee(value, kind, electronic, mine, others);
  return { stamp, service, total: stamp + service };
}

// 졌을 때 물어줄 수 있는 상대방 변호사보수의 기준액 (한 심급)
function lawyerFeeCap(value) {
  if (!(value > 0)) return 0;
  const r = RATES.lawyerFee.find(x => value <= x.upto);
  return Math.floor(r.base + (value - r.from) * r.rate);
}

// 날짜는 'YYYY-MM-DD' 문자열로 주고받고, 내부에서는 UTC로만 셉니다.
const toDay = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromDay = t => new Date(t).toISOString().slice(0, 10);
const DAY = 864e5;
const addDays = (s, n) => fromDay(toDay(s) + n * DAY);
function addMonths(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return fromDay(Date.UTC(y, m - 1 + n, Math.min(d, last)));
}
const weekday = s => new Date(toDay(s)).getUTCDay();
const daysBetween = (a, b) => Math.round((toDay(b) - toDay(a)) / DAY);

// 받은 날은 빼고 센다(민법 157조). 끝이 토·일이면 다음 월요일(민법 161조).
// 공휴일은 일부러 반영하지 않는다: 실제보다 늦은 날짜를 알려 주는 것보다 안전하다.
function deadline(received, rule) {
  const raw = rule.months ? addMonths(received, rule.months) : addDays(received, rule.days);
  const w = weekday(raw);
  const due = w === 6 ? addDays(raw, 2) : w === 0 ? addDays(raw, 1) : raw;
  return { raw, due, moved: raw !== due };
}

// 단리. 시작일과 끝일을 모두 이자가 붙는 날로 센다.
function simpleInterest(principal, ratePct, from, to) {
  const days = daysBetween(from, to) + 1;
  if (days <= 0) return { days: 0, amount: 0 };
  return { days, amount: Math.floor(principal * ratePct / 100 * days / 365) };
}

// 송달일을 기준으로 앞은 약정·법정이율, 뒤는 소송촉진법 이율로 나누어 계산한다.
function claimTotal(principal, ratePct, from, served, to) {
  const cut = served && served >= from && served < to;
  const a = simpleInterest(principal, ratePct, from, cut ? served : to);
  const r2 = Math.max(ratePct, RATES.interest.suit);
  const b = cut ? { ...simpleInterest(principal, r2, addDays(served, 1), to), rate: r2 } : null;
  return { a, b, interest: a.amount + (b ? b.amount : 0) };
}
// 달력 파일(.ics). 마감 7일 전과 1일 전에 알린다.
function makeIcs(items, stamp) {
  const e = s => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//honso//KO', ...items.flatMap((x, i) => ['BEGIN:VEVENT', `UID:${x.date}-${i}-honso`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${x.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(x.date, 1).replace(/-/g, '')}`, `SUMMARY:${e(x.title)}`, ...['-P7D', '-P1D'].flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(x.title)}`, `TRIGGER:${t}`, 'END:VALARM']), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const krDate = s => { const [y, m, d] = s.split('-').map(Number); return `${y}. ${m}. ${d}.`; };

if (typeof module !== 'undefined') module.exports = { stampFee, serviceFee, courtCost, lawyerFeeCap, deadline, simpleInterest, won, krDate, addDays, addMonths, daysBetween, weekday, claimTotal, makeIcs };
