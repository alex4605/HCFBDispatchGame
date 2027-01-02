// 既有分隊擴建：小型升中型、中型升大型，一次升一級。付兩種規模的造價差額加施工費，有工期；施工期間照常出勤，車位與四樓完工才啟用
// 施工中的紀錄在 S.stnX[si].e：{ z 完工後的規模, d0 開工日, due 完工日 }；開局分隊擴建完工後記 x: 1，每日維護才加計規模差額。不使用亂數
'use strict';

/** 施工費：造價差額的幾成（邊出勤邊施工，比一次蓋到位貴） */
const STN_EXP_FEE = 0.2;
/** 工期（天），依完工後的規模 @type {Record<string, number>} */
const STN_EXP_DAYS = { M: 2, L: 3 };

/** 下一級規模，已經是大型回傳 '' @param {number} si @returns {'M'|'L'|''} */
function stnExpNext(si) {
  const z = stnSize(si);
  return z === 'S' ? 'M' : z === 'M' ? 'L' : '';
}
/** 施工中的擴建紀錄，沒有回傳 null @param {number} si */
const stnExpWip = (si) => (stnRec(si) || {}).e || null;
/** 正在擴建的分隊索引 @returns {number[]} */
const stnExpWips = () =>
  Object.keys(S.stnX || {})
    .map(Number)
    .filter((si) => stnExpWip(si));
/** 擴建的造價明細、工期與差異；不能再擴建回傳 null @param {number} si */
function stnExpPlan(si) {
  const z = stnExpNext(si);
  if (!z) return null;
  const A = STN_SIZES[stnSize(si)],
    B = STN_SIZES[z],
    diff = B.cost - A.cost,
    fee = Math.round(diff * STN_EXP_FEE);
  return { z, diff, fee, total: diff + fee, days: STN_EXP_DAYS[z], cap0: A.cap, cap: B.cap, up: B.up - A.up };
}
/** 現在不能擴建的原因（不含經費），可以擴建回傳 '' @param {number} si */
function stnExpWhy(si) {
  if (!(si >= 0 && si < S.nst)) return '這個分隊還沒成立';
  if (!stnExpNext(si)) return '已經是最大規模';
  if (stnExpWip(si)) return '擴建正在施工';
  const rb = rbState(si);
  return rb === 'old' || rb === 'on' ? '要先完成重建' : '';
}

/** 發包擴建：扣款並開始計算工期；回傳錯誤訊息或空字串 @param {number} si */
function stnExpStart(si) {
  const why = stnExpWhy(si),
    P = stnExpPlan(si);
  if (why || !P) return why;
  if (S.money < P.total) return '經費不足（需 ' + fmtMoney(P.total) + '）';
  S.money -= P.total;
  acctLog('station', -P.total);
  S.stnX = S.stnX || {};
  S.stnX[si] = { fac: '', ...stnRec(si), z: stnSize(si), e: { z: P.z, d0: S.day, due: S.day + P.days } };
  return '';
}

/** 換日：到期的擴建完工，車位與四樓啟用 */
function stnExpDaily() {
  for (const si of stnExpWips()) {
    const r = stnRec(si);
    if (!r || !r.e || S.day < r.e.due) continue;
    r.z = r.e.z;
    if (si < NST0) r.x = 1;
    delete r.e;
    councilNote(
      stnName(si) + '擴建完工',
      '現在是' +
        STN_SIZES[r.z].n +
        '分隊，車庫 ' +
        STN_SIZES[r.z].cap +
        ' 個車位' +
        (stnFacOpen(si) ? '，多了四樓，可以到分隊頁面選設施' : ''),
      'good',
    );
  }
}
