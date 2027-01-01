// 水帶護橋：找出水帶橫越車道的地方、哪些車會經過，護橋蓋在水帶上讓車慢慢壓過去。這裡一律不呼叫 rng()
'use strict';
/** 放護橋時，離水帶橫越車道的地方幾格內會自動吸過去 */
const WMP_SNAP = 1.1;

/**
 * 現場真正鋪在路上的車與水帶。指揮官配置的照執行當下的；自動接好的線只在玩家親自看著這一案時才擋車，
 * 其他案件由現場人員自己處理。沒有就回傳 null
 * @param {Incident} inc @returns {{ cars: Record<string, number[]>, lines: WaterMapLine[], own?: Record<string, number[]>, ids?: number[], t?: number } | null}
 */
function wmpLiveOf(inc) {
  const W = inc.wmp;
  if (W && W.on) return W.live || null;
  if (!inc.hooked || inc.train || !((TAC.open && TAC.id === inc.id) || (WMU.on && WMU.id === inc.id))) return null;
  const V = wmpOf(inc);
  if (!V.al || S.t - V.al.t > 2 || S.t < V.al.t) {
    const a = wmpAutoLay(inc);
    V.al = {
      cars: {},
      lines: a.list.flatMap((p) => p.path),
      own: wmpOwnOf(a.list),
      ids: Object.keys(a.cars).map(Number),
      t: S.t,
    };
  }
  return V.al;
}
/** 圖上的水帶；圖沒開時看現場的 @param {Incident} inc @returns {WaterMapLine[]} */
function wmpLinesNow(inc) {
  if (inc.wmp && inc.wmp.lines.length) return inc.wmp.lines;
  const L = wmpLiveOf(inc);
  return L ? L.lines : [];
}
/** 線段 ab 與 cd 的交點 */
function wmpMeet(a, b, c, d) {
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1],
    t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / (rx * sy - ry * sx);
  return [a[0] + rx * t, a[1] + ry * t];
}
/** 接下來要開過這一帶的車走的每一段：[車, 從哪格, 到哪格] @param {Incident} inc @returns {[number, number[], number[]][]} */
function wmpTraffic(inc) {
  const L = wmpLiveOf(inc),
    /** @type {[number, number[], number[]][]} */
    o = [];
  for (const u of S.units) {
    if (!u.path || !u.path.length || (L && L.cars[u.id])) continue;
    if (Math.abs(u.x - inc.x) + Math.abs(u.y - inc.y) > 40) continue;
    let a = [Math.round(u.x), Math.round(u.y)];
    for (const p of u.path) {
      if (!p[2] && (p[0] !== a[0] || p[1] !== a[1])) o.push([u.id, a, p]);
      a = p;
    }
  }
  return o;
}
/**
 * 水帶橫越車道的每一格：畫護橋的位置與方向、要幾組、有哪些車會經過
 * @param {Incident} inc @returns {WaterCross[]}
 */
function wmpCrossings(inc) {
  /** @type {Map<number, WaterCross>} */
  const m = new Map(),
    tr = wmpTraffic(inc);
  for (const l of wmpLinesNow(inc)) {
    const p = wmpPts(l);
    l.cells.forEach((c, i) => {
      const need = wmpLanes(K(c[0], c[1]));
      if (!need) return;
      for (const [dx, dy] of DIR) {
        const n = [c[0] + dx, c[1] + dy];
        if (n[0] < 0 || n[1] < 0 || n[0] >= N || n[1] >= N || !wmpLanes(K(n[0], n[1]))) continue;
        for (let j = Math.max(1, i); j <= Math.min(p.length - 1, i + 1); j++) {
          if (!wmpCross(p[j - 1], p[j], c, n)) continue;
          const k = K(c[0], c[1]),
            o = m.get(k) || { at: [c[0], c[1]], need, have: 0, pass: 0, pts: [], cars: [], ldh: false },
            q = wmpMeet(p[j - 1], p[j], c, n),
            by = tr.filter(([, a, b]) => (wmpSameC(a, c) && wmpSameC(b, n)) || (wmpSameC(a, n) && wmpSameC(b, c)));
          for (const [id] of by) if (!o.cars.includes(id)) o.cars.push(id);
          const ang = Math.atan2(p[j][1] - p[j - 1][1], p[j][0] - p[j - 1][0]);
          if (!o.pts.some((v) => Math.hypot(v[0] - q[0], v[1] - q[1]) < 0.12)) o.pts.push([q[0], q[1], ang, by.length]);
          if (l.hose !== '65') o.ldh = true;
          m.set(k, o);
        }
      }
    });
  }
  const R = inc.wmp ? inc.wmp.ramps : [];
  for (const o of m.values()) {
    const r = R.find((v) => wmpSameC(v, o.at));
    if (r) Object.assign(o, { have: r[2], pass: r[3] || 0 });
    o.pts.sort((a, b) => b[3] - a[3]);
  }
  return [...m.values()];
}
const wmpSameC = (a, b) => a[0] === b[0] && a[1] === b[1];
/** 離這一點最近、可以鋪護橋的地方；太遠就沒有 @param {WaterCross[]} cs @param {number} x @param {number} y @param {number} [lim] */
function wmpNearCross(cs, x, y, lim = WMP_SNAP) {
  let best = null,
    bd = lim;
  for (const o of cs)
    for (const p of o.pts) {
      // 有車要經過、還沒鋪滿的優先
      const d = Math.hypot(p[0] - x, p[1] - y) - (o.cars.length && o.have < o.need ? 0.25 : 0);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
  return best;
}
/** 在這裡放護橋：自動蓋到最近的水帶上，一次鋪滿整條路（不夠就有幾組鋪幾組） @param {Incident} inc @param {number} x @param {number} y @returns {string} 不能放的原因 */
function wmpSnapRamp(inc, x, y) {
  const o = wmpNearCross(wmpCrossings(inc), x, y);
  if (!o) return '護橋要蓋在水帶橫過車道的地方（拿著護橋時，圖上會用黃框標出來）';
  if (o.ldh) return '大口徑水帶和硬管太粗，護橋蓋不住';
  const why = wmpPutRamp(inc, o.at[0], o.at[1]);
  if (why) return why;
  for (let i = o.have + 1; i < o.need; i++) if (wmpPutRamp(inc, o.at[0], o.at[1])) break;
  return '';
}
/** 收起一處護橋 @param {Incident} inc @param {number[]} at */
function wmpPullRamp(inc, at) {
  const W = wmpOf(inc);
  W.ramps = W.ramps.filter((r) => !wmpSameC(r, at));
}
/** 整處護橋搬到最近的水帶上；沒放到水帶上就放回原位 @param {Incident} inc @param {number[]} r 原來那一處 @param {number} x @param {number} y @returns {string} 不能放的原因 */
function wmpMoveRamp(inc, r, x, y) {
  const W = wmpOf(inc),
    old = W.ramps;
  wmpPullRamp(inc, r);
  const why = wmpSnapRamp(inc, x, y);
  if (why) W.ramps = old;
  return why;
}
/** 把手上的護橋鋪到有車要經過的地方，車多的先鋪 @param {Incident} inc @returns {number} 鋪了幾組 */
function wmpRampAuto(inc) {
  let n = 0;
  const cs = wmpCrossings(inc)
    .filter((o) => o.cars.length && !o.ldh)
    .sort((a, b) => b.cars.length - a.cars.length);
  for (const o of cs) for (let i = o.have; i < o.need && !wmpPutRamp(inc, o.at[0], o.at[1]); i++) n++;
  return n;
}
/** 車壓著護橋過去了：記下來，第一次回報 @param {Incident} inc @param {Unit} u @param {number[]} [at] */
function wmpRampPass(inc, u, at) {
  const r = at && inc.wmp && inc.wmp.ramps.find((o) => wmpSameC(o, at));
  if (!r) return;
  r[3] = (r[3] || 0) + 1;
  if (r[3] === 1) radio(inc, u.cs, '壓著水帶護橋通過，水帶不用拆，供水沒有中斷。');
}
