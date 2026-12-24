// 地面道路轉彎的曲線：單一轉角是圓弧，連續錯開的彎（斜向道路、車道平移）在格界上沿斜向相接，整條沒有折角
'use strict';
/** @typedef {{ d: number[], p: number[][], h: (c: number) => number[] }} RoadTurn d：兩個連線方向；p：曲線取樣點 [x, y, 法線x, 法線y]，格中心為原點、單位為格；h：兩端半寬（像素） */
/** 這一格若是單純的兩向轉角就回傳連線方向，否則 null @returns {number[] | null} */
function turnLinks(x, y) {
  const ds = roadLinks(x, y);
  if (!isTurn(ds)) return null;
  // 對角格也是道路（兩條路相鄰）時不是單純轉角
  const a = x + DIR[ds[0]][0] + DIR[ds[1]][0],
    b = y + DIR[ds[0]][1] + DIR[ds[1]][1];
  return a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b)) ? null : ds;
}
/** 轉角在 ds[j] 那一側格界的切線（朝外）：隔壁是反向的彎時取斜向，其餘與直段一致 */
function turnTan(x, y, ds, j) {
  const d = DIR[ds[j]],
    o = DIR[ds[1 - j]],
    nd = turnLinks(x + d[0], y + d[1]);
  if (nd) {
    const q = DIR[nd.find((i) => i !== (ds[j] ^ 1)) ?? ds[j]];
    if (q[0] === -o[0] && q[1] === -o[1]) return [(d[0] - o[0]) * Math.SQRT1_2, (d[1] - o[1]) * Math.SQRT1_2];
  }
  return d;
}
/** 轉角曲線 @param {number[]} ds 兩個連線方向 @returns {RoadTurn} */
function roadTurn(x, y, k, ds) {
  const A = DIR[ds[0]],
    B = DIR[ds[1]],
    ta = turnTan(x, y, ds, 0),
    tb = turnTan(x, y, ds, 1),
    q = 0.276, // 控制點離格界的距離：兩端都是直段時剛好是四分之一圓
    P = [
      [A[0] / 2, A[1] / 2],
      [A[0] / 2 - ta[0] * q, A[1] / 2 - ta[1] * q],
      [B[0] / 2 - tb[0] * q, B[1] / 2 - tb[1] * q],
      [B[0] / 2, B[1] / 2],
    ],
    p = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      u = 1 - t,
      f = (/** @type {number} */ e) =>
        u * u * u * P[0][e] + 3 * u * u * t * P[1][e] + 3 * u * t * t * P[2][e] + t * t * t * P[3][e],
      g = (/** @type {number} */ e) =>
        u * u * (P[1][e] - P[0][e]) + 2 * u * t * (P[2][e] - P[1][e]) + t * t * (P[3][e] - P[2][e]),
      dx = g(0),
      dy = g(1),
      l = Math.hypot(dx, dy) || 1;
    p.push([f(0), f(1), -dy / l, dx / l]);
  }
  // 往較窄的路收：格界上的寬度取兩邊較小者
  const own = sty(k).w / 2,
    end = (/** @type {number} */ d) => {
      const a = x + DIR[d][0],
        b = y + DIR[d][1];
      return roadLinks(a, b).length > 2 ? own : Math.min(own, sty(K(a, b)).w / 2);
    },
    e0 = end(ds[0]),
    e1 = end(ds[1]);
  return { d: ds, p, h: (c) => [e0 * c, e1 * c] };
}
let TURNS = /** @type {{ src: any, m: Map<number, RoadTurn | null> }} */ ({ src: null, m: new Map() });
/** 這一格的轉角曲線（算過就記住，換一張地圖才重算）；不是單純轉角回傳 null @returns {RoadTurn | null} */
function turnAt(x, y) {
  if (TURNS.src !== ROUTES) TURNS = { src: ROUTES, m: new Map() };
  const k = K(x, y);
  let t = TURNS.m.get(k);
  if (t === undefined) {
    const ds = turnLinks(x, y);
    TURNS.m.set(k, (t = ds ? roadTurn(x, y, k, ds) : null));
  }
  return t;
}
/**
 * 車輛開在平面道路的轉角時，曲線上對應的位置與車頭方向；不在轉角上回傳 null（只供畫面使用）
 * @param {any} u @returns {{x: number, y: number, hd: number} | null}
 */
function turnPose(u) {
  const x = Math.round(u.x),
    y = Math.round(u.y),
    p = u.path;
  if (!p || !p[0] || p[0][2] || x < 0 || y < 0 || x >= N || y >= N || !surf(K(x, y))) return null;
  const tn = turnAt(x, y);
  if (!tn) return null;
  // 往哪一頭開：下一個不在這一格的路徑點
  const q = p[0][0] === x && p[0][1] === y ? p[1] : p[0];
  if (!q) return null;
  const j = tn.d.findIndex((i) => q[0] - x === DIR[i][0] && q[1] - y === DIR[i][1]);
  if (j < 0) return null;
  const ox = u.x - x,
    oy = u.y - y,
    A = DIR[tn.d[0]],
    B = DIR[tn.d[1]],
    a = ox * A[0] + oy * A[1],
    b = ox * B[0] + oy * B[1];
  if (Math.min(a, b) < -0.02 || Math.min(Math.abs(a), Math.abs(b)) > 0.05) return null; // 不在這條路上
  const n = tn.p.length - 1,
    f = Math.max(0, Math.min(1, 0.5 + b - a)) * n,
    i = Math.min(n - 1, Math.floor(f)),
    r = f - i,
    P = tn.p[i],
    Q = tn.p[i + 1],
    m = (/** @type {number} */ e) => P[e] + (Q[e] - P[e]) * r,
    sg = j ? 1 : -1;
  return { x: x + m(0), y: y + m(1), hd: Math.atan2(-m(2) * sg, m(3) * sg) };
}
/** 沿轉角曲線走一條線：off(i 的比例) 為離中線的像素 @param {RoadTurn} tn @param {(t: number) => number} off */
function turnTrace(tn, cx, cy, c, off, back = false) {
  const n = tn.p.length - 1;
  for (let i = 0; i <= n; i++) {
    const j = back ? n - i : i,
      q = tn.p[j],
      o = off(j / n);
    ctx.lineTo(cx + q[0] * c + q[2] * o, cy + q[1] * c + q[3] * o);
  }
}
/** 轉角路面：兩端寬度可以不同 @param {RoadTurn} tn */
function turnSurface(tn, x, y, c) {
  const cx = x * c + c / 2,
    cy = y * c + c / 2,
    [a, b] = tn.h(c),
    w = (/** @type {number} */ t) => a + (b - a) * t;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  turnTrace(tn, cx, cy, c, w);
  turnTrace(tn, cx, cy, c, (t) => -w(t), true);
  ctx.closePath();
  ctx.fill();
  // 描一圈同色細線，蓋住與相鄰格之間的接縫
  ctx.lineWidth = 0.8;
  ctx.stroke();
}
/** 2×2 四格互通的路塊：這一格朝對角 (sx, sy) 的角落是不是也鋪滿路面 */
function roadBlock(x, y, dh, dv) {
  const a = x + DIR[dh][0],
    b = y + DIR[dv][1];
  if (a < 0 || b < 0 || a >= N || b >= N || !surf(K(a, b))) return false;
  return roadLinks(a, y).includes(dv) && roadLinks(x, b).includes(dh);
}
/** 補滿路塊的角落，中間不留洞 @param {number[]} ds */
function roadBlockFill(x, y, c, ds) {
  let any = false;
  for (const dh of ds) {
    if (!DIR[dh][0]) continue;
    for (const dv of ds) {
      if (DIR[dv][0] || !roadBlock(x, y, dh, dv)) continue;
      any = true;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(
        x * c + (DIR[dh][0] > 0 ? c / 2 : 0) - 0.2,
        y * c + (DIR[dv][1] > 0 ? c / 2 : 0) - 0.2,
        c / 2 + 0.4,
        c / 2 + 0.4,
      );
    }
  }
  return any;
}
