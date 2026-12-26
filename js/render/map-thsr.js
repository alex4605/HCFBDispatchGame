// 高架高鐵俯視圖：THSR 是高鐵經過的格子（由高鐵站往北到地圖邊緣，途中每 9 格往西偏一格）。
// 畫面上不照格子折線畫，而是把橫移平均分攤在前後約 9 格，成為和緩的曲線（高鐵轉彎半徑很大），
// 整條高架橋一次描成連續路徑：陰影 → 橋面與護欄 → 雙線無道碴軌道（沿曲線法向偏移）→ 電車線桿
'use strict';
const THSR_SMOOTH = 4; // 平滑半徑（格）：橫移一格分攤在前後各 4 格
/** 月台中間離車站西緣幾格（車站俯視圖見 world/lmk-sights.js 的 hsr） */
const THSR_PLAT = 0.825;
/** 平滑後的中心線（格座標，含延伸出地圖邊緣的一點）；THSR 重建時重算 */
let THSR_LINE = null,
  THSR_SRC = null;
function thsrLine() {
  if (THSR_SRC === THSR && THSR_LINE) return THSR_LINE;
  THSR_SRC = THSR;
  const n = THSR.length,
    out = [];
  for (let i = 0; i < n; i++) {
    let sx = 0,
      k = 0;
    for (let j = i - THSR_SMOOTH; j <= i + THSR_SMOOTH; j++) {
      sx += THSR[Math.max(0, Math.min(n - 1, j))][0];
      k++;
    }
    out.push([sx / k + 0.5, THSR[i][1] + 0.5]);
  }
  if (n) {
    // 接進車站的一段對準月台中間，往北 10 格內漸漸回到原路線
    const h = LMK.find((m) => m.k === 'hsr'),
      dx = h ? h.x0 + THSR_PLAT - out[0][0] : 0;
    for (let i = 0; i < Math.min(10, n); i++) {
      const u = Math.max(0, (i - 1) / 9);
      out[i][0] += dx * (1 - u * u * (3 - 2 * u));
    }
    // 起點接進高鐵站、終點延伸出地圖邊緣，不留斷頭
    out.unshift([out[0][0], out[0][1] + 0.6]);
    const L = out[out.length - 1];
    out.push([L[0], L[1] - 1.5]);
  }
  THSR_LINE = out;
  return out;
}
// 各點的單位法向量（以前後點的切線求得）
function thsrNormals(P) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)];
    const tx = b[0] - a[0],
      ty = b[1] - a[1],
      d = Math.hypot(tx, ty) || 1;
    return [-ty / d, tx / d];
  });
}
function thsrStroke(P, Nm, off, c, dx, dy) {
  ctx.beginPath();
  for (let i = 0; i < P.length; i++) {
    const x = (P[i][0] + Nm[i][0] * off) * c + dx,
      y = (P[i][1] + Nm[i][1] * off) * c + dy;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
}
function drawTHSR(c, x0, x1, y0, y1) {
  if (!THSR.length) return;
  const all = thsrLine();
  // 只取畫面附近的一段（前後多留兩點讓曲線連續）
  let a = -1,
    b = -1;
  for (let i = 0; i < all.length; i++) {
    const [x, y] = all[i];
    if (x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2) {
      if (a < 0) a = i;
      b = i;
    }
  }
  if (a < 0) return;
  const P = all.slice(Math.max(0, a - 2), Math.min(all.length, b + 3));
  const Nm = thsrNormals(P);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  // 陰影（高架落在地面）
  ctx.strokeStyle = 'rgba(20,20,18,.42)';
  ctx.lineWidth = Math.max(2, c * 0.36);
  thsrStroke(P, Nm, 0, c, c * 0.07, c * 0.07);
  // 橋面：外側護欄較深、內側橋面較淺
  ctx.strokeStyle = '#85857f';
  ctx.lineWidth = Math.max(1.5, c * 0.3);
  thsrStroke(P, Nm, 0, c, 0, 0);
  if (c >= 6) {
    ctx.strokeStyle = '#a2a29b';
    ctx.lineWidth = c * 0.25;
    thsrStroke(P, Nm, 0, c, 0, 0);
  }
  if (c >= 14) {
    // 雙線：每線一條混凝土軌道版與兩條鋼軌，沿曲線法向偏移
    for (const tr of [-0.065, 0.065]) {
      ctx.strokeStyle = 'rgba(92,92,88,.85)';
      ctx.lineWidth = c * 0.05;
      thsrStroke(P, Nm, tr, c, 0, 0);
      ctx.strokeStyle = 'rgba(40,40,38,.9)';
      ctx.lineWidth = Math.max(0.8, c * 0.008);
      for (const r of [-0.016, 0.016]) thsrStroke(P, Nm, tr + r, c, 0, 0);
    }
  }
  if (c >= 22) {
    // 電車線桿：沿弧長約每 1.25 格，兩側護欄各一支，桿間橫樑跨過雙線
    ctx.strokeStyle = 'rgba(55,55,52,.9)';
    ctx.fillStyle = '#4a4a46';
    ctx.lineWidth = Math.max(0.8, c * 0.012);
    let acc = 0.6;
    for (let i = 1; i < P.length; i++) {
      const sx = P[i][0] - P[i - 1][0],
        sy = P[i][1] - P[i - 1][1],
        seg = Math.hypot(sx, sy);
      acc += seg;
      while (acc >= 1.25) {
        acc -= 1.25;
        const t = 1 - acc / seg,
          px = P[i - 1][0] + sx * t,
          py = P[i - 1][1] + sy * t,
          nx = Nm[i][0],
          ny = Nm[i][1];
        const ax = (px - nx * 0.135) * c,
          ay = (py - ny * 0.135) * c,
          bx = (px + nx * 0.135) * c,
          by = (py + ny * 0.135) * c;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        const r = c * 0.018;
        ctx.fillRect(ax - r, ay - r, r * 2, r * 2);
        ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      }
    }
  }
  ctx.restore();
}
