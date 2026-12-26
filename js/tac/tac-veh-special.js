// 不是一般車身的載具：消防機器人、救生艇
'use strict';
/** 消防機器人 */
function tacVehRobot(g, V) {
  const { L, R, W, cfg, hl, hw } = V;
  // 消防機器人：履帶＋水砲（不做 Lv.0~Lv.3 底盤差異，僅呈現選配模組細節）
  R(-hl, -hw, L, W * 0.26, '#1f2328');
  R(-hl, hw - W * 0.26, L, W * 0.26, '#1f2328');
  g.strokeStyle = '#4b5058';
  g.lineWidth = 1;
  for (let x = -hl + 2; x < hl; x += 3.5) {
    g.beginPath();
    g.moveTo(x, -hw);
    g.lineTo(x, -hw + W * 0.26);
    g.moveTo(x, hw);
    g.lineTo(x, hw - W * 0.26);
    g.stroke();
  }
  if (cfg && cfg.robofront === 'plow') {
    // 前掛液壓清障推鏟
    R(hl * 0.82, -hw * 0.92, L * 0.16, W * 0.92, '#d97706');
    R(hl * 0.92, -hw * 0.95, L * 0.08, W * 0.95, '#f59e0b');
  }
  R(-hl * 0.8, -hw * 0.5, L * 0.8, W * 0.5, '#c8332c');
  if (cfg && cfg.robofront === 'micro_mist') {
    // 前掛微型水霧排煙風扇
    g.fillStyle = '#0284c7';
    g.beginPath();
    g.arc(hl * 0.58, 0, W * 0.24, 0, TAU);
    g.fill();
    g.strokeStyle = '#bae6fd';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(hl * 0.58, 0, W * 0.16, 0, TAU);
    g.stroke();
  }
  g.fillStyle = '#3a3d44';
  g.beginPath();
  g.arc(0, 0, W * 0.22, 0, TAU);
  g.fill();
  R(0, -W * 0.05, hl * 0.95, W * 0.1, cfg && cfg.robonoz === 'cafs' ? '#38bdf8' : '#c9d0d8');
  if (cfg && cfg.robocomm === 'lidar_hop') {
    // 光達圓頂＋跳頻天線
    g.fillStyle = '#38bdf8';
    g.beginPath();
    g.arc(hl * 0.32, -hw * 0.32, W * 0.09, 0, TAU);
    g.fill();
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-hl * 0.6, hw * 0.34);
    g.lineTo(-hl * 0.92, hw * 0.52);
    g.stroke();
  }
}
/** 救生艇與拖車 */
function tacVehBoat(g, V) {
  const { L, R, W, hl, hw } = V;
  // 救生艇＋拖車（不做 Lv.0~Lv.3 底盤差異）
  R(-hl, -W * 0.06, L * 0.2, W * 0.12, '#3a3d44');
  g.fillStyle = '#ea580c';
  g.beginPath();
  g.moveTo(-hl * 0.6, -hw);
  g.lineTo(hl * 0.5, -hw);
  g.quadraticCurveTo(hl, 0, hl * 0.5, hw);
  g.lineTo(-hl * 0.6, hw);
  g.closePath();
  g.fill();
  g.strokeStyle = '#7c2d12';
  g.lineWidth = W * 0.12;
  g.stroke();
  R(-hl * 0.3, -hw * 0.45, L * 0.35, W * 0.45, '#1e293b');
  R(-hl * 0.62, -W * 0.12, L * 0.06, W * 0.24, '#cbd5e1');
}
