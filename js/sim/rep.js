// 評鑑：累積制，加分有邊際效應（評鑑越高，同樣的表現加得越少）；扣分不打折，歸零即失去指揮權（判斷在 repCheck）
// 全程式只能從這裡增減評鑑：每筆都要說原因（局長日報彙整成「評鑑為什麼變」）；跟案件有關的要帶 inc，訓練案一律不計
'use strict';

/** 實際增減並記下原因，回傳實際變動量 @param {number} d @param {string} why @param {any} [inc] */
function repAdd(d, why, inc) {
  if (!d || (inc && inc.train)) return 0;
  const r0 = S.rep;
  S.rep = Math.max(0, r0 + d);
  const got = S.rep - r0;
  const W = S.repWhy || (S.repWhy = {});
  W[why] = (W[why] || 0) + got;
  return got;
}

/** 扣評鑑 @param {number} n @param {string} why @param {any} [inc] */
function repLose(n, why, inc) {
  return repAdd(-n, why, inc);
}

/** 加評鑑（邊際遞減），回傳實際加的量 @param {number} base @param {string} why @param {any} [inc] */
function repGain(base, why, inc) {
  if (base <= 0) return 0;
  const g = repAdd((base * 150) / (150 + Math.max(0, S.rep)), why, inc);
  if (g) S.repLast = { g, t: S.t };
  return g;
}

/** 原因清單：依影響大小排序，太小的併成「其他」 @param {Record<string, number>} [src] @param {number} [max] */
function repWhyList(src, max = 5) {
  const L = Object.entries(src || S.repWhy || {})
    .map(([w, d]) => ({ w, d }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const top = L.slice(0, max).filter((x) => Math.abs(x.d) >= 0.05);
  const rest = L.filter((x) => !top.includes(x)).reduce((a, x) => a + x.d, 0);
  if (Math.abs(rest) >= 0.05) top.push({ w: '其他', d: rest });
  return top.map((x) => ({ w: x.w, d: Math.round(x.d * 10) / 10 }));
}
