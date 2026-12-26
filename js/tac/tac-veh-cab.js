// 戰術車輛俯視圖：車身輪廓與駕駛室（救護車短車鼻廂型車、消防車各底盤世代）
'use strict';
/** 救護車：車鼻、前擋、駕駛室與醫療艙高頂 */
function tacVehAmbCab(g, u, V) {
  const { L, R, W, body, cabX, hl, hw, lv, noseL, vanNw, vanXh, vanXw, wsL } = V;
  // 救護車外型輪廓（車鼻收窄圓弧）
  const vanPath = () => {
    const rr = W * (lv === 0 ? 0.06 : 0.1);
    g.beginPath();
    g.moveTo(-hl + rr, -hw);
    g.lineTo(vanXh - noseL * 0.2, -hw);
    g.bezierCurveTo(vanXh + noseL * 0.5, -hw, hl, -hw * (vanNw + 0.3), hl, -hw * vanNw);
    g.lineTo(hl, hw * vanNw);
    g.bezierCurveTo(hl, hw * (vanNw + 0.3), vanXh + noseL * 0.5, hw, vanXh - noseL * 0.2, hw);
    g.lineTo(-hl + rr, hw);
    g.quadraticCurveTo(-hl, hw, -hl, hw - rr);
    g.lineTo(-hl, -hw + rr);
    g.quadraticCurveTo(-hl, -hw, -hl + rr, -hw);
    g.closePath();
  };
  // 車身＋車鼻
  g.fillStyle = body;
  vanPath();
  g.fill();
  g.strokeStyle = lv >= 3 ? 'rgba(15,23,42,.55)' : 'rgba(0,0,0,.42)';
  g.lineWidth = lv >= 3 ? 0.95 : 0.8;
  g.stroke();
  g.save();
  vanPath();
  g.clip();
  // 引擎蓋陰影漸層（往前收斜）＋壓線
  const hg = g.createLinearGradient(vanXh, 0, hl, 0);
  hg.addColorStop(0, 'rgba(15,23,42,.03)');
  hg.addColorStop(1, 'rgba(15,23,42,.2)');
  g.fillStyle = hg;
  g.fillRect(vanXh, -hw, noseL + 1, W);
  g.strokeStyle = 'rgba(100,116,139,.4)';
  g.lineWidth = 0.6;
  g.beginPath();
  for (const sy of [-1, 1]) {
    g.moveTo(vanXh + noseL * 0.12, sy * hw * 0.42);
    g.lineTo(hl - noseL * 0.22, sy * hw * 0.3);
  }
  g.stroke();
  // Lv.3 引擎蓋上的 119（從車前方看是正的）
  const n119 = Math.min(noseL * 0.74, W * 0.34);
  if (lv >= 3 && n119 >= 3.5) {
    g.save();
    g.translate(vanXh + noseL * 0.4, 0);
    g.rotate(-Math.PI / 2);
    g.fillStyle = u.code === '99' ? '#0f766e' : '#dc2626';
    g.font = '900 ' + n119.toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('119', 0, 0);
    g.restore();
  }
  // 水箱罩與車標
  const grW = Math.max(1, noseL * 0.09);
  R(hl - grW, -hw * vanNw * 0.6, grW, hw * vanNw * 1.2, lv === 0 ? '#3a3e44' : '#1f2937');
  if (lv >= 1) R(hl - grW * 1.6, -W * 0.04, grW * 0.7, W * 0.08, '#cbd5e1');
  // 頭燈（隨車鼻圓角）
  const hdC = lv >= 3 ? '#e0f2fe' : '#fff7d6';
  for (const sy of [-1, 1]) {
    g.fillStyle = hdC;
    g.beginPath();
    g.moveTo(hl - 0.4, sy * hw * vanNw * 0.66);
    g.lineTo(hl - 0.4, sy * hw * (vanNw + 0.04));
    g.lineTo(hl - noseL * 0.3, sy * hw * (vanNw + 0.26));
    g.lineTo(hl - noseL * 0.34, sy * hw * (vanNw + 0.12));
    g.closePath();
    g.fill();
  }
  g.restore();
  // 前擋風玻璃（往後收寬的梯形）
  g.fillStyle = lv === 0 ? '#24303c' : lv >= 3 ? '#0f1a28' : '#1b2733';
  g.beginPath();
  g.moveTo(vanXh, -hw * 0.8);
  g.lineTo(vanXh, hw * 0.8);
  g.lineTo(vanXw, hw * 0.9);
  g.lineTo(vanXw, -hw * 0.9);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(191,219,254,.3)';
  g.fillRect(vanXw + wsL * 0.3, -hw * 0.62, wsL * 0.22, W * 0.3);
  // 駕駛室車頂＋側窗
  const cabCol = lv === 0 ? '#c7c3b7' : lv === 1 ? '#e7e7e0' : lv === 2 ? '#eef2f6' : '#f8fafc';
  g.fillStyle = cabCol;
  scRR(g, cabX, -hw * 0.9, vanXw - cabX, hw * 1.8, W * 0.06);
  g.fill();
  R(cabX + (vanXw - cabX) * 0.15, -hw, (vanXw - cabX) * 0.7, W * 0.05, 'rgba(15,23,42,.45)');
  R(cabX + (vanXw - cabX) * 0.15, hw - W * 0.05, (vanXw - cabX) * 0.7, W * 0.05, 'rgba(15,23,42,.45)');
  // Lv.2～3 醫療艙高頂（FRP 加高車頂）
  if (lv >= 2) {
    g.fillStyle = lv >= 3 ? '#ffffff' : '#f8fafc';
    scRR(g, -hl + 1, -hw * 0.9, cabX + (vanXw - cabX) * 0.2 + hl - 1, hw * 1.8, W * (lv >= 3 ? 0.2 : 0.12));
    g.fill();
    g.strokeStyle = 'rgba(100,116,139,.5)';
    g.lineWidth = 0.7;
    g.stroke();
  }
  // 後照鏡
  for (const sy of [-1, 1]) R(vanXw + wsL * 0.05, sy < 0 ? -hw - W * 0.13 : hw, W * 0.13, W * 0.13, '#1f2937');
  if (lv === 0) {
    g.fillStyle = 'rgba(60,40,30,.22)';
    for (const [fx, fy, fw] of [
      [0.18, -0.7, 0.12],
      [0.5, 0.48, 0.16],
    ])
      g.fillRect(-hl + L * fx, hw * fy, L * fw, W * 0.08);
  }
}
/** 消防車、巴士與機場車：車身主體與駕駛艙 */
function tacVehCab(g, V) {
  const { L, R, W, body, cabL, cabR, cabX, hl, hw, lbX, lv, redD, st, white } = V;
  // 車身主體
  g.fillStyle = body;
  scRR(g, -hl, -hw, L, W, cabR);
  g.fill();
  g.strokeStyle = lv >= 3 ? 'rgba(15,23,42,.55)' : 'rgba(0,0,0,.42)';
  g.lineWidth = lv >= 3 ? 0.95 : 0.8;
  g.stroke();
  // 駕駛艙（Lv.0 方正舊車頭 → Lv.1 標準 → Lv.2 雙色流線強化 → Lv.3 高頂流線＋立體導流脊＋大面積全景前擋）
  const cabCol = white
    ? lv === 0
      ? '#c7c3b7'
      : lv === 1
        ? '#e7e7e0'
        : lv === 2
          ? '#eef2f6'
          : '#f8fafc'
    : st === 'arff'
      ? lv === 0
        ? '#96863d'
        : lv >= 3
          ? '#a3e635'
          : '#c8b030'
      : redD;
  g.fillStyle = cabCol;
  scRR(g, cabX, -hw + 1, cabL - 1, W - 2, cabR * 0.85);
  g.fill();
  if (lv === 0) {
    g.fillStyle = '#24303c';
    g.fillRect(hl - cabL * 0.24, -hw * 0.74, cabL * 0.18, W * 0.74);
    R(cabX + cabL * 0.12, -hw * 0.68, cabL * 0.46, W * 0.68, 'rgba(0,0,0,.11)');
    R(hl - cabL * 0.4, -hw - W * 0.08, W * 0.12, W * 0.1, '#3a3e44');
    R(hl - cabL * 0.4, hw - W * 0.02, W * 0.12, W * 0.1, '#3a3e44');
    // 舊車漆面褪色與擦痕
    g.fillStyle = 'rgba(60,40,30,.22)';
    for (const [fx, fy, fw] of [
      [0.18, -0.7, 0.12],
      [0.5, 0.48, 0.16],
      [0.78, -0.2, 0.1],
    ])
      g.fillRect(-hl + L * fx, hw * fy, L * fw, W * 0.08);
  } else if (lv === 1) {
    g.fillStyle = '#1b2733';
    g.beginPath();
    g.moveTo(hl - cabL * 0.28, -hw * 0.82);
    g.lineTo(hl - 1.2, -hw * 0.7);
    g.lineTo(hl - 1.2, hw * 0.7);
    g.lineTo(hl - cabL * 0.28, hw * 0.82);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(180,210,235,.25)';
    g.fillRect(hl - cabL * 0.26, -hw * 0.6, cabL * 0.08, W * 0.3);
    R(hl - cabL * 0.4, -hw - W * 0.1, W * 0.14, W * 0.12, '#2a2f36');
    R(hl - cabL * 0.4, hw - W * 0.02, W * 0.14, W * 0.12, '#2a2f36');
  } else if (lv === 2) {
    g.fillStyle = '#162230';
    g.beginPath();
    g.moveTo(hl - cabL * 0.34, -hw * 0.85);
    g.lineTo(hl - 1, -hw * 0.7);
    g.lineTo(hl - 1, hw * 0.7);
    g.lineTo(hl - cabL * 0.34, hw * 0.85);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(186,230,253,.3)';
    g.fillRect(hl - cabL * 0.3, -hw * 0.64, cabL * 0.09, W * 0.36);
    R(cabX + cabL * 0.06, -hw * 0.62, cabL * 0.44, W * 0.08, white ? 'rgba(30,64,175,.28)' : 'rgba(255,255,255,.2)');
    R(cabX + cabL * 0.06, hw * 0.54, cabL * 0.44, W * 0.08, white ? 'rgba(30,64,175,.28)' : 'rgba(255,255,255,.2)');
    if (!white) R(lbX - cabL * 0.12, -hw + 1.2, Math.max(1, cabL * 0.06), W - 2.4, 'rgba(255,255,255,.5)'); // 電控世代車頂白色識別橫帶
    R(hl - cabL * 0.42, -hw - W * 0.12, W * 0.16, W * 0.13, '#1f2937');
    R(hl - cabL * 0.42, hw - W * 0.01, W * 0.16, W * 0.13, '#1f2937');
  } else {
    g.fillStyle = white ? '#e2e8f0' : st === 'arff' ? '#84cc16' : '#b91c1c';
    const podW = Math.max(cabL * 0.2, lbX - cabL * 0.05 - (cabX + cabL * 0.06));
    scRR(g, cabX + cabL * 0.06, -hw * 0.76, podW, W * 0.76, cabR * 0.65);
    g.fill();
    g.strokeStyle = white ? 'rgba(100,116,139,.45)' : 'rgba(254,202,202,.42)';
    g.lineWidth = 0.8;
    g.stroke();
    R(cabX + cabL * 0.12, -hw * 0.46, podW - cabL * 0.12, W * 0.06, 'rgba(255,255,255,.35)');
    R(cabX + cabL * 0.12, hw * 0.4, podW - cabL * 0.12, W * 0.06, 'rgba(255,255,255,.35)');
    // 高頂四角 LED 照明燈
    for (const fy of [-hw * 0.62, hw * 0.62 - W * 0.1])
      R(cabX + cabL * 0.1, fy, Math.max(1, W * 0.08), Math.max(1, W * 0.1), '#f8fafc');
    g.fillStyle = '#0f1a28';
    g.beginPath();
    g.moveTo(hl - cabL * 0.38, -hw * 0.88);
    g.quadraticCurveTo(hl - 0.6, -hw * 0.74, hl - 0.8, -hw * 0.58);
    g.lineTo(hl - 0.8, hw * 0.58);
    g.quadraticCurveTo(hl - 0.6, hw * 0.74, hl - cabL * 0.38, hw * 0.88);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(191,219,254,.36)';
    g.fillRect(hl - cabL * 0.33, -hw * 0.68, cabL * 0.09, W * 0.42);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(hl - cabL * 0.2, -hw * 0.6, cabL * 0.04, W * 0.26);
    R(hl - cabL * 0.44, -hw - W * 0.14, W * 0.18, W * 0.14, '#111827');
    R(hl - cabL * 0.44, hw, W * 0.18, W * 0.14, '#111827');
    R(hl - cabL * 0.4, -hw - W * 0.13, W * 0.1, W * 0.04, '#94a3b8');
    R(hl - cabL * 0.4, hw + W * 0.09, W * 0.1, W * 0.04, '#94a3b8');
  }
}
