// 水源部署圖上換位置的車：真的從現在的地方開過去，戰略地圖上看得到它在動，停好才接水。
// 移車時間在 wmpApply 執行時就決定（W.mvT），戰略地圖的車花一樣的時間走完同一段路。不抽亂數
'use strict';

/** 收拾準備、拆掉接著的水帶、大型車倒車就位、每越過一條水帶（模擬秒） */
const WMD = { prep: 2, hose: 3, big: 3, cross: 2 };
/** 現場移車有人引導，比出勤慢 */
const WMD_SLOW = 0.6;
/** 圖上小幅挪動（格）不算移車 */
const WMD_SLOP = 0.6;

/** 車現在在哪一格（正在移動的照走到哪裡算） @param {Incident} inc @param {Unit} u @returns {number[]} */
function wmpNow(inc, u) {
  const W = inc.wmp;
  if (u.wd) return [u.x, u.y];
  if (W && W.live && W.on && W.live.cars[u.id]) return W.live.cars[u.id];
  // 自動接好的線，車本來就停在圖上畫的位置
  if (W && W.mir && inc.hooked) {
    const c = JSON.parse(W.mir)[0][u.id];
    if (c) return c;
  }
  return [u.x + (u.ox || 0), u.y + (u.oy || 0)];
}
/**
 * 從現在的位置開到圖上那一格要多久、慢在哪裡
 * @param {Incident} inc @param {Unit} u @param {number[]} to @returns {{ T: number, why: string[] }}
 */
function wmpMoveT(inc, u, to) {
  const a = wmpNow(inc, u),
    d = Math.abs(a[0] - to[0]) + Math.abs(a[1] - to[1]),
    why = /** @type {string[]} */ ([]);
  if (d < WMD_SLOP) return { T: 0, why };
  let T = WMD.prep + d / (CODE[u.code].s * WMD_SLOW);
  const L = inc.wmp && inc.wmp.live && inc.wmp.on ? inc.wmp.live.lines : [],
    mine = (/** @type {WaterMapLine} */ l) =>
      (l.from.t === 'car' && l.from.id === u.id) || (!!l.to && l.to.t === 'car' && l.to.id === u.id);
  if (L.some(mine)) {
    T += WMD.hose;
    why.push('要先拆水帶');
  }
  if (u.code === '61' || u.code === '57' || u.code === '11') {
    T += WMD.big;
    why.push('大型車要人員引導');
  }
  // 直線路上壓到別的水帶，要鋪護橋或讓人抬開
  const n = L.filter((l) => {
    if (mine(l)) return false;
    const p = wmpPts(l);
    return p.some((q, i) => i > 0 && wmpCross(p[i - 1], q, a, to));
  }).length;
  if (n) {
    T += Math.min(3, n) * WMD.cross;
    why.push('要越過 ' + n + ' 條水帶');
  }
  if (d > 6) why.push('距離 ' + Math.round((d * WS_CELL_M) / 10) * 10 + ' m');
  return { T, why };
}
/** 這台車該停在哪裡：排在供水線上的照圖，其他的回到原本的車位 @param {Incident} inc @param {Unit} u @returns {number[] | null} */
function wmpGoal(inc, u) {
  const W = inc.wmp,
    c = W && W.on && W.by === 'player' && W.live ? W.live.cars[u.id] : null;
  if (c) return c;
  return u.wx0 ? [u.wx0[0] + u.wx0[2], u.wx0[1] + u.wx0[3]] : null;
}
/** 每步：把要換位置的車沿著路開過去 @param {Incident} inc @param {number} dt */
function wmpDrive(inc, dt) {
  const W = inc.wmp;
  if (!W) return;
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || !WMP_HOSE[u.code]) continue;
    const to = wmpGoal(inc, u);
    if (!to) continue;
    const g = u.wd ? u.wd.to : [u.x + (u.ox || 0), u.y + (u.oy || 0)];
    if (Math.abs(g[0] - to[0]) + Math.abs(g[1] - to[1]) > 0.05) wmpDepart(inc, u, to);
    if (u.wd) wmpRoll(u, dt);
  }
}
/** 出發：記下原本的車位、沿路的格子與要花的時間 @param {Incident} inc @param {Unit} u @param {number[]} to */
function wmpDepart(inc, u, to) {
  const W = /** @type {WaterMap} */ (inc.wmp),
    c = wmpCellOf(to),
    m = modeOf(u.code);
  if (!u.wx0) u.wx0 = [Math.round(u.x), Math.round(u.y), u.ox || 0, u.oy || 0, u.hd || 0];
  const home = W.live && W.live.cars[u.id] ? 0 : 1,
    way = (chase(field(c[0], c[1], m), u) || []).filter((p) => !p[2]).map((p) => [p[0], p[1]]),
    from = [u.x + (u.ox || 0), u.y + (u.oy || 0)],
    path = [from, ...way.slice(0, -1), to],
    L = path.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0),
    T0 = W.mvT ? W.mvT[u.id] : 0;
  u.x = from[0];
  u.y = from[1];
  u.ox = 0;
  u.oy = 0;
  // 回原位的車沒有事先算時間；自動接水時車早就在圖上那個位置，只是補走戰略地圖上的這一段
  u.wd = {
    to: [to[0], to[1]],
    path,
    L,
    t: 0,
    T: Math.max(1, T0 || L / CODE[u.code].s + WMD.prep),
    home,
    own: T0 ? 1 : 0,
  };
  if (W.mvT) delete W.mvT[u.id];
}
/** 走一步；到了就停好 @param {Unit} u @param {number} dt */
function wmpRoll(u, dt) {
  const D = /** @type {NonNullable<Unit['wd']>} */ (u.wd);
  D.t += dt;
  // 前兩成在收拾、引導
  let left = Math.max(0, (D.t / D.T - 0.2) / 0.8) * D.L;
  if (D.t >= D.T) {
    const c = wmpCellOf(D.to);
    u.x = c[0];
    u.y = c[1];
    u.ox = D.to[0] - c[0];
    u.oy = D.to[1] - c[1];
    if (D.home && u.wx0) {
      u.hd = u.wx0[4];
      u.wx0 = undefined;
    }
    u.wd = undefined;
    return;
  }
  for (let i = 1; i < D.path.length; i++) {
    const a = D.path[i - 1],
      b = D.path[i],
      s = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= s || i === D.path.length - 1) {
      const k = s ? Math.min(1, left / s) : 1;
      u.x = a[0] + (b[0] - a[0]) * k;
      u.y = a[1] + (b[1] - a[1]) * k;
      if (s > 0.05 && left > 0) u.hd = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return;
    }
    left -= s;
  }
}
/** 還沒停好的車（照圖移動中的） @param {Incident} inc */
const wmpMoving = (inc) => onScene(inc).filter((u) => u.wd && u.wd.own);
/** 離開現場前：停回整數格，之後照一般規則行駛 @param {Unit} u */
function wmpDriveEnd(u) {
  if (u.wd) {
    u.x = Math.round(u.x);
    u.y = Math.round(u.y);
  }
  u.wd = undefined;
  u.wx0 = undefined;
}
/** 圖上還沒執行的改動裡，每台要移的車要多久：給預覽與車旁的標示用 @param {Incident} inc @param {Unit} u */
function wmpMovePlan(inc, u) {
  const W = inc.wmp,
    c = W && W.cars[u.id];
  return c && wmpEdited(/** @type {WaterMap} */ (W)) ? wmpMoveT(inc, u, c) : { T: 0, why: [] };
}
