// 水源部署圖：道路的轉角與斜路畫成曲線，圖上的水帶、車和護橋跟著同一條曲線走（資料仍照格子記）
'use strict';
/** 水帶離路中央最遠畫到哪裡：資料記 0.32 格，窄路收到路邊 @param {number} w 路面半寬（格） */
const wmHug = (w) => Math.min(1, (w + 0.02) / 0.32);
/**
 * 格座標換成圖上的位置：轉角順著曲線，窄路往路邊收；不在路上的地方原樣傳回
 * @param {number} x @param {number} y
 * @returns {{ x: number, y: number, a: number | null }} a：這裡道路的方向，不在轉角是 null
 */
function wmBend(x, y) {
  const cx = Math.round(x),
    cy = Math.round(y);
  // 國道上的車在停車時就已經跟著曲線挪好了
  if (cls(cx, cy) === 4) return { x, y, a: null };
  const tn = cx >= 0 && cy >= 0 && cx < N && cy < N && surf(K(cx, cy)) ? turnAt(cx, cy) : null;
  if (!tn) {
    const ds = cx >= 0 && cy >= 0 && cx < N && cy < N && surf(K(cx, cy)) ? roadLinks(cx, cy) : [];
    if (!ds.length) return { x, y, a: null };
    const k = wmHug(sty(K(cx, cy)).w / 2);
    if (ds.length !== 2 || isTurn(ds)) return { x: cx + (x - cx) * k, y: cy + (y - cy) * k, a: null };
    return DIR[ds[0]][0] ? { x, y: cy + (y - cy) * k, a: null } : { x: cx + (x - cx) * k, y, a: null };
  }
  const A = DIR[tn.d[0]],
    B = DIR[tn.d[1]],
    a = (x - cx) * A[0] + (y - cy) * A[1],
    b = (x - cx) * B[0] + (y - cy) * B[1],
    l = Math.min(a, b), // 離路中央多遠，往轉角內側為正
    s = l > 0.49 ? 0 : (Math.max(a, b) - l) / (1 - 2 * l),
    n = tn.p.length - 1,
    f = Math.max(0, Math.min(1, 0.5 + (b > a ? s : -s))) * n,
    i = Math.min(n - 1, Math.floor(f)),
    m = (/** @type {number} */ e) => tn.p[i][e] + (tn.p[i + 1][e] - tn.p[i][e]) * (f - i),
    c = tn.p[n >> 1],
    h = tn.h(1),
    o = l * wmHug(h[0] + (h[1] - h[0]) * (f / n)) * (c[2] * (A[0] + B[0]) + c[3] * (A[1] + B[1]) > 0 ? 1 : -1);
  return { x: cx + m(0) + m(2) * o, y: cy + m(1) + m(3) * o, a: Math.atan2(-m(2), m(3)) };
}
/** 把一串格座標的點連成線：經過轉角時補上曲線的點 @param {number[][]} p @returns {number[][]} */
function wmBendLine(p) {
  const o = [];
  p.forEach((q, i) => {
    const r = p[i - 1],
      n = r ? Math.ceil(Math.hypot(q[0] - r[0], q[1] - r[1]) / 0.1) : 1;
    let bent = false;
    for (let j = 1; j <= n; j++) {
      const t = j / n,
        v = r && j < n ? wmBend(r[0] + (q[0] - r[0]) * t, r[1] + (q[1] - r[1]) * t) : wmBend(q[0], q[1]);
      if (v.a !== null || bent || j === n) o.push([v.x, v.y]);
      bent = v.a !== null;
    }
  });
  return o;
}
/** 車在圖上的位置 @param {Incident} inc @param {Unit} u @returns {number[]} */
function wmAt(inc, u) {
  // 照圖移動中的車：畫實際走到哪裡
  if (u.wd && u.wd.own) return [u.x, u.y];
  const p = wmpAt(inc, u),
    go = u.st === 'go' && !wmpOf(inc).cars[u.id] ? turnPose(u) : null,
    v = go || wmBend(p[0], p[1]);
  return [v.x, v.y];
}
/** 護橋的位置與方向也沿著曲線 @param {WaterCross[]} cs */
function wmCrossAt(cs) {
  for (const o of cs)
    for (const v of o.pts) {
      const a = wmBend(v[0] - Math.cos(v[2]) * 0.03, v[1] - Math.sin(v[2]) * 0.03),
        b = wmBend(v[0] + Math.cos(v[2]) * 0.03, v[1] + Math.sin(v[2]) * 0.03);
      [v[0], v[1], v[2]] = [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x)];
    }
  return cs;
}
/** 這一點離水帶多遠（格） @param {WaterMapLine} l @param {number[]} q */
function wmLineDist(l, q) {
  const p = wmBendLine(wmpPts(l));
  return Math.min(
    ...p.map((b, i) => {
      const a = p[Math.max(0, i - 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(a[0] + dx * t - q[0], a[1] + dy * t - q[1]);
    }),
  );
}
