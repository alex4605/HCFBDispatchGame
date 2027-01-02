// 軍用越野車的俯視圖
'use strict';

// 國軍越野車（HMMWV）俯視圖（三種差分：open 開頂式、hardtop 典型硬頂式、turret 機槍盾砲塔式）
// 具備車頂機槍盾旋轉警戒動畫、車尾鞭狀天線擺動動畫與微弱琥珀色戰術編隊識別閃燈
function tacHumvee(g, hl, hw, len, wid, T, id, variant, bSide, tier) {
  const v = variant || (tier === 'marine' ? 'turret' : ['open', 'hardtop', 'turret'][(id || 0) % 3]);
  const isRes = tier === 'reserve';
  const clk = T || 0;
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.6, -hl * 0.6], 0.095, 0.105);
  // 前置鋼製防撞桿（Brush Guard）
  g.fillStyle = '#1b2016';
  g.fillRect(hl * 0.96, -hw * 0.84, len * 0.045, wid * 0.84);
  g.strokeStyle = '#333b2a';
  g.lineWidth = 0.7;
  g.strokeRect(hl * 0.96, -hw * 0.84, len * 0.045, wid * 0.84);
  // 寬低車身＋國軍三色迷彩（後備旅略帶沙黃綠）
  const body = isRes ? '#576037' : '#4b5a2e';
  g.fillStyle = body;
  scRR(g, -hl, -hw, len, wid, wid * 0.08);
  g.fill();
  g.save();
  scRR(g, -hl, -hw, len, wid, wid * 0.08);
  g.clip();
  g.fillStyle = isRes ? '#3a4224' : '#2f3a1d';
  for (const [x, y, rx, ry] of [
    [0.6, -0.5, 0.22, 0.3],
    [-0.1, 0.55, 0.3, 0.26],
    [-0.7, -0.4, 0.24, 0.3],
    [0.2, -0.1, 0.12, 0.2],
  ]) {
    g.beginPath();
    g.ellipse(hl * x, hw * y, hl * rx, hw * ry, 0.4, 0, TAU);
    g.fill();
  }
  g.fillStyle = isRes ? '#7d6c45' : '#6b5a3a';
  for (const [x, y, rx, ry] of [
    [0.32, 0.5, 0.14, 0.22],
    [-0.45, 0.2, 0.16, 0.2],
    [0.8, 0.3, 0.1, 0.18],
  ]) {
    g.beginPath();
    g.ellipse(hl * x, hw * y, hl * rx, hw * ry, -0.3, 0, TAU);
    g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.58)';
  g.lineWidth = 0.9;
  scRR(g, -hl, -hw, len, wid, wid * 0.08);
  g.stroke();
  // 水箱護罩七道格柵＋引擎蓋散熱百葉與稜線
  g.fillStyle = '#1c2410';
  for (let k = -3; k <= 3; k++) g.fillRect(hl * 0.91, k * hw * 0.2 - hw * 0.05, hl * 0.06, hw * 0.1);
  g.fillStyle = '#252f16';
  g.fillRect(hl * 0.52, -hw * 0.34, hl * 0.26, wid * 0.34);
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 0.55;
  for (let x = hl * 0.56; x <= hl * 0.74; x += hl * 0.06) {
    g.beginPath();
    g.moveTo(x, -hw * 0.32);
    g.lineTo(x, hw * 0.32);
    g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(hl * 0.9, -hw * 0.46);
  g.lineTo(hl * 0.34, -hw * 0.46);
  g.moveTo(hl * 0.9, hw * 0.46);
  g.lineTo(hl * 0.34, hw * 0.46);
  g.stroke();
  // 雙片裝甲擋風玻璃
  g.fillStyle = '#16200c';
  g.fillRect(hl * 0.24, -hw * 0.86, len * 0.05, wid * 0.4);
  g.fillRect(hl * 0.24, hw * 0.06, len * 0.05, wid * 0.4);
  g.fillStyle = 'rgba(186,230,253,.24)';
  g.fillRect(hl * 0.26, -hw * 0.7, len * 0.015, wid * 0.2);

  // ===== 三種車頂差分 =====
  if (v === 'open') {
    // 1) 開頂式軍用越野車：外露座艙與人員板凳、方向盤、裝備箱與黑色管狀防滾架
    g.fillStyle = '#232b17';
    g.fillRect(-hl * 0.92, -hw * 0.82, hl * 1.14, wid * 0.82); // 開放式車廂底板
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.5;
    for (let x = -hl * 0.86; x < hl * 0.16; x += len * 0.055) {
      g.beginPath();
      g.moveTo(x, -hw * 0.8);
      g.lineTo(x, hw * 0.8);
      g.stroke();
    }
    // 雙前座椅＋駕駛側方向盤
    g.fillStyle = '#474f35';
    scRR(g, -hl * 0.08, -hw * 0.72, hl * 0.24, wid * 0.26, 1.5);
    g.fill();
    scRR(g, -hl * 0.08, hw * 0.2, hl * 0.24, wid * 0.26, 1.5);
    g.fill();
    g.strokeStyle = '#111610';
    g.lineWidth = Math.max(0.8, wid * 0.045);
    g.beginPath();
    g.arc(hl * 0.14, -hw * 0.46, wid * 0.1, 0, TAU);
    g.stroke();
    // 後廂雙側縱向人員板凳＋中央彈藥箱
    g.fillStyle = '#575f40';
    g.fillRect(-hl * 0.88, -hw * 0.78, hl * 0.66, wid * 0.17);
    g.fillRect(-hl * 0.88, hw * 0.44, hl * 0.66, wid * 0.17);
    g.fillStyle = '#6b5a3a';
    g.fillRect(-hl * 0.76, -hw * 0.22, hl * 0.24, wid * 0.22);
    g.fillStyle = '#3f4a28';
    g.fillRect(-hl * 0.46, -hw * 0.18, hl * 0.18, wid * 0.18);
    // 防滾架（B 柱、C 柱橫桿＋縱向支桿）
    g.strokeStyle = '#181e10';
    g.lineWidth = Math.max(1.2, wid * 0.065);
    g.beginPath();
    g.moveTo(hl * 0.2, -hw * 0.84);
    g.lineTo(-hl * 0.9, -hw * 0.84);
    g.moveTo(hl * 0.2, hw * 0.84);
    g.lineTo(-hl * 0.9, hw * 0.84);
    g.moveTo(-hl * 0.16, -hw * 0.84);
    g.lineTo(-hl * 0.16, hw * 0.84);
    g.moveTo(-hl * 0.84, -hw * 0.84);
    g.lineTo(-hl * 0.84, hw * 0.84);
    g.stroke();
  } else if (v === 'hardtop') {
    // 2) 典型硬頂式軍用越野車：完整迷彩硬頂＋結構加強筋＋指揮艙蓋＋後置備胎與雙油桶架
    g.fillStyle = isRes ? '#4c5530' : '#3e4a26';
    g.fillRect(-hl * 0.56, -hw * 0.86, hl * 0.78, wid * 0.86);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 0.6;
    g.strokeRect(-hl * 0.56, -hw * 0.86, hl * 0.78, wid * 0.86);
    for (let x = -hl * 0.48; x < hl * 0.16; x += len * 0.08) {
      g.beginPath();
      g.moveTo(x, -hw * 0.82);
      g.lineTo(x, hw * 0.82);
      g.stroke();
    }
    // 車頂逃生／指揮艙蓋
    g.fillStyle = '#2d371b';
    scRR(g, -hl * 0.28, -hw * 0.34, hl * 0.32, wid * 0.34, 1.5);
    g.fill();
    g.strokeStyle = '#627042';
    g.lineWidth = 0.7;
    g.stroke();
    // 後斜背／裝備架：後置圓形備胎＋雙軍用油桶
    g.fillStyle = '#3c4524';
    g.fillRect(-hl * 0.95, -hw * 0.82, hl * 0.38, wid * 0.82);
    g.fillStyle = '#141911';
    g.beginPath();
    g.arc(-hl * 0.77, -hw * 0.24, wid * 0.22, 0, TAU);
    g.fill();
    g.fillStyle = '#4b5a2e';
    g.beginPath();
    g.arc(-hl * 0.77, -hw * 0.24, wid * 0.09, 0, TAU);
    g.fill();
    g.fillStyle = '#6b5a3a';
    g.fillRect(-hl * 0.88, hw * 0.18, hl * 0.13, wid * 0.26);
    g.fillStyle = '#4e5d32';
    g.fillRect(-hl * 0.72, hw * 0.18, hl * 0.13, wid * 0.26);
  } else {
    // 3) 機槍盾砲塔式軍用越野車：裝甲硬頂＋360° 旋轉槍塔環＋三面裝甲機槍盾＋重機槍＋槍手頭盔（即時轉向警戒動畫）
    g.fillStyle = isRes ? '#4c5530' : '#3f4a26';
    g.fillRect(-hl * 0.46, -hw * 0.86, hl * 0.68, wid * 0.86);
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.6;
    g.strokeRect(-hl * 0.46, -hw * 0.86, hl * 0.68, wid * 0.86);
    // 後貨斗與彈藥箱
    g.fillStyle = '#4b3f2a';
    g.fillRect(-hl * 0.96, -hw * 0.8, hl * 0.48, wid * 0.8);
    g.fillStyle = '#6b5a3a';
    g.fillRect(-hl * 0.9, -hw * 0.6, hl * 0.18, wid * 0.26);
    g.fillRect(-hl * 0.66, hw * 0.1, hl * 0.16, wid * 0.3);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 0.5;
    for (let x = -hl * 0.92; x < -hl * 0.5; x += len * 0.04) {
      g.beginPath();
      g.moveTo(x, -hw * 0.8);
      g.lineTo(x, hw * 0.8);
      g.stroke();
    }
    // 旋轉機槍塔（朝建物側緩慢掃描警戒）
    const tx = -hl * 0.12,
      baseA = bSide ? bSide * Math.PI * 0.42 : 0,
      sweep = Math.sin(clk * 1.15 + (id || 0) * 1.7) * 0.28;
    g.save();
    g.translate(tx, 0);
    g.fillStyle = '#252e16';
    g.beginPath();
    g.arc(0, 0, wid * 0.31, 0, TAU);
    g.fill();
    g.strokeStyle = '#14190c';
    g.lineWidth = 1;
    g.stroke();
    g.rotate(baseA + sweep);
    // 槍手迷彩鋼盔剪影（於槍盾後方）
    g.fillStyle = isRes ? '#5c643c' : '#55663a';
    g.beginPath();
    g.arc(-wid * 0.08, 0, wid * 0.15, 0, TAU);
    g.fill();
    g.strokeStyle = '#1f2812';
    g.lineWidth = 0.6;
    g.stroke();
    // 三面式裝甲機槍護盾（厚實前盾＋左右折翼＋防彈玻璃視窗）
    g.fillStyle = '#606f3e';
    g.strokeStyle = '#18200e';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(wid * 0.04, -wid * 0.34);
    g.lineTo(wid * 0.28, -wid * 0.26);
    g.lineTo(wid * 0.28, wid * 0.26);
    g.lineTo(wid * 0.04, wid * 0.34);
    g.lineTo(-wid * 0.02, wid * 0.24);
    g.lineTo(wid * 0.17, wid * 0.18);
    g.lineTo(wid * 0.17, -wid * 0.18);
    g.lineTo(-wid * 0.02, -wid * 0.24);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(147,197,253,.55)';
    g.fillRect(wid * 0.22, -wid * 0.13, wid * 0.06, wid * 0.26); // 機槍盾防彈觀察窗
    // 重機槍槍身＋槍管＋左側彈藥盒
    g.fillStyle = '#2f3d1d';
    g.fillRect(wid * 0.05, -wid * 0.21, wid * 0.14, wid * 0.1); // 彈箱
    g.strokeStyle = '#111410';
    g.lineWidth = Math.max(1.2, wid * 0.075);
    g.beginPath();
    g.moveTo(wid * 0.02, 0);
    g.lineTo(wid * 0.68, 0);
    g.stroke();
    g.restore();
  }

  // 後備旅車頭識別黃帶
  if (isRes) {
    g.fillStyle = 'rgba(234,179,8,.85)';
    g.fillRect(hl * 0.82, -hw * 0.72, hl * 0.07, wid * 0.14);
  }
  // 車尾彈性無線電鞭狀天線（微幅搖曳動畫）
  const antSway = Math.sin(clk * 3.2 + (id || 0) * 1.3) * wid * 0.16;
  g.strokeStyle = 'rgba(20,24,16,.85)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(-hl * 0.88, -hw * 0.8);
  g.quadraticCurveTo(-hl * 1.08, -hw * 0.9 + antSway * 0.5, -hl * 1.24, -hw * 0.72 + antSway);
  g.stroke();
  // 後照鏡、頭燈、尾燈與微弱琥珀色戰術編隊識別燈
  g.fillStyle = '#1a1f10';
  g.fillRect(hl * 0.18, -hw - wid * 0.07, len * 0.04, wid * 0.08);
  g.fillRect(hl * 0.18, hw - wid * 0.01, len * 0.04, wid * 0.08);
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1, -hw * 0.8, 1.2, wid * 0.13);
  g.fillRect(hl - 1, hw * 0.67, 1.2, wid * 0.13);
  const ambOn = !PARKED && Math.floor(clk * 3.5 + (id || 0)) % 2 === 0;
  g.fillStyle = ambOn ? '#f59e0b' : '#78350f';
  g.fillRect(hl * 0.9, -hw * 0.92, len * 0.035, wid * 0.08);
  g.fillRect(hl * 0.9, hw * 0.84, len * 0.035, wid * 0.08);
  g.fillStyle = '#b91c1c';
  g.fillRect(-hl, -hw * 0.8, 1.1, wid * 0.11);
  g.fillRect(-hl, hw * 0.69, 1.1, wid * 0.11);
}
