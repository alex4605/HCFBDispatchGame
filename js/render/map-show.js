// 演唱會的地圖畫面：進出場人潮、舞台燈光與螢光棒、場館上方的字卡；只讀狀態，用 S.t 換算位置
'use strict';

/** 人潮點數，依等級 */
const SHOW_CROWD = [70, 150, 280];
const SHOW_GLOW = ['255,90,170', '90,170,255', '190,120,255', '255,190,90'];
/** 進行中的場次與場館（沒有就是 null） @returns {{ x: any, m: any, ph: number, f: number } | null} */
function showNow() {
  const x = S.show && S.show.next,
    ph = showPhase(x),
    m = ph >= 0 && ph < 3 ? showVenue(x) : null;
  return m ? { x, m, ph, f: (S.t - x.live.t[ph]) / Math.max(1, x.live.t[ph + 1] - x.live.t[ph]) } : null;
}
/** 場館外圍的人潮：進場往內走，散場往外散，演出中只剩少數人 @param {number} c @param {any} q */
function showCrowd(c, q) {
  const { x, m, ph, f } = q,
    all = SHOW_CROWD[x.lv],
    n = Math.round(all * (ph === 0 ? 0.35 + 0.65 * f : ph === 1 ? 0.18 : f < 0.75 ? 1 : (1 - f) * 4)),
    near = mapLod(c) === 2,
    cx = (m.x0 + m.w / 2) * c,
    cy = (m.y0 + m.h / 2) * c,
    rx = m.w * 0.5 * c,
    ry = m.h * 0.5 * c,
    R = near ? Math.max(2.3, c * 0.03) : Math.max(1, Math.min(1.9, c * 0.035));
  for (let i = 0; i < n; i++) {
    const a = hsh(i, 41) * TAU,
      sp = 0.02 + hsh(i, 42) * 0.02,
      u = (S.t * sp + hsh(i, 43)) % 1,
      // 1.0 是場館邊緣；散場走得比較遠
      r = ph === 0 ? 1.34 - 0.42 * u : ph === 1 ? 1.02 + 0.12 * hsh(i, 44) : 0.92 + 0.6 * u,
      w = a + Math.sin(S.t * 0.3 + i) * 0.02,
      px = cx + Math.cos(w) * rx * r,
      py = cy + Math.sin(w) * ry * r;
    if (near) {
      const dir = Math.atan2(Math.sin(w) * ry, Math.cos(w) * rx) + (ph === 2 ? 0 : Math.PI),
        k = i % 24;
      civStamp(ctx, 'show' + k, px, py, dir, R, () => ({ seed: 700 + k * 13 }));
    } else {
      ctx.fillStyle = ['#e8d9bd', '#9fc3e6', '#e6a3a0', '#cfcfc8'][i % 4];
      ctx.fillRect(px - R / 2, py - R / 2, R, R);
    }
  }
}
/** 舞台燈光：露天場館有舞台、光束與觀眾席的螢光棒；室內場館是外牆投光 @param {number} c @param {any} q */
function showStage(c, q) {
  const { x, m, ph } = q,
    nf = dayNF(),
    cx = (m.x0 + m.w / 2) * c,
    cy = (m.y0 + m.h / 2) * c,
    T = S.t,
    on = ph === 1 ? 1 : 0.45,
    open = m.k === 'stad',
    u = m.w * c;
  if (open) {
    // 舞台搭在球場左側
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(cx - u * 0.2, cy - u * 0.09, u * 0.07, u * 0.18);
    ctx.fillStyle = ph === 1 ? 'rgb(' + SHOW_GLOW[Math.floor(T * 1.5) % 4] + ')' : '#3c4654';
    ctx.fillRect(cx - u * 0.2, cy - u * 0.075, u * 0.015, u * 0.15);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + T * 0.15,
      gx = open ? cx - u * 0.1 : cx + Math.cos(a) * u * 0.3,
      gy = open ? cy + (i - 1.5) * u * 0.08 : cy + Math.sin(a) * m.h * c * 0.28;
    ctx.globalAlpha = on * (0.16 + 0.5 * nf) * (0.7 + 0.3 * Math.sin(T * 3 + i * 1.7));
    skyPut(ctx, skySpr(SHOW_GLOW[i], 0.7), gx, gy, u * (open ? 0.24 : 0.28));
  }
  if (open && ph === 1) {
    // 掃動的光束
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.2 + Math.sin(T * 0.9 + i * 1.3) * 0.28,
        x0 = cx - u * 0.15,
        y0 = cy + (i - 2.5) * u * 0.028,
        len = u * 0.46,
        g = ctx.createLinearGradient(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len);
      g.addColorStop(0, 'rgba(' + SHOW_GLOW[i % 4] + ',.75)');
      g.addColorStop(1, 'rgba(' + SHOW_GLOW[i % 4] + ',0)');
      ctx.globalAlpha = 0.25 + 0.75 * nf;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(a - 0.045) * len, y0 + Math.sin(a - 0.045) * len);
      ctx.lineTo(x0 + Math.cos(a + 0.045) * len, y0 + Math.sin(a + 0.045) * len);
      ctx.fill();
    }
    // 看台與搖滾區的螢光棒
    const n = [0, 420, 760][x.lv],
      d = Math.max(1, Math.min(3.2, c * 0.028));
    for (let i = 0; i < n; i++) {
      const a = hsh(i, 51) * TAU,
        r = i % 3 ? 0.29 + hsh(i, 52) * 0.06 : hsh(i, 52) * 0.13,
        px = cx + Math.cos(a) * u * r + (i % 3 ? 0 : u * 0.05) + Math.sin(T * 4 + i) * d * 0.5,
        py = cy + Math.sin(a) * (i % 3 ? m.h * c : u) * r;
      ctx.globalAlpha = (0.4 + 0.6 * nf) * (0.6 + 0.45 * Math.sin(T * 5 + i * 0.7));
      ctx.fillStyle = 'rgb(' + SHOW_GLOW[(i + Math.floor(T * 0.25)) % 4] + ')';
      ctx.fillRect(px - d / 2, py - d / 2, d, d);
    }
  }
  ctx.restore();
}
/** 大地圖圖層 @param {number} c @param {number} x0 @param {number} x1 @param {number} y0 @param {number} y1 */
function mapShowDraw(c, x0, x1, y0, y1) {
  const q = showNow();
  if (!q || q.m.x0 > x1 + 2 || q.m.x0 + q.m.w < x0 - 2 || q.m.y0 > y1 + 2 || q.m.y0 + q.m.h < y0 - 2) return;
  showStage(c, q);
  showCrowd(c, q);
}
/** 場館上方的字卡 @param {number} c */
function mapShowTag(c) {
  const q = showNow();
  if (!q) return;
  // 放在場館名牌上面
  const at = { p: [q.m.x0 + q.m.w / 2 - 0.5, q.m.y0 - 14 / c] };
  newStTag(at, c, '🎤 ' + SHOW_LV[q.x.lv].n + '演唱會 ' + SHOW_PH_N[q.ph], '#f3b6dc');
}
