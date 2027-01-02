// 存檔內容檢查：匯入檔可能來自別人或已經損壞，套用、顯示之前先整理成可以放心使用的內容（由 save.js 的 saveCheck 呼叫）
'use strict';
/** 匯入檔大小上限（字元）：瀏覽器本機儲存約 5 MB，正常存檔遠小於這個數字 */
const SAVE_MAX = 10e6;
/** 資料最多幾層：正常存檔約 8 層 */
const SAVE_DEEP = 40;
/** 畫面用 HTML 組成，這些符號換成全形；遊戲自己寫進存檔的文字用不到 @type {Record<string, string>} */
const SAVE_WIDE = { '<': '＜', '>': '＞', '"': '＂', "'": '＇', '`': '｀', '&': '＆' };
const saveText = (/** @type {string} */ t) => t.replace(/[<>"'`&]/g, (c) => SAVE_WIDE[c]);
/** 會動到物件本身的欄位名，存檔不會有 */
const SAVE_BAN = new Set(['__proto__', 'constructor', 'prototype']);

/** 整理存檔裡的所有文字與欄位名（直接改 v）；層數太深回傳 false @param {any} v @param {number} [deep] @returns {boolean} */
function saveClean(v, deep = 0) {
  if (!v || typeof v !== 'object') return true;
  if (deep > SAVE_DEEP) return false;
  for (const k of Object.keys(v)) {
    const nk = saveText(k);
    if (SAVE_BAN.has(k) || nk !== k) {
      const o = v[k];
      delete v[k];
      if (SAVE_BAN.has(k)) continue;
      v[nk] = o;
    }
    if (typeof v[nk] === 'string') v[nk] = saveText(v[nk]);
    else if (!saveClean(v[nk], deep + 1)) return false;
  }
  return true;
}

/** 新版格式的必要欄位都在、型別正確 @param {any} snap */
function saveShapeOk(snap) {
  const s = snap.s,
    num = Number.isFinite;
  return (
    num(snap.seed) &&
    (snap.uid === undefined || Number.isSafeInteger(snap.uid)) &&
    !!s &&
    Number.isSafeInteger(s.day) &&
    s.day >= 1 &&
    num(s.money) &&
    num(s.rep) &&
    Number.isInteger(s.nst) &&
    s.nst >= 1 &&
    s.nst <= SNAME.length &&
    Array.isArray(snap.units) &&
    snap.units.length > 0 &&
    snap.units.every(
      (/** @type {any} */ u) =>
        !!u &&
        typeof u === 'object' &&
        Number.isSafeInteger(u.id) &&
        Number.isInteger(u.si) &&
        typeof u.code === 'string',
    )
  );
}
