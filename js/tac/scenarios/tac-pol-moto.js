// 警用機車的俯視圖
'use strict';

// 俯視警用速克達（臺灣常見 125cc 白色警用機車，車頭朝 +x）：小輪徑前後輪、前擋板與把手頭燈、平坦腳踏板、
// 長座墊、車身側殼藍色警用飾條、後置警用置物箱與紅藍警示燈桿；所有部件以半寬 hw 為基準置中
function tacRtfMoto(g, len, wid, flash, id) {
  const hl = len / 2,
    hw = wid / 2,
    on = (flash + (id || 0)) % 2;
  const RR = (x0, x1, yh, r, col) => {
    g.fillStyle = col;
    scRR(g, x0, -yh, x1 - x0, yh * 2, Math.min(r, yh));
    g.fill();
  };
  g.fillStyle = 'rgba(0,0,0,.35)';
  scRR(g, -hl * 0.95 + 1.2, -hw * 0.5 + 1.4, len * 0.92, hw, hw * 0.45);
  g.fill();
  // 小輪徑前後輪
  const ty = Math.max(0.8, hw * 0.15);
  RR(hl * 0.62, hl * 0.96, ty, ty, '#0b0f17');
  RR(-hl * 0.94, -hl * 0.6, ty * 1.1, ty, '#0b0f17');
  // 車身側殼（白）＋藍色警用飾條
  RR(-hl * 0.7, hl * 0.05, hw * 0.4, hw * 0.3, '#f8fafc');
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = 0.55;
  scRR(g, -hl * 0.7, -hw * 0.4, hl * 0.75, hw * 0.8, hw * 0.3);
  g.stroke();
  g.fillStyle = '#1d4ed8';
  g.fillRect(-hl * 0.66, -hw * 0.4, hl * 0.66, hw * 0.1);
  g.fillRect(-hl * 0.66, hw * 0.3, hl * 0.66, hw * 0.1);
  // 長座墊
  RR(-hl * 0.62, -hl * 0.02, hw * 0.27, hw * 0.22, '#1e293b');
  g.strokeStyle = 'rgba(255,255,255,.14)';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(-hl * 0.56, 0);
  g.lineTo(-hl * 0.08, 0);
  g.stroke();
  // 平坦腳踏板（防滑紋）
  RR(hl * 0.02, hl * 0.44, hw * 0.32, hw * 0.08, '#334155');
  g.strokeStyle = 'rgba(148,163,184,.45)';
  g.lineWidth = 0.45;
  for (let x = hl * 0.08; x < hl * 0.42; x += hl * 0.08) {
    g.beginPath();
    g.moveTo(x, -hw * 0.26);
    g.lineTo(x, hw * 0.26);
    g.stroke();
  }
  // 前擋板（白＋藍色中線）
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.moveTo(hl * 0.44, -hw * 0.36);
  g.quadraticCurveTo(hl * 0.7, -hw * 0.34, hl * 0.76, 0);
  g.quadraticCurveTo(hl * 0.7, hw * 0.34, hl * 0.44, hw * 0.36);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.5)';
  g.lineWidth = 0.55;
  g.stroke();
  g.fillStyle = '#1d4ed8';
  g.fillRect(hl * 0.5, -hw * 0.06, hl * 0.22, hw * 0.12);
  // 把手、握把、後照鏡與把手頭燈
  g.lineCap = 'round';
  g.strokeStyle = '#94a3b8';
  g.lineWidth = Math.max(0.7, hw * 0.12);
  g.beginPath();
  g.moveTo(hl * 0.52, -hw * 0.76);
  g.lineTo(hl * 0.56, 0);
  g.lineTo(hl * 0.52, hw * 0.76);
  g.stroke();
  g.strokeStyle = '#0f172a';
  g.lineWidth = Math.max(1, hw * 0.18);
  g.beginPath();
  g.moveTo(hl * 0.52, -hw * 0.78);
  g.lineTo(hl * 0.53, -hw * 0.58);
  g.moveTo(hl * 0.52, hw * 0.78);
  g.lineTo(hl * 0.53, hw * 0.58);
  g.stroke();
  g.strokeStyle = '#475569';
  g.lineWidth = Math.max(0.5, hw * 0.07);
  g.beginPath();
  g.moveTo(hl * 0.55, -hw * 0.42);
  g.lineTo(hl * 0.66, -hw * 0.82);
  g.moveTo(hl * 0.55, hw * 0.42);
  g.lineTo(hl * 0.66, hw * 0.82);
  g.stroke();
  g.lineCap = 'butt';
  g.fillStyle = '#334155';
  for (const sy of [-1, 1]) {
    g.beginPath();
    g.ellipse(hl * 0.67, sy * hw * 0.84, Math.max(0.6, hl * 0.04), Math.max(0.7, hw * 0.12), 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#f8fafc';
  scRR(g, hl * 0.5, -hw * 0.24, hl * 0.2, hw * 0.48, hw * 0.12);
  g.fill(); // 把手頭燈罩
  g.fillStyle = '#fef3c7';
  g.beginPath();
  g.ellipse(hl * 0.7, 0, Math.max(0.6, hl * 0.04), Math.max(0.8, hw * 0.14), 0, 0, TAU);
  g.fill();
  // 後置警用置物箱＋紅藍警示燈桿
  RR(-hl * 0.98, -hl * 0.66, hw * 0.38, hw * 0.12, '#f1f5f9');
  g.strokeStyle = 'rgba(15,23,42,.5)';
  g.lineWidth = 0.55;
  scRR(g, -hl * 0.98, -hw * 0.38, hl * 0.32, hw * 0.76, hw * 0.12);
  g.stroke();
  g.fillStyle = '#1d4ed8';
  g.fillRect(-hl * 0.95, -hw * 0.1, hl * 0.26, hw * 0.2);
  if (PARKED) return;
  g.fillStyle = on ? '#ef4444' : '#3f1010';
  g.fillRect(-hl * 0.78, -hw * 0.36, hl * 0.08, hw * 0.32);
  g.fillStyle = on ? '#1e3a8a' : '#3b82f6';
  g.fillRect(-hl * 0.78, hw * 0.04, hl * 0.08, hw * 0.32);
  const glow = (x, y, rad, rgb) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(' + rgb + ',.3)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, TAU);
    g.fill();
  };
  glow(-hl * 0.74, on ? -hw * 0.2 : hw * 0.2, wid * 1.1, on ? '239,68,68' : '59,130,246');
  // 前擋板兩側小型警示燈
  g.fillStyle = on ? '#3b82f6' : '#ef4444';
  g.beginPath();
  g.arc(hl * 0.6, -hw * 0.3, Math.max(0.6, hw * 0.09), 0, TAU);
  g.arc(hl * 0.6, hw * 0.3, Math.max(0.6, hw * 0.09), 0, TAU);
  g.fill();
}
