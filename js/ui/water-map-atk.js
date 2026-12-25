// 水源部署圖：供水線有沒有接到攻擊車。攻擊車是停在火場、不在供水線上的幫浦車，由它出水線進去滅火
'use strict';
/** 圖上的攻擊車，離火場近的在前；沒有空出來的車就由供水線最後一台直接出水線 @param {Incident} inc @returns {Unit[]} */
function wmAtk(inc) {
  const W = wmpOf(inc),
    on = new Set(W.lines.flatMap((l) => [l.from, l.to]).map((e) => (e && e.t === 'car' ? e.id : 0))),
    d = (/** @type {Unit} */ u) => Math.hypot(u.x - inc.x, u.y - inc.y);
  return wmpUnits(inc)
    .filter((u) => u.code !== '61' && !on.has(u.id) && !W.cars[u.id])
    .sort((a, b) => d(a) - d(b) || a.id - b.id);
}
/** 接到火場的水帶實際接在哪台攻擊車上 @param {Incident} inc @param {WaterMapLine} l @returns {Unit | null} */
function wmAtkOf(inc, l) {
  const us = wmAtk(inc);
  return us.find((u) => u.id === (l.to && l.to.id)) || us[0] || null;
}
/**
 * 供水線接到攻擊車了沒：0 還沒接上、1 圖上接好但還沒執行、2 接上了正在鋪、3 已經在送水
 * @param {Incident} inc @returns {{ lv: number, u: Unit | null, why: string }}
 */
function wmAtkState(inc) {
  const W = wmpOf(inc),
    { all, gap } = wmpWalk(inc),
    u = wmAtk(inc)[0] || null;
  if (!all.length) return { lv: 0, u, why: gap };
  if (wmpEdited(W)) return { lv: 1, u, why: '' };
  return { lv: wspOf(inc).chains.some((_, i) => wmpWet(inc, i)) ? 3 : 2, u, why: '' };
}
const WM_ATK_TXT = ['還沒接上', '接好了，按執行才會鋪', '已接上，鋪設中', '已接上，送水中'],
  WM_ATK_COL = ['#c8332c', '#a8842a', '#2f7d4a', '#2f7d4a'];
/** 右側最上面：水有沒有接到攻擊車 @param {Incident} inc */
function wmAtkHTML(inc) {
  const { lv, u, why } = wmAtkState(inc),
    more = wmAtk(inc)
      .slice(1)
      .map((v) => v.cs)
      .join('、');
  return (
    '<div class="wmatk" style="border-color:' +
    WM_ATK_COL[lv] +
    '"><b>' +
    (lv ? '✓ ' : '⚠ ') +
    (u ? '攻擊車 ' + u.cs : '火場') +
    '：' +
    WM_ATK_TXT[lv] +
    '</b>' +
    (lv
      ? more
        ? '<span class="sub">其他攻擊車一起分這些水：' + more + '</span>'
        : ''
      : '<span class="sub">' + why + '</span>') +
    '</div>'
  );
}
/** 攻擊車出到火場的水線，還有第一台分給其他攻擊車的水帶 @param {CanvasRenderingContext2D} g @param {Incident} inc */
function wmAtkLines(g, inc) {
  const us = wmAtk(inc),
    wet = wmAtkState(inc).lv === 3 && effLines(inc) > 0;
  g.save();
  g.lineCap = 'round';
  for (const u of us) {
    const p = wmAt(inc, u),
      x = wmX(p[0]),
      y = wmY(p[1]),
      ex = wmX(inc.x),
      ey = wmY(inc.y);
    for (const [w, col, dash] of /** @type {[number, string, number[]][]} */ ([
      [4.5, 'rgba(0,0,0,.6)', []],
      [2.5, wet ? '#58b6ff' : '#e8dfc4', wet ? [] : [5, 5]],
    ])) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo((x + ex) / 2 + (ey - y) * 0.15, (y + ey) / 2 - (ex - x) * 0.15, ex, ey);
      g.stroke();
    }
  }
  g.restore();
}
/** 攻擊車的牌子：第一台寫接上了沒，其他只寫是攻擊車 @param {Incident} inc @param {Unit} u @returns {[string, string] | null} */
function wmAtkTag(inc, u) {
  const i = wmAtk(inc).indexOf(u);
  if (i < 0) return null;
  // 縮得很小時只標第一台，其他寫在右側，字才不會擠成一團
  if (i) return WMV.c < 45 ? null : ['攻擊 ' + u.cs, 'rgba(120,40,34,.9)'];
  const { lv } = wmAtkState(inc);
  return [(lv ? '✓ ' : '⚠ ') + '攻擊 ' + u.cs + '・' + WM_ATK_TXT[lv], WM_ATK_COL[lv]];
}
