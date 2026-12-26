// 大地圖：施工中的新分隊工地，以及災害管理科開著時的候選分隊標記（選中的那個有外框與隊名）
'use strict';

/** 工地：整地、隨進度長高的鷹架樓板、轉動的塔式起重機 */
function newStSiteArt(s, p, c) {
  const x = s.p[0] * c,
    y = s.p[1] * c,
    q = (a, b, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x + a * c, y + b * c, w * c, h * c);
    };
  q(0.03, 0.03, 0.94, 0.94, '#5b4a36');
  q(0.1, 0.12, 0.62, 0.7, '#8d8a81');
  const n = Math.max(1, Math.ceil(p * 6));
  for (let k = 0; k < n; k++) q(0.13, 0.7 - k * 0.1, 0.56, 0.07, k === n - 1 ? '#d6a65c' : '#b9b6ad');
  ctx.strokeStyle = 'rgba(203,213,225,.7)';
  ctx.lineWidth = Math.max(0.7, c * 0.012);
  ctx.beginPath();
  for (let k = 0; k <= 5; k++) {
    ctx.moveTo(x + (0.1 + k * 0.124) * c, y + 0.12 * c);
    ctx.lineTo(x + (0.1 + k * 0.124) * c, y + 0.82 * c);
  }
  ctx.stroke();
  // 圍籬
  for (let k = 0; k < 8; k++) q(0.03 + k * 0.1175, 0.91, 0.1175, 0.05, k % 2 ? '#111' : '#f5b81f');
  // 塔式起重機
  ctx.save();
  ctx.translate(x + 0.83 * c, y + 0.4 * c);
  ctx.rotate(Math.sin((performance.now() / 1000) * 0.25) * 1.1 + Math.PI);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-c * 0.14, -c * 0.018, c * 0.72, c * 0.036);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-c * 0.16, -c * 0.045, c * 0.08, c * 0.09);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-c * 0.045, -c * 0.045, c * 0.09, c * 0.09);
  ctx.restore();
}

/** 標記上方的文字牌 */
function newStTag(s, c, txt, col) {
  const k = Math.max(1, Math.min(1.35, c / 40)),
    cx = (s.p[0] + 0.5) * c,
    y0 = s.p[1] * c - 4;
  ctx.font = '600 ' + 11 * k + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + 10 * k;
  ctx.fillStyle = 'rgba(10,10,9,.85)';
  rr(cx - w / 2, y0 - 16 * k, w, 16 * k, 3);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.fillText(txt, cx, y0 - 8 * k);
}

/** 遠景的工地標記：大小固定，縮到全市也看得到 @param {any} s @param {number} c */
function newStSitePin(s, c) {
  const x = (s.p[0] + 0.5) * c,
    y = (s.p[1] + 0.5) * c;
  ctx.fillStyle = '#b7791f';
  ctx.strokeStyle = '#ffe2a8';
  ctx.lineWidth = 1.5;
  rr(x - 8, y - 8, 16, 16, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('建', x, y + 0.5);
}

/** @param {number} c 每格像素 @param {number} m 標記尺寸上限 @param {boolean} far 遠景 */
function mapNewStDraw(c, m, far) {
  for (const o of stnWips()) {
    const s = SPOT.find((x) => x.n === o.n);
    if (!s) continue;
    if (far) newStSitePin(s, c);
    else newStSiteArt(s, newStProg(o), c);
    if (c >= 12) newStTag(s, c, o.n + '分隊 · 施工中，第 ' + o.due + ' 天完工', '#ffc658');
  }
  if (!newStOpen()) return;
  const on = newStSel(),
    r = Math.max(4, Math.min(9, c * 0.28));
  for (const si of stnCands()) {
    const s = SPOT[si],
      x = (s.p[0] + 0.5) * c,
      y = (s.p[1] + 0.5) * c;
    ctx.fillStyle = si === on ? '#f59e0b' : 'rgba(245,158,11,.55)';
    ctx.strokeStyle = 'rgba(10,10,9,.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (si !== on && c >= 9) newStTag(s, c, s.n, 'rgba(255,214,140,.9)');
  }
  if (on < 0) return;
  // 選中的最後畫，蓋在其他標記上面
  const s = SPOT[on],
    p = (performance.now() / 1400) % 1;
  mapSelBox(c, m, { x0: s.p[0], y0: s.p[1], w: 1, h: 1 }, '#f59e0b', 2);
  ctx.strokeStyle = 'rgba(245,158,11,' + (0.9 * (1 - p)).toFixed(2) + ')';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc((s.p[0] + 0.5) * c, (s.p[1] + 0.5) * c, Math.max(8, c * 0.7) + p * Math.max(16, c * 0.8), 0, TAU);
  ctx.stroke();
  newStTag(s, c, '📍 ' + s.n + '分隊預定地', '#fff');
}

/** 點到候選標記：選那一個；回傳有沒有點到 @param {number} x @param {number} y @param {number} c */
function mapNewStClick(x, y, c) {
  if (!newStOpen()) return false;
  let best = -1,
    bd = Math.max(0.8, 14 / c);
  for (const si of stnCands()) {
    const d = Math.hypot(SPOT[si].p[0] + 0.5 - x, SPOT[si].p[1] + 0.5 - y);
    if (d < bd) {
      bd = d;
      best = si;
    }
  }
  if (best < 0) return false;
  newStPick(SPOT[best].n, true);
  dirty();
  ui();
  return true;
}
