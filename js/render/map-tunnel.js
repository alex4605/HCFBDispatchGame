// 山區隧道俯視：山體裡的走向（淡虛線）與兩端的洞口、引道、擋土牆
'use strict';
/** 各隧道平滑過的中心線（格），換地圖時重算 @type {{ src: any, L: number[][][] }} */
let TUN_LINES = { src: null, L: [] };
/** 一座隧道的中心線：從洞口格的外緣到另一端外緣，轉角收成圓弧 @param {Tunnel} T @returns {number[][]} */
function tunLine(T) {
  const P = [T.mouths[0].a, ...T.cells, T.mouths[1].a],
    mid = (/** @type {number} */ i) => [(P[i][0] + P[i + 1][0]) / 2 + 0.5, (P[i][1] + P[i + 1][1]) / 2 + 0.5],
    out = [mid(0)];
  for (let i = 1; i < P.length - 1; i++) {
    const a = mid(i - 1),
      b = mid(i),
      m = [P[i][0] + 0.5, P[i][1] + 0.5];
    for (let j = 1; j <= 6; j++) {
      const t = j / 6,
        u = 1 - t;
      out.push([0, 1].map((z) => u * u * a[z] + 2 * u * t * m[z] + t * t * b[z]));
    }
  }
  return out;
}
function tunLines() {
  if (TUN_LINES.src !== TUNNELS) TUN_LINES = { src: TUNNELS, L: TUNNELS.map((T) => (T.sea ? [] : tunLine(T))) };
  return TUN_LINES.L;
}
/** 畫在道路之上：過港隧道由 coastWorks 畫 */
function tunnelWorks(c, x0, x1, y0, y1) {
  if (c < 4) return;
  tunLines().forEach((L, i) => {
    if (!L.length || !L.some((p) => p[0] >= x0 - 1 && p[0] <= x1 + 2 && p[1] >= y0 - 1 && p[1] <= y1 + 2)) return;
    const T = TUNNELS[i],
      k = K(T.mouths[0].a[0], T.mouths[0].a[1]),
      w = (c * sty(k).w) / 2;
    tunnelBody(L, c, w);
    tunnelMouth(L[0], T.mouths[0], c, w);
    tunnelMouth(L[L.length - 1], T.mouths[1], c, w);
  });
}
/** 山體裡的走向 */
function tunnelBody(L, c, w) {
  const n = L.length - 1;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const p of L) ctx.lineTo(p[0] * c, p[1] * c);
  ctx.strokeStyle = 'rgba(214,206,180,.1)';
  ctx.lineWidth = w * 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,218,196,.5)';
  ctx.lineWidth = Math.max(1, c * 0.03);
  ctx.setLineDash([c * 0.22, c * 0.16]);
  for (const s of [-w, w]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = L[Math.max(0, i - 1)],
        b = L[Math.min(n, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      ctx.lineTo(L[i][0] * c - ((b[1] - a[1]) / l) * s, L[i][1] * c + ((b[0] - a[0]) / l) * s);
    }
    ctx.stroke();
  }
  ctx.restore();
}
/** 洞口：引道漸暗、兩側擋土牆、洞門與黑色洞口 @param {number[]} p 洞口位置（格） @param {TunMouth} m */
function tunnelMouth(p, m, c, w) {
  ctx.save();
  ctx.translate(p[0] * c, p[1] * c);
  ctx.rotate(Math.atan2(m.a[1] - m.c[1], m.a[0] - m.c[0])); // +x 朝洞外
  const L = c * 0.45,
    g = ctx.createLinearGradient(0, 0, L, 0);
  g.addColorStop(0, 'rgba(0,0,0,.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, -w, L, w * 2);
  // 洞口上方的山坡陰影、洞門、兩側往外張開的擋土牆
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(-c * 0.3, -w * 1.15, c * 0.3, w * 2.3);
  ctx.fillStyle = '#0b0b0a';
  ctx.fillRect(-c * 0.12, -w * 0.92, c * 0.14, w * 1.84);
  ctx.fillStyle = '#a19c8c';
  ctx.fillRect(-c * 0.17, -w * 1.4, c * 0.08, w * 2.8);
  ctx.strokeStyle = '#8e8b80';
  ctx.lineWidth = Math.max(1, c * 0.06);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-c * 0.12, s * w * 1.12);
    ctx.lineTo(c * 0.3, s * w * 1.3);
    ctx.stroke();
  }
  ctx.restore();
}
