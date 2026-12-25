// 水源部署圖：圖上的改動按下執行之前，先算出水量會變多少、要不要斷水
'use strict';
/** @param {Record<string, any>} o 只含資料的物件 */
const wmpCopy = (o) => JSON.parse(JSON.stringify(o));
/**
 * 在複本上執行一次圖上的改動，看結果後全部還原
 * @param {Incident} inc
 * @returns {{ now: number, q: number, cut: number, T: number } | null} now、q：現在與執行後送來的水；cut：斷水幾秒（模擬秒）；T：全部鋪好要幾秒。接不通回傳 null
 */
function wmpPreview(inc) {
  if (!wmpWalk(inc).c) return null;
  const { wsp, wmp, tac, hooked, hook } = inc,
    foot = onScene(inc).map((u) => /** @type {[Unit, any]} */ ([u, u.foot])),
    now = hooked ? wspSupply(inc) : 0;
  Object.assign(inc, { wsp: wmpCopy(wsp), wmp: wmpCopy(wmp), tac: null });
  try {
    wmpApply(inc, inc.wmp);
    const ch = wspOf(inc).chains,
      T = Math.max(...ch.map((c) => c.hk || 0)),
      cut = now > 0 && !inc.hooked ? inc.wmp.T : 0;
    inc.hooked = 1;
    for (const c of ch) c.on = 1;
    return { now, q: wspSupply(inc), cut, T };
  } finally {
    Object.assign(inc, { wsp, wmp, tac, hooked, hook });
    for (const [u, f] of foot) u.foot = f;
  }
}
/** 執行前的說明 @param {Incident} inc @returns {{ t: string, bad: boolean }} bad：水會變少，或斷了水卻沒有變多 */
function wmpPreviewSay(inc) {
  const p = wmpPreview(inc);
  if (!p) return { t: '', bad: false };
  const a = wspLpm(p.now),
    b = wspLpm(p.q),
    d = b - a;
  return {
    t:
      '執行後約 ' +
      b +
      ' L/min' +
      (!a ? '' : !d ? '（跟現在一樣）' : '（比現在' + (d > 0 ? '多 ' : '少 ') + Math.abs(d) + '）') +
      (p.cut ? '，換接時斷水約 ' + tacRS(p.cut) : a ? '，不用斷水' : '，約 ' + tacRS(p.T) + '後到') +
      '。',
    bad: d < 0 || (!!p.cut && d <= 0),
  };
}
