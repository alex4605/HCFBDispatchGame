// 屋外走路：從哪一側離場、繞著現場外圍走、畫面上用走的速度移動（不直線飛過現場）
'use strict';

/** 屋外小組現在要走去哪一側；已經在那裡時回傳空字串 @param {any} B @param {any} q @returns {string} */
function tacOutWant(B, q) {
  if (q.f >= 0 || q.tmv > 0) return '';
  const w = q.tf >= 0 && q.ent ? q.ent.side : q.ws;
  if (w) return w === q.side ? '' : w;
  // 沒事做：走回自己的車旁
  return q.task === 'idle' && q.tside && q.tside !== q.side && !q.prev && !q.down && TAC_SIDES.includes(q.side)
    ? q.tside
    : '';
}

/**
 * 露天現場離場走哪裡：挑離自己車最近的那一邊，不要從另一頭出去再繞回來。
 * 撤退、低氣量或腳下已經太熱時回傳 undefined，照原本的最短路線走。
 * @param {any} B @param {any} q @returns {number[] | undefined}
 */
function tacOutExit(B, q) {
  if (!B.out || q.f < 0 || q.f >= B.F || q.tf >= 0 || q.low || q.down || q.ty === 'boat') return undefined;
  if (tacHx(B, tacCel(B, q.f, q.c)) > tacHotLim(q)) return undefined;
  // 預定出口的路已經被擋過一次：這趟改走最近的路，不要兩條路之間來回折返
  if (q.xe === 0) return undefined;
  // 道路現場的傷患集結處在下游：抬著人時往下游出來
  const sd = q.carry && tacRsOn(B) ? tacRsDn(B) : q.tside || q.side;
  if (!q.xe || !B.ents.includes(q.xe)) q.xe = tacBestEnt(B, sd, q.f, q.c, false, q);
  const e = q.xe;
  if (!e || e.isLad || e.lock) return undefined;
  const ef = tacEF(B, e);
  if (q.f === ef && q.c === e.c) return [-1, 0];
  const pth = tacPath(B, q.f, q.c, ef, e.c),
    n = pth[0],
    ppe = B.chem ? tacPPEx(q, 'move') : 9;
  // 回車的路上有超過防護等級的污染區就不走這條
  if (
    n &&
    n[0] >= 0 &&
    tacHx(B, tacCel(B, n[0], n[1])) <= tacHotLim(q) &&
    !pth.some((p) => p[0] >= 0 && (tacCel(B, p[0], p[1]).hz || 0) > ppe)
  )
    return n;
  q.xe = 0;
  return undefined;
}

/** 折線走到比例 k 的位置 @param {number[][]} pts @param {number} k */
function tacPolyAt(pts, k) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let s = L * Math.max(0, Math.min(1, k));
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= d && d > 0) return [a[0] + ((b[0] - a[0]) * s) / d, a[1] + ((b[1] - a[1]) * s) / d];
    s -= d;
  }
  return pts[pts.length - 1];
}

/** 線段有沒有穿過現場（往外留幾點，不貼著牆切過去） */
function tacCrossBld(G, a, b) {
  const m = -4,
    lo = [G.bx + m, G.by + m],
    hi = [G.bx + G.bw - m, G.by + G.bh - m];
  let t0 = 0,
    t1 = 1;
  for (const i of [0, 1]) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-6) {
      if (a[i] <= lo[i] || a[i] >= hi[i]) return false;
      continue;
    }
    const u = (lo[i] - a[i]) / d,
      v = (hi[i] - a[i]) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}

/** 屋外兩點之間：會穿過現場時改走外圍轉角，挑近的那一邊 @param {any} G @param {number[]} a @param {number[]} b @returns {number[][]} */
function tacPerim(G, a, b) {
  if (G.rs) return [a, b]; // 道路現場沒有外牆
  const inB = (/** @type {number[]} */ p) => p[0] > G.bx && p[0] < G.bx + G.bw && p[1] > G.by && p[1] < G.by + G.bh;
  if (inB(a) || inB(b) || !tacCrossBld(G, a, b)) return [a, b];
  // 防火巷走巷子中間；緊貼鄰棟的那一側走不過去，除非沒有別的路
  const W = G.nb,
    wall = [W.n.wall, W.e.wall, W.s.wall, W.w.wall], // 轉角 i 到 i+1 沿著哪一側
    x0 = G.bx - W.w.off,
    y0 = G.by - W.n.off,
    x1 = G.bx + G.bw + W.e.off,
    y1 = G.by + G.bh + W.s.off,
    C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; // prettier-ignore
  let best = [a, b],
    bd = Infinity;
  for (let i = 0; i < 4; i++)
    for (const j of [i, (i + 1) % 4, (i + 3) % 4]) {
      const P = i === j ? [a, C[i], b] : [a, C[i], C[j], b];
      let d = i !== j && wall[j === (i + 1) % 4 ? i : j] ? 1e5 : 0,
        ok = true;
      for (let k = 1; k < P.length && ok; k++) {
        ok = !tacCrossBld(G, P[k - 1], P[k]);
        d += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      }
      if (ok && d < bd) {
        bd = d;
        best = P;
      }
    }
  return best;
}

/** 進出現場時經過的門（畫面座標）；架梯進出或找不到時回傳 null @param {any} B @param {any} G @param {any} q */
function tacDoorVia(B, G, q) {
  if (q.f < 0) return q.ent && !q.ent.isLad ? tacEDoor(G, q.ent) : null;
  const L = B.ents.filter((/** @type {any} */ e) => e.c === q.c && tacEF(B, e) === q.f),
    s = L.length ? tacExitSide(B, q, q.c, q.f) : '';
  return L.length ? tacEDoor(G, L.find((/** @type {any} */ e) => e.side === s) || L[0]) : null;
}

/** 走路的速度上限（像素／秒）：跟著戰術時間倍率；落後太多時小跑追上 @param {number} t 一格寬 @param {number} left 還剩多遠 */
const tacWalkPx = (t, left) => Math.max(t * Math.max(1, 3 * TAC.spd), left / 2.5);
