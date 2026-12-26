// 指揮車與後勤車的車頂
'use strict';
/** 指揮車（41、指） @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckCommand(k, g, u, T, L, W) {
  const { R, bl, c, hw, look, lv, satcom, x0, reflect, rollups, silver } = k;
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.1);
  R(x0 + bl * 0.08, -hw * 0.62, bl * 0.78, W * 0.62, lv >= 3 ? 'rgba(15,23,42,.36)' : 'rgba(0,0,0,.2)');
  if (c === '指') {
    rollups(3);
    silver();
    R(x0 + bl * 0.08, -hw * 0.58, bl * 0.78, W * 0.58, lv >= 3 ? 'rgba(30,41,59,.45)' : 'rgba(15,23,42,.28)');
  }
  // 車頂行李架，或車尾一個工具箱
  if (look.kit === 1) for (const y of [-0.345, 0.315]) R(x0 + bl * 0.1, W * y, bl * 0.74, W * 0.03, '#94a3b8');
  else if (look.kit === 2) tacLookBoxes(k, x0 + bl * 0.05, x0 + bl * 0.16, -W * 0.2, W * 0.4, 1);
  g.strokeStyle = '#d4d8dc';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x0 + bl * 0.2, -hw * 0.4);
  g.lineTo(x0 + bl * 0.2, -hw * 0.4 - W * 0.3);
  g.moveTo(x0 + bl * 0.3, hw * 0.4);
  g.lineTo(x0 + bl * 0.3, hw * 0.4 + W * 0.25);
  g.stroke();
  if (satcom) {
    const sx = x0 + bl * 0.24;
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(sx, 0, W * 0.22, 0, TAU);
    g.fill();
    g.strokeStyle = '#0ea5e9';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#cbd5e1';
    g.beginPath();
    g.arc(sx, 0, W * 0.07, 0, TAU);
    g.fill();
  }
  g.fillStyle = lv >= 3 ? '#bef264' : '#f3d34a';
  tacDeckText(
    g,
    c === '指' ? 'MCV' : '指揮',
    x0 + bl * (satcom ? 0.64 : 0.5),
    0,
    Math.max(5.5, W * (c === '指' ? 0.24 : 0.3)),
    g.fillStyle,
  );
}
/** 警備車的舊圖示 @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckUtil(k, g, u, T, L, W) {
  const { R, bl, hw, lv, x0, reflect } = k;
  reflect(-hw + W * 0.03);
  reflect(hw - W * 0.09);
  R(x0 + bl * 0.08, -hw * 0.68, bl * 0.74, W * 0.68, lv >= 3 ? 'rgba(15,23,42,.28)' : 'rgba(0,0,0,.16)');
  g.strokeStyle = lv >= 3 ? 'rgba(226,232,240,.75)' : 'rgba(203,213,225,.55)';
  g.lineWidth = 0.8;
  g.strokeRect(x0 + bl * 0.16, -hw * 0.54, bl * 0.54, W * 0.54);
  R(x0, -hw * 0.66, bl * 0.09, W * 0.66, '#1b2733');
  g.fillStyle = '#f8fafc';
  tacDeckText(g, '警備', x0 + bl * 0.43, 0, Math.max(5.5, W * 0.26), g.fillStyle);
}
/** 四輪驅動皮卡 @param {any} k @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W */
function tacDeckPickup(k, g, u, T, L, W) {
  const { R, bl, cfg, hw, x0, reflect, box, drawWinch } = k;
  reflect(-hw + W * 0.04);
  reflect(hw - W * 0.1);
  const bedL = bl * 0.64;
  R(x0, -hw * 0.76, bedL, W * 0.76, '#22262c');
  g.strokeStyle = 'rgba(255,255,255,.15)';
  g.lineWidth = 0.7;
  g.strokeRect(x0, -hw * 0.76, bedL, W * 0.76);
  R(x0 + bedL - W * 0.12, -hw * 0.76, W * 0.1, W * 0.76, '#525864');
  box(x0 + bedL * 0.12, -hw * 0.62, bedL * 0.36, W * 0.56);
  R(x0 + bedL * 0.55, -hw * 0.55, bedL * 0.28, W * 0.22, '#e9a13b');
  R(x0 + bedL * 0.55, hw * 0.18, bedL * 0.28, W * 0.22, '#5dcaa5');
  drawWinch(!!(cfg && cfg.winch === 'elec'));
}
