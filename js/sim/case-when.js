// 案件與報案內容的合理時段：什麼時候會有這類案件、報案人這句話此刻說不說得通
// 案類的常見時段寫在 KIND 的 hour 欄位；只在一天之內挪動時段：權重以全天平均為 1 換算，一天的案件總數與各案類比例都不變
'use strict';

/** 案類此刻的權重倍率，全天平均為 1 @param {string} k @param {number} h 時刻 */
function kindHourX(k, h) {
  const R = KIND[k] && KIND[k].hour;
  if (!R) return 1;
  const [low, a, b] = R,
    n = b - a;
  return (hourIn(h, a, b) ? 1 : low) / ((n + low * (24 - n)) / 24);
}

/** 此刻的時間與天氣，給 sayFits 用 @returns {{ h: number, rain: boolean, wind: boolean }} */
function sayNow() {
  const wx = sirenWx();
  return { h: gameMinOfDay() / 60, rain: !!wx, wind: !!(wx && wx.wind) };
}

/** 這段報案此刻說得通的所有說法（含 call-variants.js 的其他版本） @param {string} a @param {string} b @returns {string[][]} */
const callWays = (a, b) => {
  const now = sayNow();
  return [[a, b], ...(CALL_VARIANTS[a] || [])].filter((l) => sayFits(SAY_CALL, l, now));
};

/** 此刻說得通的報案內容；全部都說不通時照原樣 @template T @param {T[]} L @returns {T[]} */
const callPool = (L) => {
  const ok = L.filter(
    (/** @type {any} */ x) => (Array.isArray(x) ? callWays(x[0], x[1] || '') : callWays(String(x), '')).length,
  );
  return ok.length ? ok : L;
};

/** 此刻說得通的主訴 @template {{ a?: string, b?: string }} T @param {T[]} L @returns {T[]} */
const medFit = (L) => {
  const ok = L.filter((M) => callWays(M.a || '', M.b || '').length);
  return ok.length ? ok : L;
};

/** 換個說法：病情不變，只換這通電話怎麼講；用案件編號雜湊決定，不用模擬亂數 @param {string} a @param {string} b @param {number} id @returns {string[]} */
function callSay(a, b, id) {
  const L = callWays(a, b);
  return L.length ? L[talkHash('call' + id + a) % L.length] : [a, b];
}

/** 此刻說得通的閒聊 @param {string[][]} L @returns {string[][]} */
const talkPool = (L) => {
  const now = sayNow();
  return L.filter((l) => sayFits(SAY_TALK, l, now));
};
