// 水源部署圖：圖上的改動按下執行之前，先算出水量會變多少、要不要斷水
'use strict';
/** @param {any} o 只含資料的物件 */
const wmpCopy = (o) => JSON.parse(JSON.stringify(o));
/**
 * 在複本上執行一次圖上的改動，看結果後全部還原
 * @param {Incident} inc
 * @returns {{ now: number, q: number, cut: number, T: number, mv: number, src: WaterSource } | null} now、q：現在與執行後送來的水；cut：斷水幾秒（模擬秒）；T：全部鋪好要幾秒。接不通回傳 null
 */
function wmpPreview(inc) {
  if (!wmpWalk(inc).c) return null;
  const { wsp, wmp, tac, hooked, hook } = inc,
    foot = onScene(inc).map((u) => /** @type {[Unit, any]} */ ([u, u.foot]));
  Object.assign(inc, { wsp: wmpCopy(wsp), wmp: wmpCopy(wmp), tac: null });
  const W = inc.wmp;
  if (!W) return null;
  try {
    // 爆管、清濾水器、讓車通過都只是暫時的，前後都用恢復之後的水量來比
    const calm = () => {
      Object.assign(wspOf(inc), { burst: 0, clog: 0, open: 0 });
      for (const c of wspOf(inc).chains) c.open = 0;
      return inflowOf(inc);
    };
    const now = calm();
    wmpApply(inc, W);
    const ch = wspOf(inc).chains,
      T = Math.max(...ch.map((c) => c.hk || 0)),
      cut = now > 0 && !inc.hooked ? W.T : 0;
    inc.hooked = 1;
    for (const c of ch) c.on = 1;
    return { now, q: calm(), cut, T, mv: Math.max(0, ...Object.values(W.mvT || {})), src: wspSrc(inc) };
  } finally {
    Object.assign(inc, { wsp, wmp, tac, hooked, hook });
    for (const [u, f] of foot) u.foot = f;
  }
}
/** 水帶接到幾條以上，執行前先提醒會爆管（400 m） */
const WMP_LONG = 20;
/** 執行前的說明 @param {Incident} inc @returns {{ t: string, bad: boolean }} bad：水會變少，或斷了水卻沒有變多 */
function wmpPreviewSay(inc) {
  const p = wmpPreview(inc);
  if (!p) return { t: '', bad: false };
  const a = wspLpm(p.now),
    b = wspLpm(p.q),
    d = b - a,
    risk = wspHoses(p.src.m) >= WMP_LONG ? wspBurstP(p.src) : 0;
  return {
    t:
      '執行後約 ' +
      b +
      ' L/min' +
      (!a ? '' : !d ? '（跟現在一樣）' : '（比現在' + (d > 0 ? '多 ' : '少 ') + Math.abs(d) + '）') +
      (p.cut ? '，換接時斷水約 ' + tacRS(p.cut) : a ? '，不用斷水' : '，約 ' + tacRS(p.T) + '後到') +
      (p.mv ? '（含移車 ' + tacRS(p.mv) + '）' : '') +
      '。' +
      (risk
        ? '主線長 ' +
          p.src.m +
          ' m，平均約每 ' +
          tacRS(1 / risk + WS_BURST_REST) +
          '爆管一次，換水帶要斷水 ' +
          tacRS(WS_BURST_FIX) +
          '。'
        : ''),
    bad: d < 0 || (!!p.cut && d <= 0),
  };
}
