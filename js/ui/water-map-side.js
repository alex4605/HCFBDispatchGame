// 水源部署圖的右側：供水狀態、改接與加開水源、大轉小、自來水公司、車上水箱與每條水線，全部在這裡操作
'use strict';
/** 右側多久重算一次（毫秒） */
const WM_SIDE_MS = 250;

/** 右側內容：進了戰術指揮的案件連同每條水線，其他案件用戰略層的水線數 @param {Incident} inc */
function wmSideHTML(inc) {
  const B = inc.tac;
  if (B) return '<div class="twater">' + tacWaterHTML(inc, B, tacCapAll(inc, B), true) + '</div>';
  const eff = Math.max(0, effLines(inc) - (inc.burst > 0 ? 1 : 0)),
    cap = wspLineCap(inc),
    tp = tankPool(inc),
    row = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
  return (
    '<div class="twater">' +
    tenderHTML(inc, true) +
    wspCardHTML(inc, eff * LPS * wspWyeW(inc), cap, 'map') +
    (tp[1] ? row('車上水箱', Math.round((tp[0] / tp[1]) * 100) + '%') : '') +
    row('水線', '出水 ' + eff + ' / 可用 ' + cap + ' 線') +
    '</div>'
  );
}
/** 每幀：右側內容。手指按著時不重寫，點擊才不會落空 @param {Incident} inc */
function wmSidePanel(inc) {
  const now = performance.now();
  if (WMU.press || now < WMU.sideT) return;
  WMU.sideT = now + WM_SIDE_MS;
  const h = wmSideHTML(inc);
  if (h !== WMU.side) $('wmSide').innerHTML = WMU.side = h;
}
/** 右側的點擊；處理了就回傳 true @param {Event} e @param {Incident} inc */
function wmSideClick(e, inc) {
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmop]'));
  if (b) WMU.note = wmOp(inc, b.dataset.wmop);
  else if (evEl(e).closest('#wmSide .wdt>summary')) {
    // 開合記在 WMU，重寫內容後才不會自己收起來
    e.preventDefault();
    WMU.tech = !WMU.tech;
  } else return false;
  WMU.sideT = 0;
  return true;
}
/** 供水操作；圖上有指揮官的配置時，加開的水源也畫到圖上 @param {Incident} inc @param {string} v @returns {string} 提示 */
function wmOp(inc, v) {
  const W = wmpOf(inc);
  if (v === 'd' && ((W.on && W.by === 'player') || wmpEdited(W))) return wmpAddSrc(inc);
  return wspClick(inc, v) || '供水鏈已調整。';
}
$('wmap').addEventListener('pointerdown', (e) => {
  if (evEl(e).closest('#wmSide')) WMU.press = true;
});
for (const k of ['pointerup', 'pointercancel'])
  window.addEventListener(k, () => setTimeout(() => (WMU.press = false), 0));
