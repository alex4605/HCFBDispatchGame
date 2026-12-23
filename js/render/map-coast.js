// 沿海與水利設施俯視：過港隧道（水面下的虛線與兩端洞口）、水庫大壩、旗洲渡輪航線
'use strict';

function coastWorks(c, x0, x1, y0, y1) {
  if (TUN.length && c >= 4) {
    const a = TUN[0],
      b = TUN[TUN.length - 1];
    if (b[0] >= x0 - 1 && a[0] <= x1 + 1 && a[1] >= y0 - 1 && a[1] <= y1 + 1) {
      const X0 = a[0] * c,
        X1 = (b[0] + 1) * c,
        Y = (a[1] + 0.5) * c,
        w = c * 0.34;
      ctx.fillStyle = 'rgba(120,150,170,.13)';
      ctx.fillRect(X0, Y - w, X1 - X0, w * 2);
      ctx.strokeStyle = 'rgba(200,215,225,.5)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      ctx.setLineDash([c * 0.22, c * 0.16]);
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(X0, Y + s * w);
        ctx.lineTo(X1, Y + s * w);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // 引道與洞口：兩端往下降的路塹、擋土牆、黑色洞口
      for (const [x, s] of [
        [X0, -1],
        [X1, 1],
      ]) {
        const L = c * 0.9;
        const g = ctx.createLinearGradient(x, 0, x + s * L, 0);
        g.addColorStop(0, 'rgba(0,0,0,.75)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(Math.min(x, x + s * L), Y - w * 0.86, L, w * 1.72);
        ctx.fillStyle = '#8e8b80';
        for (const q of [-1, 1]) ctx.fillRect(Math.min(x, x + s * L), Y + q * w - c * 0.035, L, c * 0.07);
        ctx.fillRect(x - c * 0.05, Y - w * 1.25, c * 0.1, w * 2.5);
        ctx.fillStyle = '#0b0b0a';
        ctx.fillRect(x - c * 0.02 + s * c * 0.05, Y - w * 0.8, c * 0.07, w * 1.6);
      }
    }
  }
  if (RESV && RESV.dam.length && c >= 4) {
    const D = RESV.dam,
      x = (D[0][0] + 1) * c,
      ya = Math.min(...D.map((q) => q[1])) * c - c * 0.3,
      yb = (Math.max(...D.map((q) => q[1])) + 1) * c + c * 0.3,
      bow = c * 0.7;
    if (D[0][0] < x0 - 3 || D[0][0] > x1 + 3) return;
    const arc = (dx) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, ya);
      ctx.quadraticCurveTo(x + dx - bow, (ya + yb) / 2, x + dx, yb);
      ctx.stroke();
    };
    // 下游坡面、壩頂道路、壩頂欄杆
    ctx.lineCap = 'round';
    for (const [dx, w, col] of /** @type {[number, number, string][]} */ ([
      [-0.34, 0.8, '#5c594e'],
      [-0.16, 0.5, '#78746a'],
      [0.06, 0.24, '#b4afa2'],
      [0.06, 0.03, '#e9d98a'],
    ])) {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, c * w);
      arc(c * dx);
    }
    ctx.lineCap = 'butt';
    // 溢洪道與下游消能池
    ctx.fillStyle = '#9fb9c4';
    for (let i = 0; i < 3; i++)
      ctx.fillRect(x - bow * 0.5 - c * 0.95, (ya + yb) / 2 + (i - 1) * c * 0.24 - c * 0.07, c * 0.95, c * 0.14);
    ctx.fillStyle = '#17405a';
    ctx.fillRect(x - bow * 0.5 - c * 1.3, (ya + yb) / 2 - c * 0.4, c * 0.4, c * 0.8);
  }
}

/** 渡輪航線與往返的渡輪（只有畫面，時間取自模擬時鐘） */
function ferryDraw(c) {
  const F = LMK.filter((m) => m.k === 'ferry');
  if (F.length < 2 || c < 5) return;
  const quay = (m, o) => {
      const s = Math.sign(o.p[0] - m.p[0]) || 1;
      return [m.x0 + (s > 0 ? m.w + 0.35 : -0.35), m.y0 + m.h / 2];
    },
    a = quay(F[0], F[1]),
    b = quay(F[1], F[0]);
  ctx.save();
  ctx.strokeStyle = 'rgba(225,238,248,.35)';
  ctx.lineWidth = Math.max(1, c * 0.03);
  ctx.setLineDash([c * 0.2, c * 0.2]);
  ctx.beginPath();
  ctx.moveTo(a[0] * c, a[1] * c);
  ctx.lineTo(b[0] * c, b[1] * c);
  ctx.stroke();
  ctx.setLineDash([]);
  if (c >= 10) {
    // 來回一趟 40 秒：兩端各停靠一段時間
    const p = (S.t % 40) / 40,
      q = p < 0.5 ? p * 2 : 2 - p * 2,
      k = Math.max(0, Math.min(1, (q - 0.18) / 0.64)),
      e = k * k * (3 - 2 * k),
      dir = p < 0.5 ? 1 : -1;
    ctx.translate((a[0] + (b[0] - a[0]) * e) * c, (a[1] + (b[1] - a[1]) * e) * c);
    ctx.rotate(Math.atan2((b[1] - a[1]) * dir, (b[0] - a[0]) * dir));
    const L = Math.max(9, c * 0.5),
      w = L * 0.36;
    if (k > 0 && k < 1) {
      ctx.fillStyle = 'rgba(230,240,250,.25)';
      ctx.fillRect(-L * 1.3, -w * 0.3, L * 0.8, w * 0.6);
    }
    ctx.fillStyle = '#ece9df';
    ctx.beginPath();
    ctx.moveTo(-L / 2, -w / 2);
    ctx.lineTo(L * 0.3, -w / 2);
    ctx.lineTo(L / 2, 0);
    ctx.lineTo(L * 0.3, w / 2);
    ctx.lineTo(-L / 2, w / 2);
    ctx.fill();
    ctx.fillStyle = '#3a7a5a';
    ctx.fillRect(-L * 0.38, -w * 0.32, L * 0.5, w * 0.64);
    ctx.fillStyle = '#d86a2c';
    ctx.fillRect(L * 0.16, -w * 0.28, L * 0.1, w * 0.56);
  }
  ctx.restore();
}
