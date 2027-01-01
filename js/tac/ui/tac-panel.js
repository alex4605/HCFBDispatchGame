// 戰術指揮：面板更新（頂列、側欄、小組看板）；側欄內容在 tac-side-tabs.js
'use strict';
/** 側欄：上方概況列固定，下方只產生目前打開的分頁 @param {Incident} inc */
function tacSideHTML(inc) {
  if (inc.hist && inc.hist.view === 'ov') return tacHistSideHTML(inc);
  if (inc.hist && inc.hist.view === 'stn') return tacHistStnSideHTML(inc);
  const B = inc.tac;
  if (!B) return '';
  const L = tacCapAll(inc, B),
    nf = tacNoFire(B),
    noAcc = !tacAcc(B) && (tacNeedSCBA(B) || B.cells.some((x) => x.rub)),
    hsAll = tacHints(inc, B),
    hs = hsAll && noAcc ? hsAll.filter((x) => !x.startsWith('尚未設置人員管制板')) : hsAll; // 上方已提醒過
  const flow = B.sq.filter((q) => q.line && q.pf > 0).length,
    slots = tacRoleSlots(inc, B),
    ru = Object.values(B.role).filter(Boolean).length,
    // 有「水源」按鈕的案件，水源與每條水線都在水源部署圖裡，右欄不再放一份
    showWt = (!nf || flow > 0) && !tacWaterOn(inc, B);
  const TABS = [
    ['ov', '概況', hs && hs.length ? hs.length : ''],
    ...(showWt ? [['wt', '水線', flow + '/' + L]] : []),
    ['ics', '編組', Object.keys(B.st).filter((k) => B.st[k]).length + (slots ? ' · ' + ru + '/' + slots : '')],
    ['rd', '無線電', ''],
  ];
  const cur = TABS.some((t) => t[0] === (TAC.tab || 'ov')) ? TAC.tab || 'ov' : 'ov';
  const body =
    cur === 'wt'
      ? tacTabWater(inc, B, L)
      : cur === 'ics'
        ? tacTabIcs(inc, B)
        : cur === 'rd'
          ? tacTabRadio(inc, B, nf)
          : tacTabOverview(inc, B, nf, hs);
  return (
    '<div class="msheet-hd mob-only"><b>📊 現場態勢・編組・無線電</b><button data-tmpane="side">✕ 關閉</button></div>' +
    tacQuickHTML(inc, B) +
    tacSideHead(inc, B, nf, noAcc) +
    '<div class="ttabs">' +
    TABS.map(
      (t) =>
        '<button data-ttab="' +
        t[0] +
        '"' +
        (cur === t[0] ? ' class="on"' : '') +
        '>' +
        t[1] +
        (t[2] !== '' ? '<i>' + t[2] + '</i>' : '') +
        '</button>',
    ).join('') +
    '</div><div class="ttabc">' +
    tacShipWords(B, body) +
    '</div>'
  );
}

/** 玩家最後一次點擊或按鍵的時間 */
const TAC_INPUT = { t: -1e9 };
for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown'])
  document.addEventListener(ev, () => (TAC_INPUT.t = performance.now()), true);
/** 平面圖上的浮動提示：每次按按鈕的結果都顯示在這裡，約 6 秒後淡出；同一句話再按一次會重新出現 */
function tacMsgShow() {
  const el = $('tacMsg'),
    k = msg ? (TAC.clkN || 0) + '|' + msg : '';
  if (!el || el.dataset.k === k) return;
  el.dataset.k = k;
  // 快速戰術沒有局務：不是玩家操作帶出來的訊息（秘書室、議會等）不顯示
  if (msg && S.side === 'quick' && performance.now() - TAC_INPUT.t > 800) {
    el.classList.remove('on');
    return;
  }
  el.textContent = msg || '';
  el.classList.remove('on');
  if (!msg) return;
  void el.offsetWidth; // 重新播放淡出
  el.classList.add('on');
}
function tacUI() {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return;
  const tacEl = $('tac');
  const mp = TAC.mPane || '';
  if (tacEl && tacEl.dataset.mpane !== mp) tacEl.dataset.mpane = mp;
  const a = tacTopHTML(inc),
    w = tacWarnHTML(inc),
    // 手機的態勢、看板、指令是抽屜：收起來時看不到，打開那一次再更新。
    // 態勢的內容還是要算：除污站位置、火場策略是在這裡第一次決定的，不算會改變模擬結果
    ph = isPhone(),
    b = tacSideHTML(inc),
    c = tacBotHTML(inc, ph ? mp : null),
    f = mp === 'fleet' ? tacFleetHTML(inc) : '',
    elF = $('tacFleet');
  if (a !== tTopH) {
    tTopH = a;
    morph($('tacTop'), a);
  }
  const elW = $('tacWarn');
  if (w !== tWarnH || (elW && elW.hidden !== !w)) {
    tWarnH = w;
    if (elW) {
      elW.hidden = !w;
      if (w) morph(elW, w);
      else elW.innerHTML = '';
    }
  }
  if (b !== tSideH && (!ph || mp === 'side')) {
    tSideH = b;
    morph($('tacSide'), b);
  }
  if (elF && elF.dataset.h !== f) {
    elF.dataset.h = f;
    elF.hidden = !f;
    if (f) morph(elF, f);
  }
  tacMsgShow();
  if (c !== tBotH) {
    tBotH = c;
    morph($('tacBot'), c);
  }
}
