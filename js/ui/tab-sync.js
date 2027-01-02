// 同時開兩個分頁：兩邊都提醒；別的分頁改了共用紀錄（存檔、成就、訓練、快速戰術成績）就跟著更新
// 靠瀏覽器的 storage 事件：只有「別的分頁」寫入時才會收到，單一分頁不受影響
'use strict';
/** 別的分頁說它在玩哪一格 @param {any} m */
function tabHear(m) {
  // 還在標題畫面、沒有選過格子的分頁不算在玩
  if (!m || m.id === TAB_ID || m.slot !== saveSlot || !(saveSlot in saveSeen) || S.side || S.over) return;
  uiToast(
    '另一個分頁也在玩第 ' + saveSlot + ' 格',
    '兩邊的自動存檔會分開，不會互相蓋掉。建議只留一個分頁。',
    'warn',
    12000,
  );
  if (!m.re) tabSay(true);
}
window.addEventListener('storage', (/** @type {StorageEvent} */ e) => {
  const k = e.key || '';
  if (!e.newValue && !k.startsWith(SAVE_KEY)) return;
  /** @type {any} */
  let v = null;
  // 存檔很大，只要知道變了；其餘是小筆紀錄
  if (!k.startsWith(SAVE_KEY))
    try {
      v = JSON.parse(e.newValue || 'null');
    } catch {
      return;
    }
  if (k === TAB_KEY) tabHear(v);
  else if (k === ACH_KEY) achMerge(v);
  else if (k === QUICK_KEY) quickMerge(v);
  else if (k === TRAIN_KEY) trainMerge(v);
  else if (k.startsWith(SAVE_KEY) && TITLE.on && ['main', 'save', 'slot'].includes(TITLE.v)) titleRender();
});
