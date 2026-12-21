// 법이나 규칙이 바뀌면 이 파일만 고치면 됩니다. 확인한 날짜도 함께 바꿔 주세요.
const RATES = {
  checked: '2026. 12. 21.',
  serviceFee: 5640,            // 송달료 1회분 (2026. 7. 1.부터)
  smallClaim: 30000000,        // 소액사건 상한
  stamp: [                     // 1심 소장 인지액 (민사소송 등 인지법 제2조)
    { under: 1e7, rate: 0.005, add: 0 },
    { under: 1e8, rate: 0.0045, add: 5000 },
    { under: 1e9, rate: 0.004, add: 55000 },
    { under: Infinity, rate: 0.0035, add: 555000 },
  ],
  stampMin: 1000,
  eDiscount: 0.9,              // 전자소송 인지액 10분의 9
  rounds: { small: 10, single: 15, order: 6, mediation: 5, appeal: 12 }, // 당사자 1인당 송달료 횟수
  interest: { civil: 5, commercial: 6, wage: 20, suit: 12, max: 20 },    // 연 %
  lawyerFee: [                 // 소송비용에 넣는 변호사보수 기준 (규칙 별표, 2020. 12. 28. 개정)
    { upto: 3e6, base: 300000, from: 0, rate: 0 },
    { upto: 2e7, base: 300000, from: 3e6, rate: 0.10 },
    { upto: 5e7, base: 2000000, from: 2e7, rate: 0.08 },
    { upto: 1e8, base: 4400000, from: 5e7, rate: 0.06 },
    { upto: 1.5e8, base: 7400000, from: 1e8, rate: 0.04 },
    { upto: 2e8, base: 9400000, from: 1.5e8, rate: 0.02 },
    { upto: 5e8, base: 10400000, from: 2e8, rate: 0.01 },
    { upto: Infinity, base: 13400000, from: 5e8, rate: 0.005 },
  ],
};
if (typeof module !== 'undefined') module.exports = { RATES };
