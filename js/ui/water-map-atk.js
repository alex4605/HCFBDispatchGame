// 水源部署圖：供水線有沒有接到攻擊車。攻擊車是停在火場、不在供水線上的幫浦車，由它出水線進去滅火
'use strict';
/** 圖上在供水線上的車 @param {WaterMap} W */
const wmOnLine = (W) =>
  new Set(W.lines.flatMap((l) => [l.from, l.to]).map((e) => (e && e.t === 'car' ? /** @type {number} */ (e.id) : 0)));
/** 圖上的攻擊車：水帶接到的那台在最前面，其他離火場近的在前 @param {Incident} inc @returns {Unit[]} */
function wmAtk(inc) {
  const W = wmpOf(inc),
    on = wmOnLine(W),
    l = W.lines.find((v) => v.to && v.to.t === 'fire'),
    d = (/** @type {Unit} */ u) => Math.hypot(u.x - inc.x, u.y - inc.y),
    us = wmpUnits(inc)
      .filter((u) => u.code !== '61' && !on.has(u.id) && !W.cars[u.id])
      .sort((a, b) => d(a) - d(b) || a.id - b.id),
    m = l && wmAtkNear(inc, l, us);
  return m ? [m, ...us.filter((u) => u !== m)] : us;
}
/** 這條水帶接到哪台攻擊車：指定過就是那台，沒有就是離水帶頭最近的 @param {Incident} inc @param {WaterMapLine} l @param {Unit[]} us */
function wmAtkNear(inc, l, us) {
  const e = l.cells[l.cells.length - 1],
    id = l.to ? l.to.id : undefined,
    d = (/** @type {Unit} */ u) => Math.hypot(wmpAt(inc, u)[0] - e[0], wmpAt(inc, u)[1] - e[1]);
  return us.find((u) => u.id === id) || us.slice().sort((a, b) => d(a) - d(b))[0] || null;
}
/** 接到火場的水帶實際接在哪台攻擊車上 @param {Incident} inc @param {WaterMapLine} l @returns {Unit | null} */
const wmAtkOf = (inc, l) => wmAtkNear(inc, l, wmAtk(inc));
/**
 * 供水線接到攻擊車了沒：0 還沒接上、1 圖上接好但還沒執行、2 接上了正在鋪、3 已經在送水、4 接上了但沒有水
 * 5 這裡不靠水帶（水庫車循環、幫浦車輪流載水），還在等水；t 是代替狀態的說明
 * @param {Incident} inc @returns {{ lv: number, u: Unit | null, why: string, t?: string }}
 */
function wmAtkState(inc) {
  const W = wmpOf(inc),
    w = wspOf(inc),
    s = wspSrc(inc),
    { all, gap } = wmpWalk(inc),
    u = wmAtk(inc)[0] || null;
  if (!W.lines.length && !W.on && (s.kind === 'fill' || s.kind === 'shuttle')) {
    const ok = s.kind === 'fill' && inflowOf(inc) > 0;
    return {
      lv: ok ? 3 : 5,
      u,
      t: ok ? '水庫車送水中' : s.kind === 'fill' ? '等水庫車送水' : '靠幫浦車輪流載水',
      why: (incNoHyd(inc) ? '國道上沒有消防栓' : '附近沒有夠近的消防栓') + '，不用拉水帶',
    };
  }
  if (!all.length) return { lv: 0, u, why: gap };
  if (wmpEdited(W)) return { lv: 1, u, why: '' };
  if (w.chains.some((_, i) => wmpWet(inc, i))) return { lv: 3, u, why: '' };
  const why = wspNoUse(s)
    ? '消防栓' + wspFltNm(s)
    : (w.burst || 0) > 0
      ? '供水線爆管，更換中'
      : (w.clog || 0) > 0
        ? '濾水器堵塞，清除中'
        : inc.hooked && (w.open || 0) > 0
          ? '拆開水帶讓車通過，馬上恢復'
          : '';
  if (why && inflowOf(inc) > 0) return { lv: 4, u, why, t: '主線斷水，水庫車補水中' };
  return { lv: why ? 4 : 2, u, why };
}
const WM_ATK_TXT = ['還沒接上', '接好了，按執行才會鋪', '已接上，鋪設中', '已接上，送水中', '沒有水', '等水'],
  WM_ATK_COL = ['#c8332c', '#a8842a', '#2f7d4a', '#2f7d4a', '#c8332c', '#a8842a'],
  wmAtkMark = (/** @type {number} */ lv) => (lv === 0 || lv === 4 ? '⚠ ' : lv === 5 ? '⏱ ' : '✓ ');
/** 右側最上面：水有沒有接到攻擊車 @param {Incident} inc */
function wmAtkHTML(inc) {
  const { lv, u, why, t } = wmAtkState(inc),
    more = wmAtk(inc)
      .slice(1)
      .map((v) => v.cs)
      .join('、'),
    sub = why || (more ? '火場其他車也分得到這些水：' + more : '');
  return (
    '<div class="wmatk" style="border-color:' +
    WM_ATK_COL[lv] +
    '"><b>' +
    wmAtkMark(lv) +
    (u ? '攻擊車 ' + u.cs : '火場') +
    '：' +
    (t || WM_ATK_TXT[lv]) +
    '</b>' +
    (sub ? '<span class="sub">' + sub + '</span>' : '') +
    '</div>'
  );
}
/** 水線從哪台車出來：佔水車與中繼車離火場遠，它們帶來的水線接在攻擊車上 @param {Incident} inc @param {number} id @returns {Unit | undefined} */
function wmLineCar(inc, id) {
  return (wmOnLine(wmpOf(inc)).has(id) && wmAtk(inc)[0]) || findUnit(id);
}
/** 真的拉了水線的車與有沒有出水；戰略層沒有小組資料，從第一台攻擊車開始每台兩線 @param {Incident} inc @returns {Map<Unit, boolean>} */
function wmAtkOut(inc) {
  /** @type {Map<Unit, boolean>} */
  const m = new Map();
  if (!inc.tac) {
    for (const u of wmAtk(inc).slice(0, Math.ceil(effLines(inc) / 2))) m.set(u, true);
    return m;
  }
  for (const q of inc.tac.sq) {
    const u = q.line && q.src !== 'sp' ? wmLineCar(inc, +(q.lu || q.u)) : null;
    if (u) m.set(u, m.get(u) || (q.pf > 0 && !(q.burst > 0)));
  }
  return m;
}
/** 攻擊車出到火場的水線；沒有拉水線的車不畫 @param {CanvasRenderingContext2D} g @param {Incident} inc */
function wmAtkLines(g, inc) {
  g.save();
  g.lineCap = 'round';
  for (const [u, wet] of wmAtkOut(inc)) {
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
/** 攻擊車的牌子：第一台寫接上了沒，其他有拉水線的寫攻擊、沒有的寫待命 @param {Incident} inc @param {Unit} u @returns {[string, string] | null} */
function wmAtkTag(inc, u) {
  const i = wmAtk(inc).indexOf(u);
  if (i < 0) return null;
  // 縮得很小時只標第一台，其他寫在右側，字才不會擠成一團
  if (i) {
    if (WMV.c < 45) return null;
    return wmAtkOut(inc).has(u) ? ['攻擊 ' + u.cs, 'rgba(120,40,34,.9)'] : ['待命 ' + u.cs, 'rgba(60,66,72,.9)'];
  }
  const { lv, t } = wmAtkState(inc);
  return [wmAtkMark(lv) + '攻擊 ' + u.cs + '・' + (t || WM_ATK_TXT[lv]), WM_ATK_COL[lv]];
}
