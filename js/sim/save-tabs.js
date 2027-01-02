// 同時開兩個分頁：自動存檔不互相蓋掉；收到別的分頁的消息在 js/ui/tab-sync.js
'use strict';
const TAB_KEY = 'hcfb.tab';
const TAB_ID = Date.now().toString(36) + '-' + performance.now(); // 分頁代號：載入的時刻，兩個分頁不會相同
/** 每格存檔最後由這個分頁讀取、選定或寫入時的樣子 @type {Record<number, string>} */
const saveSeen = {};

/** 這一格現在的樣子：空白是 ''；存檔開頭就有時間戳，不必整份解析 @param {number} slot */
function saveMark(slot) {
  let raw = null;
  try {
    raw = localStorage.getItem(saveKey(slot));
  } catch {}
  if (!raw) return '';
  const m = /"ts":(\d+)/.exec(raw.slice(0, 80));
  return m ? m[1] : 'x' + raw.length;
}
/** @param {number} slot */
function saveSee(slot) {
  saveSeen[slot] = saveMark(slot);
}
/** 這一格在這個分頁選定之後，被別的分頁存過 @param {number} slot */
function saveTaken(slot) {
  const m = saveMark(slot);
  return !!m && slot in saveSeen && saveSeen[slot] !== m;
}
/**
 * 自動存檔前確認格子還是自己的；被別的分頁存過就改存到空格
 * @returns {boolean} 可以存；四格都滿就不存，並提醒一次
 */
function saveOwnSlot() {
  if (!saveTaken(saveSlot)) return true;
  const was = saveSlot;
  for (let i = 1; i <= SAVE_SLOTS; i++)
    if (!saveMark(i)) {
      saveSetSlot(i);
      uiToast(
        '自動存檔改到第 ' + i + ' 格',
        '第 ' + was + ' 格已經由另一個分頁存了進度，這個分頁改存第 ' + i + ' 格，兩邊都不會被蓋掉。',
        'warn',
        12000,
      );
      return true;
    }
  if (!saveFail)
    uiToast(
      '自動存檔已暫停',
      '第 ' +
        was +
        ' 格由另一個分頁使用，其他格也都滿了。請從右上角「⚙ 選單」→「存檔」匯出目前進度，或選一格設為自動存檔。',
      'warn',
      15000,
    );
  saveFail = true;
  return false;
}

/** 告訴別的分頁：這裡正在玩第幾格 @param {boolean} [re] 回覆對方 */
function tabSay(re) {
  if (S.side) return;
  try {
    localStorage.setItem(TAB_KEY, JSON.stringify({ id: TAB_ID, slot: saveSlot, re: !!re, n: Date.now() }));
  } catch {}
}
