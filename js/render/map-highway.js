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
    L.push(out);
  }
  HWCRV = { src: ROUTES, L };
  return L;
}
/** 高速公路：沿平滑中心線一次畫成連續曲線（路面、護欄、中央分隔帶、車道線、橋墩陰影、匝道） */
function hwPass(c, x0, x1, y0, y1) {
  const sty2 = (g) =>
    g === RGK.EXP
      ? { w: 0.78, col: '#5d5a66' }
      : g === RGK.HWG
        ? { w: 0.92, col: '#615a4b' }
        : { w: 0.92, col: '#6b6454' };
  const runs = [];
  for (const P of hwCurves()) {
    let cur = null;
    for (let i = 0; i < P.length; i++) {
      const p = P[i],
        vis = p.x >= x0 - 2 && p.x <= x1 + 3 && p.y >= y0 - 2 && p.y <= y1 + 3;
      if (cur && (!vis || p.g !== cur.g)) {
        cur.p.push(p); // 多接一點，段落之間不留縫
        cur = null;
      }
      if (vis && !cur) runs.push((cur = { g: p.g, p: i ? [P[i - 1]] : [], all: P }));
      if (vis && cur) cur.p.push(p);
    }
  }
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
    // 匝道：從國道外側弧線下到橫交道路
    if (c >= 5)
      for (const r of R)
        for (let i = 1; i < r.p.length - 1; i++) {
          const q = r.p[i];
          if (RD[q.k] !== 7) continue;
          const a = r.p[i - 1],
            b = r.p[i + 1],
            l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
            tx = (b.x - a.x) / l,
            ty = (b.y - a.y) / l,
            w = sty2(r.g).w;
          for (const [col, lw] of /** @type {[string, number][]} */ ([
            ['rgba(0,0,0,.35)', 0.34],
            ['#676050', 0.26],
          ])) {
            ctx.strokeStyle = col;
            ctx.lineWidth = Math.max(1, c * lw);
            for (const sd of [-1, 1])
              for (const f of [-1, 1]) {
                const at = (u, v) => [(q.x + tx * u * f - ty * v * sd) * c, (q.y + ty * u * f + tx * v * sd) * c],
                  A = at(2.6, w * 0.34),
                  B = at(1.1, w * 0.72),
                  D = at(0, 1.05);
                if (lmkAt(Math.floor(D[0] / c), Math.floor(D[1] / c))) continue; // 那一側是園區，沒有路可以接
                ctx.beginPath();
                ctx.moveTo(A[0], A[1]);
                ctx.quadraticCurveTo(B[0], B[1], D[0], D[1]);
                ctx.stroke();
              }
          }
        }
    if (pass && c >= 6)
      for (const r of R) {
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.lineWidth = c * sty2(r.g).w;
        line(r.p, 0, c * 0.14, c * 0.16);
      }
    for (const r of R) {
      ctx.strokeStyle = sty2(r.g).col;
      ctx.lineWidth = Math.max(1.6, c * sty2(r.g).w);
      line(r.p, 0, 0, 0);
    }
    if (c < 10) continue;
    for (const r of R) {
      const w = sty2(r.g).w;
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
