// 高速公路俯視：把一格一格的走向平滑成連續曲線，畫路面、護欄、車道線與匝道；行駛中的車輛也用同一條曲線定位
'use strict';
/** 國道與快速道路的平滑中心線：把沿線的格點前後平均，彎道就是一條連續曲線（建圖後第一次畫時計算） */
let HWCRV = /** @type {{src:any, L:{x:number,y:number,k:number,g:number,s:number}[][]}} */ ({ src: null, L: [] });
function hwCurves() {
  if (HWCRV.src === ROUTES && HWCRV.L.length) return HWCRV.L;
  const L = [];
  for (const r of ROUTES) {
    if (r.g !== RGK.HWE && r.g !== RGK.EXP) continue;
    const C = r.cells.filter((q, i) => !i || q[0] !== r.cells[i - 1][0] || q[1] !== r.cells[i - 1][1]),
      n = C.length,
      out = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.min(5, i, n - 1 - i);
      let a = 0,
        b = 0,
        t = 0;
      for (let d = -w; d <= w; d++) {
        const f = w + 1 - Math.abs(d);
        a += C[i + d][0] * f;
        b += C[i + d][1] * f;
        t += f;
      }
      const p = { x: a / t + 0.5, y: b / t + 0.5, k: K(C[i][0], C[i][1]), g: HG[K(C[i][0], C[i][1])] || r.g, s: 0 };
      if (i) s += Math.hypot(p.x - out[i - 1].x, p.y - out[i - 1].y);
      p.s = s;
      out.push(p);
    }
    // 通往地圖外的那一端畫到地圖邊緣為止
    for (const q of [out[0], out[n - 1]])
      for (const e of /** @type {('x' | 'y')[]} */ (['x', 'y'])) q[e] = q[e] < 1 ? 0 : q[e] > N - 1 ? N : q[e];
    const [a, b] = hwSpan(out),
      tails = new Map();
    for (const [at, d] of [
      [a, 1],
      [b, -1],
    ])
      if (hwEndAt(out, out[at])) tails.set(at, hwTailPath(out, at, d));
    L.push(Object.assign(out, { tails }));
  }
  HWCRV = { src: ROUTES, L };
  return L;
}
/** 從交流道 q 往曲線的 f 方向走，是不是很快就進入終點收窄段 */
function hwNearEnd(P, q, f) {
  const [a, b] = hwSpan(P),
    e = f > 0 ? b : a;
  return hwEndAt(P, P[e]) && Math.abs(P.indexOf(q) - e) < HW_TAIL + 3;
}
const HW_TAIL = 4; // 終點前幾格開始收窄
/**
 * 曲線要畫的範圍 [起, 迄]：兩端若在交流道附近結束，畫到那個交流道為止，不留一截懸空的橋面
 * @param {any[]} P
 */
function hwSpan(P) {
  const n = P.length - 1,
    find = (/** @type {number} */ a, /** @type {number} */ d) => {
      const x = P[a].x,
        y = P[a].y;
      if (x < 1 || y < 1 || x > N - 1 || y > N - 1) return a; // 接到地圖外
      for (let i = 0; i <= 3; i++) if (RD[P[a + d * i].k] === 7) return a + d * i;
      return a;
    };
  return n < 12 ? [0, n] : [find(0, 1), find(n, -1)];
}
/** 這一點是不是高速公路的終點（地圖邊緣不算） */
function hwEndAt(P, q) {
  const [a, b] = hwSpan(P);
  return (q === P[a] || q === P[b]) && q.x > 1 && q.y > 1 && q.x < N - 1 && q.y < N - 1;
}
/**
 * 終點收彎的中心線：從主線方向順著彎到要接上的街道（或另一條高速公路）；主線最後幾點也移到這條線上，車輛定位才會一致
 * @param {any} P @param {number} at 終點位置 @param {number} d 往主線的方向
 */
function hwTailPath(P, at, d) {
  const e = P[at],
    cel = (/** @type {any} */ q) => [Math.floor(q.k / N), q.k % N],
    [cx, cy] = cel(e),
    own = RD[e.k] === 7,
    // 隔壁的另一條高速公路
    nb = own ? null : DIR.map((v) => [cx + v[0], cy + v[1]]).find(([a, b]) => RD[K(a, b)] === 7),
    A = P[at + d * HW_TAIL],
    A1 = P[at + d * (HW_TAIL + 1)],
    last = cel(P[at + d]),
    lk = own ? roadLinks(cx, cy) : [],
    // 終點那格只接一條街時順著彎進那條街，否則照最後一步的走向
    dir = nb ? [nb[0] - cx, nb[1] - cy] : lk.length === 1 ? DIR[lk[0]] : [cx - last[0], cy - last[1]],
    ext = nb || lk.length === 1 ? 0.5 : 0,
    E = [e.x + dir[0] * ext, e.y + dir[1] * ext],
    span = Math.hypot(E[0] - A.x, E[1] - A.y) * 0.42,
    la = Math.hypot(A.x - A1.x, A.y - A1.y) || 1,
    Q = [
      [A.x, A.y],
      [A.x + ((A.x - A1.x) / la) * span, A.y + ((A.y - A1.y) / la) * span],
      [E[0] - dir[0] * span, E[1] - dir[1] * span],
      E,
    ],
    at3 = (/** @type {number} */ t) =>
      [0, 1].map((z) => {
        const u = 1 - t;
        return u * u * u * Q[0][z] + 3 * u * u * t * Q[1][z] + 3 * u * t * t * Q[2][z] + t * t * t * Q[3][z];
      }),
    // 多疊一格在主線上，轉折處不留缺口
    T = [[A1.x, A1.y]];
  for (let i = 0; i <= 16; i++) T.push(at3(i / 16));
  for (let i = 0; i < HW_TAIL; i++) [P[at + d * i].x, P[at + d * i].y] = at3((HW_TAIL - i) / (HW_TAIL + ext));
  return { T, w1: nb ? 0.62 : lk.length === 1 ? sty(K(cx + dir[0], cy + dir[1])).w : 0.56 };
}
/**
 * 終點收尾：主線降到平面、收窄後接上平面道路；若隔壁就是另一條高速公路的交流道，則直接併進去
 * @param {[any, number, number][]} L 曲線、終點位置、往主線的方向
 */
function hwTails(L, c) {
  for (const [P, at] of L) {
    const { w, col } = hwSty(P[at].g),
      { T, w1 } = P.tails.get(at);
    const n = T.length - 1,
      /** @returns {[number, number]} */
      pt = (/** @type {number} */ i, /** @type {number} */ o) => {
        const a = T[Math.max(0, i - 1)],
          b = T[Math.min(n, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(T[i][0] - ((b[1] - a[1]) / l) * o) * c, (T[i][1] + ((b[0] - a[0]) / l) * o) * c];
      },
      hw = (/** @type {number} */ i) => {
        const t = Math.max(0, (i - 1) / (n - 1));
        return (w + (w1 - w) * t * t * (3 - 2 * t)) / 2;
      },
      to = (/** @type {number[]} */ q) => ctx.lineTo(q[0], q[1]),
      /** 沿一側描邊 */
      side = (/** @type {number} */ sg, /** @type {number} */ k) => {
        ctx.beginPath();
        for (let i = 0; i <= n; i++) to(pt(i, sg * hw(i) * k));
      };
    ctx.fillStyle = col;
    side(1, 1);
    for (let i = n; i >= 0; i--) to(pt(i, -hw(i)));
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = col;
    ctx.stroke();
    if (c < 10) continue;
    // 護欄與路面邊線跟著收窄；中央分隔帶在一半處結束，端點放防撞桶
    for (const sg of [-1, 1]) {
      side(sg, 0.94);
      ctx.strokeStyle = 'rgba(214,210,196,.6)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      ctx.stroke();
      if (c < 16) continue;
      side(sg, 0.82);
      ctx.strokeStyle = 'rgba(235,232,220,.5)';
      ctx.lineWidth = Math.max(0.8, c * 0.012);
      ctx.stroke();
    }
    const m = Math.ceil(n / 2);
    ctx.beginPath();
    for (let i = 0; i <= m; i++) to(pt(i, 0));
    ctx.strokeStyle = '#8d8878';
    ctx.lineWidth = Math.max(1, c * 0.045);
    ctx.stroke();
    if (c < 16) continue;
    ctx.beginPath();
    for (let i = m; i <= n; i++) to(pt(i, 0));
    ctx.strokeStyle = 'rgba(225,190,90,.7)';
    ctx.lineWidth = Math.max(0.8, c * 0.014);
    ctx.stroke();
    const [bx, by] = pt(m, 0);
    ctx.fillStyle = '#e0a53a';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1.5, c * 0.045), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#26282b';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(0.7, c * 0.02), 0, TAU);
    ctx.fill();
  }
}
/** 高速公路的路幅與顏色（依等級） */
const hwSty = (/** @type {number} */ g) =>
  g === RGK.EXP
    ? { w: 0.78, col: '#5d5a66' }
    : g === RGK.HWG
      ? { w: 0.92, col: '#615a4b' }
      : { w: 0.92, col: '#6b6454' };
/** 畫面範圍內的主線（依等級分段）與終點收窄段 */
function hwRuns(x0, x1, y0, y1) {
  const runs = [],
    tails = /** @type {[any, number, number][]} */ ([]);
  for (const P of hwCurves()) {
    let cur = null;
    const [i0, i1] = hwSpan(P);
    for (const [at, d] of [
      [i0, 1],
      [i1, -1],
    ]) {
      const q = P[at];
      if (hwEndAt(P, q) && q.x > x0 - 4 && q.x < x1 + 5 && q.y > y0 - 4 && q.y < y1 + 5) tails.push([P, at, d]);
    }
    // 主線畫到收窄段之前
    const a0 = i0 + (hwEndAt(P, P[i0]) ? HW_TAIL : 0),
      a1 = i1 - (hwEndAt(P, P[i1]) ? HW_TAIL : 0);
    for (let i = a0; i <= a1; i++) {
      const p = P[i],
        vis = p.x >= x0 - 2 && p.x <= x1 + 3 && p.y >= y0 - 2 && p.y <= y1 + 3;
      if (cur && (!vis || p.g !== cur.g)) {
        cur.p.push(p); // 多接一點，段落之間不留縫
        cur = null;
      }
      if (vis && !cur) runs.push((cur = { g: p.g, p: i > a0 ? [P[i - 1]] : [], all: P }));
      if (vis && cur) cur.p.push(p);
    }
  }
  return { runs, tails };
}
/** 一段主線上的匝道：從國道外側弧線下到橫交道路，每條四個貝茲控制點（格） @returns {number[][][]} */
function hwRamps(r) {
  const out = [],
    w = hwSty(r.g).w;
  for (let i = 1; i < r.p.length - 1; i++) {
    const q = r.p[i];
    if (RD[q.k] !== 7) continue;
    const a = r.p[i - 1],
      b = r.p[i + 1],
      l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
      tx = (b.x - a.x) / l,
      ty = (b.y - a.y) / l;
    if (hwEndAt(r.all, q)) continue; // 終點由 hwTails 收尾，主線直接接上平面道路
    for (const sd of [-1, 1]) {
      const at = (u, v) => [q.x + tx * u - ty * v * sd, q.y + ty * u + tx * v * sd],
        side = K(Math.floor(q.x - ty * sd), Math.floor(q.y + tx * sd)),
        sys = RD[side] === 4;
      if (!sys && !surf(side)) continue; // 那一側沒有路可以接
      for (const f of [-1, 1]) {
        if (hwNearEnd(r.all, q, f)) continue; // 這一側馬上就到終點，沒有主線可以匯入
        // 一般交流道：沿國道外側平行接到橫交道路；系統交流道：彎進另一條高速公路
        out.push(
          sys
            ? [at(2.6 * f, w * 0.34), at(1 * f, w * 0.5), at(0.12 * f, 0.7), at(0.12 * f, 1.3)]
            : [at(2.9 * f, w * 0.34), at(1.8 * f, w * 0.5), at(1.3 * f, 0.92), at(0, 0.92)],
        );
      }
    }
  }
  return out;
}
/** 範圍內高速公路路面與匝道的中心線（格）與半寬；low 為平面國道 @returns {{ p: number[][], h: number, low: boolean }[]} */
function hwBands(x0, x1, y0, y1) {
  const L = [];
  for (const r of hwRuns(x0, x1, y0, y1).runs) {
    if (r.p.length < 2) continue;
    const low = r.g === RGK.HWG;
    L.push({ p: r.p.map((q) => [q.x, q.y]), h: hwSty(r.g).w / 2, low });
    for (const [a, b, d, e] of hwRamps(r)) {
      const p = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12,
          u = 1 - t;
        p.push([0, 1].map((z) => u * u * u * a[z] + 3 * u * u * t * b[z] + 3 * u * t * t * d[z] + t * t * t * e[z]));
      }
      L.push({ p, h: 0.13, low });
    }
  }
  return L;
}
/** 畫面內高速公路路面與匝道的外框 P 與範圍 b（格）；畫面範圍沒變就沿用 */
let HWDECK = /** @type {{src: any, key: string, L: { P: number[][], b: number[] }[]}} */ ({
  src: null,
  key: '',
  L: [],
});
function hwDecks(x0, x1, y0, y1) {
  const src = hwCurves(),
    key = [x0, x1, y0, y1].join();
  if (HWDECK.src === src && HWDECK.key === key) return HWDECK.L;
  const L = hwBands(x0, x1, y0, y1).map(({ p, h }) => {
    // 中心線往兩側各推 h 格圍成外框
    const A = [],
      B = [];
    p.forEach((q, i) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = (-(b[1] - a[1]) / l) * h,
        ny = ((b[0] - a[0]) / l) * h;
      A.push([q[0] + nx, q[1] + ny]);
      B.unshift([q[0] - nx, q[1] - ny]);
    });
    const P = A.concat(B),
      xs = P.map((q) => q[0]),
      ys = P.map((q) => q[1]);
    return { P, b: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] };
  });
  HWDECK = { src, key, L };
  return L;
}
/**
 * 高速公路蓋住的位置（每格切 8×8 小格）：on 每小格（只算高架，平面國道沿用地面路燈）、near 每格含周圍一格；建圖後第一次用到時算一次
 */
let HWON = /** @type {{src: any, on: Uint8Array, near: Uint8Array}} */ ({
  src: null,
  on: new Uint8Array(0),
  near: new Uint8Array(0),
});
function hwCover() {
  const src = hwCurves();
  if (HWON.src === src) return HWON;
  const M = N * 8,
    on = new Uint8Array(M * M),
    near = new Uint8Array(N * N),
    lim = (/** @type {number} */ v) => Math.max(0, Math.min(M - 1, Math.floor(v * 8))),
    seg = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ h, /** @type {number} */ v) => {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        l2 = dx * dx + dy * dy || 1;
      for (let x = lim(Math.min(a[0], b[0]) - h); x <= lim(Math.max(a[0], b[0]) + h); x++)
        for (let y = lim(Math.min(a[1], b[1]) - h); y <= lim(Math.max(a[1], b[1]) + h); y++) {
          const px = (x + 0.5) / 8,
            py = (y + 0.5) / 8,
            t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
          if (Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t) < h) on[x * M + y] = v;
        }
    };
  const all = hwBands(0, N - 1, 0, N - 1).sort((a, b) => Number(b.low) - Number(a.low)); // 高架後寫，蓋過平面的記號
  for (const { p, h, low } of all) for (let i = 1; i < p.length; i++) seg(p[i - 1], p[i], h, low ? 2 : 1);
  for (let x = 0; x < M; x++)
    for (let y = 0; y < M; y++)
      if (on[x * M + y])
        for (let a = (x >> 3) - 1; a <= (x >> 3) + 1; a++)
          for (let b = (y >> 3) - 1; b <= (y >> 3) + 1; b++) if (a >= 0 && b >= 0 && a < N && b < N) near[K(a, b)] = 1;
  return (HWON = { src, on, near });
}
/** 這個位置（格）是不是在高架橋面或匝道底下 */
function hwOn(x, y) {
  const M = N * 8,
    a = Math.floor(x * 8),
    b = Math.floor(y * 8);
  return a >= 0 && b >= 0 && a < M && b < M && hwCover().on[a * M + b] === 1;
}
/**
 * 畫一格地面設施（號誌、標線、消防栓）：旁邊有高速公路時，裁掉被路面與匝道蓋住的部分
 * 只裁這一格附近的小範圍；整個畫面一起裁很慢
 */
function hwUnder(c, x, y, x0, x1, y0, y1, fn) {
  if (x < 0 || y < 0 || x >= N || y >= N || !hwCover().near[K(x, y)]) return fn();
  const X = (x - 1.5) * c,
    Y = (y - 1.5) * c,
    W = 4 * c;
  ctx.save();
  ctx.beginPath();
  ctx.rect(X, Y, W, W);
  ctx.clip();
  for (const { P, b } of hwDecks(x0, x1, y0, y1)) {
    if (b[0] > x + 2.5 || b[1] < x - 1.5 || b[2] > y + 2.5 || b[3] < y - 1.5) continue;
    ctx.beginPath();
    ctx.rect(X, Y, W, W);
    P.forEach((q, i) => (i ? ctx.lineTo(q[0] * c, q[1] * c) : ctx.moveTo(q[0] * c, q[1] * c)));
    ctx.closePath();
    ctx.clip('evenodd');
  }
  fn();
  ctx.restore();
}
/** 高架橋自己的路燈：沿中央分隔帶每約 45 公尺一盞；put 畫一盞（像素座標） */
function hwLamps(c, x0, x1, y0, y1, put) {
  for (const r of hwRuns(x0, x1, y0, y1).runs) {
    if (r.g === RGK.HWG) continue;
    for (let i = 1; i < r.p.length; i++) {
      const q = r.p[i];
      if (Math.floor(q.s / 2.2) === Math.floor(r.p[i - 1].s / 2.2)) continue;
      put(q.x * c, q.y * c, q.k);
    }
  }
}
/** 高速公路：沿平滑中心線一次畫成連續曲線（路面、護欄、中央分隔帶、車道線、橋墩陰影、匝道） */
function hwPass(c, x0, x1, y0, y1) {
  const { runs, tails } = hwRuns(x0, x1, y0, y1);
  // 沿曲線的平行線：o 為離中心線的距離（格）
  const line = (p, o, dx, dy) => {
    ctx.beginPath();
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)],
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        x = (p[i].x - ((b.y - a.y) / l) * o) * c + dx,
        y = (p[i].y + ((b.x - a.x) / l) * o) * c + dy;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const pass of [0, 1]) {
    const R = runs.filter((r) => (r.g !== RGK.HWG) === (pass === 1) && r.p.length > 1);
    if (c >= 5)
      for (const r of R)
        for (const L of hwRamps(r))
          for (const [col, lw] of /** @type {[string, number][]} */ ([
            ['rgba(0,0,0,.35)', 0.34],
            ['#676050', 0.26],
          ])) {
            ctx.strokeStyle = col;
            ctx.lineWidth = Math.max(1, c * lw);
            ctx.beginPath();
            ctx.moveTo(L[0][0] * c, L[0][1] * c);
            ctx.bezierCurveTo(L[1][0] * c, L[1][1] * c, L[2][0] * c, L[2][1] * c, L[3][0] * c, L[3][1] * c);
            ctx.stroke();
          }
    if (pass && c >= 6)
      for (const r of R) {
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.lineWidth = c * hwSty(r.g).w;
        line(r.p, 0, c * 0.14, c * 0.16);
      }
    for (const r of R) {
      ctx.strokeStyle = hwSty(r.g).col;
      ctx.lineWidth = Math.max(1.6, c * hwSty(r.g).w);
      line(r.p, 0, 0, 0);
    }
    if (pass) hwTails(tails, c);
    if (c < 10) continue;
    for (const r of R) {
      const w = hwSty(r.g).w;
      // 護欄（高架為混凝土護欄、平面為綠籬）
      ctx.strokeStyle = pass ? 'rgba(214,210,196,.6)' : 'rgba(140,170,110,.6)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      for (const o of [-0.47, 0.47]) line(r.p, o * w, 0, 0);
      // 中央分隔帶
      ctx.strokeStyle = pass ? '#8d8878' : '#4d6a40';
      ctx.lineWidth = Math.max(1, c * 0.045);
      line(r.p, 0, 0, 0);
      if (c < 16) continue;
      ctx.strokeStyle = 'rgba(235,232,220,.5)';
      ctx.lineWidth = Math.max(0.8, c * 0.012);
      for (const o of [-0.41, 0.41]) line(r.p, o * w, 0, 0);
      ctx.setLineDash([c * 0.2, c * 0.3]);
      ctx.lineDashOffset = r.p[0].s * c;
      for (const o of [-0.17, 0.17]) line(r.p, o * w, 0, 0);
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // 高架橋面伸縮縫
      if (pass && c >= 24) {
        ctx.strokeStyle = 'rgba(20,18,14,.35)';
        ctx.lineWidth = Math.max(0.8, c * 0.014);
        for (let i = 1; i < r.p.length - 1; i++) {
          if (Math.floor(r.p[i].s / 2) === Math.floor(r.p[i - 1].s / 2)) continue;
          const a = r.p[i - 1],
            b = r.p[i + 1],
            l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
            nx = (-(b.y - a.y) / l) * w * 0.46,
            ny = ((b.x - a.x) / l) * w * 0.46;
          ctx.beginPath();
          ctx.moveTo((r.p[i].x - nx) * c, (r.p[i].y - ny) * c);
          ctx.lineTo((r.p[i].x + nx) * c, (r.p[i].y + ny) * c);
          ctx.stroke();
        }
      }
    }
  }
}

/** 高架格 → 在哪條曲線的第幾點；跟著曲線快取一起重算 */
let HWIDX = /** @type {{src: any, M: Map<number, [any[], number]>}} */ ({ src: null, M: new Map() });
function hwIndex() {
  const L = hwCurves();
  if (HWIDX.src === L) return HWIDX.M;
  const M = new Map();
  for (const P of L) P.forEach((p, i) => M.has(p.k) || M.set(p.k, [P, i]));
  HWIDX = { src: L, M };
  return M;
}
/** 國道格畫出來的曲線離格子中央多遠；不是國道格就是 0（災點、停在國道上的車跟著路面畫） @param {number} x @param {number} y @returns {number[]} */
function hwOff(x, y) {
  const cx = Math.round(x),
    cy = Math.round(y);
  if (cls(cx, cy) !== 4) return [0, 0];
  const at = hwIndex().get(K(cx, cy));
  return at ? [at[0][at[1]].x - 0.5 - cx, at[0][at[1]].y - 0.5 - cy] : [0, 0];
}
/** 國道格的車道方向（單位向量），停在國道上的車順著車道停 @param {number} x @param {number} y @returns {number[] | null} */
function hwDir(x, y) {
  const at = hwIndex().get(K(x, y));
  if (!at) return null;
  const [P, i] = at,
    a = P[Math.max(0, i - 1)],
    b = P[Math.min(P.length - 1, i + 1)],
    l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return [(b.x - a.x) / l, (b.y - a.y) / l];
}
/**
 * 車輛在高速公路上時，曲線上對應的位置與行進方向；不在高速公路上回傳 null（只供畫面使用）
 * @param {any} u @returns {{x: number, y: number, hd: number} | null}
 */
function hwPose(u) {
  const nx = u.path && u.path[0],
    k = K(Math.round(u.x), Math.round(u.y));
  if (!nx || !HG[k]) return null;
  const at = hwIndex().get(k);
  if (!at) return null;
  // 高架底下可能另有平面道路：下一個路徑點要在同一條高速公路上、而且走的是高架層、主線或交流道才算
  const near = (/** @type {any} */ q) => {
    const n = q && hwIndex().get(K(q[0], q[1]));
    return (
      n && n[0] === at[0] && Math.abs(n[1] - at[1]) <= 1 && (q[2] || RD[K(q[0], q[1])] === 4 || RD[K(q[0], q[1])] === 7)
    );
  };
  if (!near(nx)) return null;
  // 交流道那一格與橫交道路共用：只是橫越過去的不算
  if (RD[k] === 7 && K(nx[0], nx[1]) === k && u.path[1] && !near(u.path[1])) return null;
  const [P, i] = at,
    cell = (q) => [(q.k / N) | 0, q.k % N];
  // 車子在第 i 點附近：投影到前後兩段中比較近的那一段
  let best = null,
    bd = 1e9;
  for (const j of [i - 1, i]) {
    if (j < 0 || j + 1 >= P.length) continue;
    const a = cell(P[j]),
      b = cell(P[j + 1]),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = Math.max(0, Math.min(1, ((u.x - a[0]) * dx + (u.y - a[1]) * dy) / (dx * dx + dy * dy || 1))),
      d = Math.hypot(u.x - a[0] - dx * t, u.y - a[1] - dy * t);
    if (d >= bd) continue;
    bd = d;
    best = { j, t };
  }
  if (!best) return null;
  const { j, t } = best,
    A = P[j],
    B = P[j + 1],
    tan = (q) => {
      const a = P[Math.max(0, q - 1)],
        b = P[Math.min(P.length - 1, q + 1)];
      return [b.x - a.x, b.y - a.y];
    },
    ta = tan(j),
    tb = tan(j + 1),
    // 往曲線的哪一頭開：看下一個路徑點在前面還是後面
    ni = hwIndex().get(K(nx[0], nx[1])),
    fwd = ni && ni[0] === P && ni[1] !== i ? ni[1] > i : (nx[0] - u.x) * (B.x - A.x) + (nx[1] - u.y) * (B.y - A.y) >= 0,
    sg = fwd ? 1 : -1;
  return {
    x: A.x + (B.x - A.x) * t - 0.5,
    y: A.y + (B.y - A.y) * t - 0.5,
    hd: Math.atan2((ta[1] + (tb[1] - ta[1]) * t) * sg, (ta[0] + (tb[0] - ta[0]) * t) * sg),
  };
}
