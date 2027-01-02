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
/** 救生艇架在拖車上：牽引桿、鍍鋅車架、輪子與絞盤，艇裡沒有人；下水後只剩空拖車（艇見 tacSquadBoat） @param {any} g @param {any} V @param {boolean} out */
function tacVehBoat(g, V, out) {
  const { L, R, W, cfg, hl, hw } = V;
  g.strokeStyle = '#aab3b9';
  g.lineWidth = Math.max(1, W * 0.07);
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(hl, 0);
    g.lineTo(hl * 0.62, s * hw * 0.5);
    g.lineTo(-hl * 0.86, s * hw * 0.5);
  }
  for (const x of [-0.8, -0.3, 0.2]) {
    g.moveTo(hl * x, -hw * 0.62);
    g.lineTo(hl * x, hw * 0.62);
  }
  g.stroke();
  for (const s of [-1, 1]) {
    R(-hl * 0.42, s * hw * 0.92 - W * 0.09, L * 0.15, W * 0.18, '#111418');
    R(-hl * 0.45, s * hw * 0.84 - W * 0.05, L * 0.18, W * 0.1, '#8d979e');
    R(-hl * 0.92, s * hw * 0.52 - W * 0.05, L * 0.025, W * 0.1, '#d8322a'); // 尾燈
  }
  R(hl * 0.66, -W * 0.07, L * 0.05, W * 0.14, '#3a434b'); // 絞盤
  if (out) return;
  g.save();
  g.translate(-hl * 0.13, 0);
  ribBoat(g, L * 0.76, { dry: 1, jet: cfg && cfg.boatprop === 'jet' ? 1 : 0 });
  g.restore();
}
