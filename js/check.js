// AI가 쓴 글에서 판례 번호와 법조문을 찾아 형식이 이상한 것을 가려냅니다.
// 형식이 맞아도 실제로 있는 판례라는 뜻은 아니므로 '정상'이라고 말하지 않습니다.
const CASE_CODES = {
  가합: '민사 1심 합의', 가단: '민사 1심 단독', 가소: '민사 소액', 나: '민사 항소', 다: '민사 상고(대법원)', 라: '민사 항고', 마: '민사 재항고(대법원)', 그: '민사 특별항고(대법원)', 바: '민사 준항고', 머: '민사 조정', 차: '지급명령', 차전: '전자 지급명령',
  카합: '민사 신청 합의', 카단: '민사 신청 단독', 카기: '민사 신청 기타', 카확: '소송비용 확정', 카임: '임차권등기', 카소: '민사 신청 소액', 카담: '담보', 카공: '공시최고', 카구: '소송구조', 카불: '채무불이행자', 카명: '재산명시', 카조: '재산조회', 카열: '열람 제한', 카정: '집행정지',
  타경: '경매', 타채: '채권 압류', 타기: '집행 기타', 타배: '배당', 타인: '인도명령', 재나: '민사 항소 재심', 재다: '민사 상고 재심(대법원)', 재가합: '민사 재심', 재가단: '민사 재심', 재가소: '민사 재심',
  고합: '형사 1심 합의', 고단: '형사 1심 단독', 고정: '형사 정식재판', 고약: '약식명령', 노: '형사 항소', 도: '형사 상고(대법원)', 로: '형사 항고', 모: '형사 재항고(대법원)', 오: '비상상고(대법원)', 초기: '형사 신청', 초재: '재정신청', 재고합: '형사 재심', 재고단: '형사 재심', 재노: '형사 재심', 재도: '형사 재심(대법원)', 전도: '부착명령(대법원)', 감도: '치료감호(대법원)', 보도: '보호관찰(대법원)',
  구합: '행정 1심 합의', 구단: '행정 1심 단독', 구: '행정 1심(옛 표기)', 누: '행정 항소', 두: '행정 상고(대법원)', 루: '행정 항고', 무: '행정 재항고(대법원)', 아: '행정 신청', 추: '기관소송(대법원)', 수: '선거(대법원)', 우: '선거',
  드합: '가사 1심 합의', 드단: '가사 1심 단독', 드: '가사 1심(옛 표기)', 르: '가사 항소', 므: '가사 상고(대법원)', 브: '가사 항고', 스: '가사 재항고(대법원)', 으: '가사 특별항고(대법원)', 느합: '가사 비송', 느단: '가사 비송', 느: '가사 비송(옛 표기)', 너: '가사 조정', 즈합: '가사 신청', 즈단: '가사 신청', 즈기: '가사 신청',
  허: '특허 1심', 후: '특허 상고(대법원)', 흐: '특허 재항고(대법원)', 회합: '회생', 회단: '회생', 간회합: '간이회생', 간회단: '간이회생', 하합: '파산', 하단: '파산', 하면: '면책', 개회: '개인회생', 개보: '개인회생 보전',
  헌가: '위헌법률심판', 헌나: '탄핵', 헌다: '정당해산', 헌라: '권한쟁의', 헌마: '헌법소원', 헌바: '위헌소원', 헌사: '헌재 신청', 헌아: '헌재 재심',
};
const isSupremeCode = c => /대법원/.test(CASE_CODES[c] || '');
const COURT = /(대법원|헌법재판소|[가-힣]{2,6}(?:고등|지방|가정|행정|회생)법원(?:\s?[가-힣]{2,4}지원)?|[가-힣]{2,4}고법|[가-힣]{2,4}지법|특허법원)/g;

function findCases(text, today) {
  const [ty, tm, td] = today.split('-').map(Number);
  const re = /(?<![0-9A-Za-z가-힣])((?:19|20)\d{2}|\d{2})\s?([가-힣]{1,3})\s?(\d{1,7})(?!\d|\s?(?:원|년|월|일|명|개|회|건|조|항|호|만|천|백|억|%|분|시|세|평|층|동|번|권|장|쪽))/g;
  const out = [], seen = new Set();
  for (const m of text.matchAll(re)) {
    const [raw, y, code, no] = m;
    const known = code in CASE_CODES;
    const before = text.slice(Math.max(0, m.index - 60), m.index);
    const after = text.slice(m.index + raw.length, m.index + raw.length + 16);
    const looksLikeCase = known || /선고|자\s*$/.test(before) || /^\s*(판결|결정|호|전원)/.test(after);
    // 한 글자 부호는 우연히 겹치기 쉬워 앞뒤에 판례 표시가 있거나 번호가 네 자리 이상일 때만 본다.
    if (!looksLikeCase || (known && code.length === 1 && no.length < 3 && !/선고|판결|결정|법원|판례|사건/.test(before + after))) continue;
    const id = y + code + no;
    if (seen.has(id)) continue;
    seen.add(id);
    const bad = [], warn = [];
    const year = y.length === 4 ? +y : 1900 + +y;
    if (y.length === 2 && +y <= 47) bad.push('2000년 이후 사건은 연도를 네 자리로 씁니다. 두 자리 연도가 맞지 않습니다.');
    else if (year > ty) bad.push(`${year}년은 아직 오지 않았습니다.`);
    if (!known) bad.push(`'${code}'는 법원에서 쓰는 사건 종류 글자 목록에 없습니다.`);
    if (+no === 0) bad.push('일련번호가 0입니다.');
    const court = [...before.matchAll(COURT)].pop();
    if (court && known) {
      const c = court[1];
      if (c === '대법원' && !isSupremeCode(code)) bad.push(`대법원 사건이라고 썼지만 '${code}'는 ${CASE_CODES[code]} 사건 글자입니다.`);
      if (c !== '대법원' && c !== '헌법재판소' && isSupremeCode(code)) bad.push(`${c} 사건이라고 썼지만 '${code}'는 대법원 사건 글자입니다.`);
      if (c === '헌법재판소' && code[0] !== '헌') bad.push(`헌법재판소 사건은 '헌'으로 시작합니다.`);
    }
    const d = [...before.matchAll(/(\d{4})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?\s*(?:자|선고)?/g)].pop();
    if (d) {
      const [Y, M, D] = [+d[1], +d[2], +d[3]], dt = new Date(Date.UTC(Y, M - 1, D));
      if (dt.getUTCMonth() !== M - 1 || dt.getUTCDate() !== D) bad.push(`${Y}. ${M}. ${D}.은 달력에 없는 날짜입니다.`);
      else {
        if (Date.UTC(Y, M - 1, D) > Date.UTC(ty, tm - 1, td)) bad.push('선고일이 오늘보다 뒤입니다.');
        if (Y < year) bad.push('사건이 접수되기도 전에 선고된 것으로 되어 있습니다.');
        if (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) warn.push(`선고일 ${Y}. ${M}. ${D}.은 ${dt.getUTCDay() ? '토' : '일'}요일입니다. 주말 선고는 드뭅니다.`);
      }
    }
    if (/^(12345|11111|00000|99999|54321)$/.test(no)) warn.push('예시로 자주 쓰는 번호 모양입니다.');
    out.push({ id, code, kind: CASE_CODES[code] || '알 수 없음', court: court ? court[1] : '', bad, warn, level: bad.length ? 'bad' : warn.length ? 'warn' : 'look' });
  }
  return out;
}

const LAST_ARTICLE = { 민법: 1118, 민사소송법: 502, 형법: 372, 상법: 935, 형사소송법: 493, 근로기준법: 116, 민사집행법: 312 };
function findLaws(text) {
  const re = /「?\s*([가-힣]+(?:\s[가-힣]+){0,6}?(?:에 관한 특례법|에 관한 법률|특별법|기본법|보호법|보장법|소송법|집행법|심판법|기준법|규칙|법))\s*」?\s*(?:\([^)]{1,30}\)\s*)?제?\s?(\d{1,4})조(?:의\s?(\d{1,2}))?/g;
  const out = [], seen = new Set();
  for (const m of text.matchAll(re)) {
    let name = m[1].trim();
    if (!/에 관한/.test(name)) name = name.split(' ').pop();
    const art = +m[2], id = `${name} 제${art}조${m[3] ? '의' + m[3] : ''}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const max = LAST_ARTICLE[name], bad = [];
    if (max && art > max) bad.push(`${name}은 제${max}조까지로 알려져 있습니다. 없는 조문일 수 있습니다.`);
    if (art === 0) bad.push('제0조는 없습니다.');
    out.push({ id, name, bad, level: bad.length ? 'bad' : 'look', url: 'https://www.law.go.kr/법령/' + encodeURIComponent(name.replace(/\s/g, '')) + '/' + encodeURIComponent(`제${art}조${m[3] ? '의' + m[3] : ''}`) });
  }
  return out;
}

// AI에게 보내기 전에 가리는 개인정보
function maskPrivate(t) {
  let n = 0;
  const hit = tag => () => (n++, tag);
  const text = t
    .replace(/(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g, hit('[주민번호]'))
    .replace(/(?<!\d)01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, hit('[전화번호]'))
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, hit('[이메일]'))
    .replace(/(?<!\d)\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}(?!\d)/g, hit('[카드번호]'))
    .replace(/(?<![\d-])(?!(?:19|20)\d{2}-\d{1,2}-\d{1,2}(?![\d-]))\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,6})?(?![\d-])/g, hit('[계좌·전화]'));
  return { text, count: n };
}
if (typeof module !== 'undefined') module.exports = { findCases, findLaws, maskPrivate, CASE_CODES };
