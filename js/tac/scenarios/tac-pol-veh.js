// 警用廂型車、裝甲車、悍馬車與警用機車的俯視圖
'use strict';

// 圓形 clip（頭盔迷彩）
function tacPolClip(g, x, y, rad, fn) {
  g.save();
  g.beginPath();
  g.arc(x, y, rad, 0, TAU);
  g.clip();
  fn();
  g.restore();
}

// 霹靂小組／刑事局廂型車塗裝：'police' 警察塗裝（白底、藍色反光格紋腰線、車頂大字編號）；'cib' 刑事局黑色車輛（全黑、隱藏式爆閃、深色隔熱紙）
// variant 可指定，否則依車輛編號交替
function tacPolVanLivery(id, variant) {
  if (variant === 'police' || variant === 'cib') return variant;
  return Math.abs(id | 0) % 2 ? 'cib' : 'police';
}

// 霹靂小組戰術廂型車（車頭朝 +x）：短車頭、前擋、長車頂（加強筋、行李架、攻堅梯、天窗）、右側滑門、後雙開門
function tacPolVan(g, hl, hw, len, wid, on, T, id, variant) {
  const liv = tacPolVanLivery(id, variant);
  const cib = liv === 'cib';
  const body = cib ? '#0b0d12' : '#f8fafc',
    roof = cib ? '#151820' : '#eef2f7',
    rib = cib ? 'rgba(255,255,255,.07)' : 'rgba(15,23,42,.16)',
    edge = cib ? 'rgba(148,163,184,.5)' : 'rgba(15,23,42,.6)';
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.68, -hl * 0.62], 0.08, 0.08);
  // 車身
  g.fillStyle = body;
  scRR(g, -hl, -hw, len, wid, wid * 0.12);
  g.fill();
  g.save();
  scRR(g, -hl, -hw, len, wid, wid * 0.12);
  g.clip();
  if (cib) {
    // 黑色烤漆反光
    const sh = g.createLinearGradient(0, -hw, 0, hw);
    sh.addColorStop(0, 'rgba(255,255,255,.1)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(255,255,255,.06)');
    g.fillStyle = sh;
    g.fillRect(-hl, -hw, len, wid);
  } else {
    // 車頭深藍、腰線藍白反光格紋（俯視看得到車側外緣）
    g.fillStyle = '#172554';
    g.fillRect(hl * 0.8, -hw, hl * 0.2, wid);
    const cw = len * 0.045;
    for (const sy of [-1, 1]) {
      const y0 = sy < 0 ? -hw : hw - wid * 0.1;
      for (let k = 0, x = -hl; x < hl * 0.8; x += cw, k++) {
        g.fillStyle = k % 2 ? '#1d4ed8' : '#facc15';
        g.fillRect(x, y0 + (k % 2 ? 0 : wid * 0.05), cw, wid * 0.05);
        g.fillStyle = k % 2 ? '#facc15' : '#1d4ed8';
        g.fillRect(x, y0 + (k % 2 ? wid * 0.05 : 0), cw, wid * 0.05);
      }
    }
  }
  g.restore();
  g.strokeStyle = edge;
  g.lineWidth = 0.9;
  scRR(g, -hl, -hw, len, wid, wid * 0.12);
  g.stroke();
  // 前擋風玻璃
  g.fillStyle = cib ? '#05070b' : '#0f172a';
  g.beginPath();
  g.moveTo(hl * 0.62, -hw * 0.86);
  g.lineTo(hl * 0.8, -hw * 0.78);
  g.lineTo(hl * 0.8, hw * 0.78);
  g.lineTo(hl * 0.62, hw * 0.86);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,' + (cib ? '.12' : '.28') + ')';
  g.fillRect(hl * 0.66, -hw * 0.6, len * 0.03, wid * 0.3);
  // 車頂板與加強筋
  g.fillStyle = roof;
  g.fillRect(-hl * 0.96, -hw * 0.84, hl * 1.56, wid * 0.84);
  g.strokeStyle = rib;
  g.lineWidth = 0.6;
  for (let x = -hl * 0.9; x < hl * 0.56; x += len * 0.07) {
    g.beginPath();
    g.moveTo(x, -hw * 0.84);
    g.lineTo(x, hw * 0.84);
    g.stroke();
  }
  // 車頂大字（警察塗裝：供空中辨識的單位編號；刑事局：不標示）
  if (!cib) {
    g.fillStyle = '#172554';
    g.font = '800 ' + Math.max(6, wid * 0.26).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(-hl * 0.36, hw * 0.34);
    g.fillText('SWAT ' + ((Math.abs(id | 0) % 9) + 1), 0, 0);
    g.restore();
  }
  // 行李架縱桿與攻堅梯
  g.strokeStyle = cib ? '#3f4654' : '#94a3b8';
  g.lineWidth = Math.max(0.8, wid * 0.04);
  g.beginPath();
  g.moveTo(-hl * 0.9, -hw * 0.7);
  g.lineTo(hl * 0.44, -hw * 0.7);
  g.moveTo(-hl * 0.9, hw * 0.7);
  g.lineTo(hl * 0.44, hw * 0.7);
  g.stroke();
  g.strokeStyle = cib ? '#6b7280' : '#64748b';
  g.lineWidth = Math.max(0.6, wid * 0.03);
  g.beginPath();
  g.moveTo(-hl * 0.7, -hw * 0.54);
  g.lineTo(hl * 0.1, -hw * 0.54);
  g.moveTo(-hl * 0.7, -hw * 0.3);
  g.lineTo(hl * 0.1, -hw * 0.3);
  for (let x = -hl * 0.66; x < hl * 0.1; x += len * 0.045) {
    g.moveTo(x, -hw * 0.54);
    g.lineTo(x, -hw * 0.3);
  }
  g.stroke();
  // 天窗
  g.fillStyle = cib ? '#000' : '#1e293b';
  g.fillRect(hl * 0.18, hw * 0.08, len * 0.11, wid * 0.24);
  g.strokeStyle = cib ? '#374151' : '#475569';
  g.lineWidth = 0.6;
  g.strokeRect(hl * 0.18, hw * 0.08, len * 0.11, wid * 0.24);
  // 右側滑門軌道與後雙開門縫
  g.strokeStyle = cib ? 'rgba(148,163,184,.35)' : 'rgba(15,23,42,.45)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(-hl * 0.2, hw * 0.92);
  g.lineTo(hl * 0.42, hw * 0.92);
  g.moveTo(-hl, 0);
  g.lineTo(-hl * 0.94, 0);
  g.stroke();
  // 頭燈、尾燈、後視鏡
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1.2, -hw * 0.8, 1.2, wid * 0.16);
  g.fillRect(hl - 1.2, hw * 0.64, 1.2, wid * 0.16);
  g.fillStyle = '#dc2626';
  g.fillRect(-hl, -hw * 0.82, 1.2, wid * 0.14);
  g.fillRect(-hl, hw * 0.68, 1.2, wid * 0.14);
  g.fillStyle = cib ? '#111827' : '#475569';
  g.fillRect(hl * 0.62, -hw - wid * 0.08, len * 0.04, wid * 0.1);
  g.fillRect(hl * 0.62, hw - wid * 0.02, len * 0.04, wid * 0.1);
  const t = tacLightClock() + (id || 0) * 0.17;
  if (cib) {
    // 刑事局：車頂不裝燈條，隱藏式爆閃藏在水箱罩與後擋（前後角落紅藍快閃）
    const sg = tacPolFlashSegs('quad', t);
    const st = (x, y, c, lit) => {
      g.fillStyle = lit ? c : '#1f2937';
      g.fillRect(x, y, len * 0.022, wid * 0.12);
      if (lit) {
        const gr = g.createRadialGradient(x, y, 0, x, y, wid * 0.7);
        gr.addColorStop(0, c === '#ef4444' ? 'rgba(239,68,68,.32)' : 'rgba(59,130,246,.34)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, wid * 0.7, 0, TAU);
        g.fill();
      }
    };
    st(hl - len * 0.03, -hw * 0.42, '#ef4444', sg[0]);
    st(hl - len * 0.03, hw * 0.3, '#3b82f6', sg[3]);
    st(-hl + len * 0.01, -hw * 0.42, '#ef4444', sg[1]);
    st(-hl + len * 0.01, hw * 0.3, '#3b82f6', sg[2]);
    // 車尾小字「刑事警察局」
    g.fillStyle = '#c9a227';
    g.font = '700 ' + Math.max(4.5, wid * 0.16).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(-hl * 0.88, -hw * 0.02);
    g.rotate(Math.PI / 2);
    g.fillText('刑事警察局', 0, 0);
    g.restore();
  } else {
    tacPolLightBar(g, hl * 0.54, hw, wid, len * 0.04, on, polFlashMode((id | 0) + 3, false), id);
    tacSideLights(g, [hl * 0.8, -hl * 0.86], hw, wid, t * 4, '#3b82f6');
  }
}

// 維安特勤裝甲車：倒角裝甲車身、螺栓裝甲板、前推撞板、小型防彈窗、車頂旋轉射口與艙蓋、前角紅藍爆閃
function tacPolArmored(g, hl, hw, len, wid, on, T, id) {
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.56, -hl * 0.56], 0.1, 0.11);
  g.fillStyle = '#3f3f46';
  g.fillRect(hl * 0.96, -hw * 0.86, len * 0.05, wid * 0.86); // 前推撞板
  g.fillStyle = '#202024';
  g.beginPath();
  const c = wid * 0.22;
  g.moveTo(-hl + c, -hw);
  g.lineTo(hl - c, -hw);
  g.lineTo(hl, -hw + c);
  g.lineTo(hl, hw - c);
  g.lineTo(hl - c, hw);
  g.lineTo(-hl + c, hw);
  g.lineTo(-hl, hw - c);
  g.lineTo(-hl, -hw + c);
  g.closePath();
  g.fill();
  g.strokeStyle = '#52525b';
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = '#2a2a30';
  g.fillRect(hl * 0.36, -hw * 0.82, hl * 0.5, wid * 0.82); // 引擎蓋裝甲板
  g.fillStyle = '#27272d';
  g.fillRect(-hl * 0.9, -hw * 0.82, hl * 1.12, wid * 0.82); // 車頂裝甲板
  g.fillStyle = '#71717a';
  for (const [x, y] of [
    [-0.86, -0.74],
    [-0.86, 0.74],
    [0.18, -0.74],
    [0.18, 0.74],
    [0.4, -0.74],
    [0.4, 0.74],
    [0.82, -0.74],
    [0.82, 0.74],
  ]) {
    g.beginPath();
    g.arc(hl * x, hw * y, Math.max(0.6, wid * 0.025), 0, TAU);
    g.fill();
  } // 螺栓
  g.fillStyle = '#0b0b0d';
  g.fillRect(hl * 0.24, -hw * 0.72, len * 0.05, wid * 0.26);
  g.fillRect(hl * 0.24, hw * 0.18, len * 0.05, wid * 0.26); // 小型防彈前窗
  g.fillStyle = 'rgba(147,197,253,.25)';
  g.fillRect(hl * 0.25, -hw * 0.66, len * 0.02, wid * 0.1);
  g.fillStyle = '#3f3f46';
  g.beginPath();
  g.arc(-hl * 0.32, 0, wid * 0.26, 0, TAU);
  g.fill();
  g.strokeStyle = '#71717a';
  g.lineWidth = 0.8;
  g.stroke(); // 車頂旋轉射口
  g.fillStyle = '#18181b';
  g.beginPath();
  g.arc(-hl * 0.32, 0, wid * 0.17, 0, TAU);
  g.fill();
  g.strokeStyle = '#0b0b0d';
  g.lineWidth = Math.max(1, wid * 0.06);
  g.beginPath();
  g.moveTo(-hl * 0.32, 0);
  g.lineTo(-hl * 0.32 + wid * 0.42, 0);
  g.stroke();
  g.fillStyle = '#3f3f46';
  g.fillRect(-hl * 0.82, -hw * 0.3, len * 0.1, wid * 0.3); // 後艙蓋
  const fl = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, len * 0.035, wid * 0.1);
  };
  fl(hl * 0.9, -hw * 0.92, on && !PARKED ? '#ef4444' : '#3f1212');
  fl(hl * 0.9, hw * 0.92 - wid * 0.1, on || PARKED ? '#1e3a8a' : '#3b82f6');
  if (PARKED) return;
  const gr = g.createRadialGradient(hl, 0, 0, hl, 0, wid * 1.1);
  gr.addColorStop(0, on ? 'rgba(239,68,68,.26)' : 'rgba(59,130,246,.26)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(hl, 0, wid * 1.1, 0, TAU);
  g.fill();
}

// 國軍軍用悍馬車（HMMWV）俯視圖（三種差分：open 開頂式、hardtop 典型硬頂式、turret 機槍盾砲塔式）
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
    // 1) 開頂式悍馬車：外露座艙與人員板凳、方向盤、裝備箱與黑色管狀防滾架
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
    // 2) 典型硬頂式悍馬車：完整迷彩硬頂＋結構加強筋＋指揮艙蓋＋後置備胎與雙油桶架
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
    // 3) 機槍盾砲塔式悍馬車：裝甲硬頂＋360° 旋轉槍塔環＋三面裝甲機槍盾＋重機槍＋槍手頭盔（即時轉向警戒動畫）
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

// 俯視警用速克達（臺灣常見 125cc 白色警用機車，車頭朝 +x）：小輪徑前後輪、前擋板與把手頭燈、平坦腳踏板、
// 長座墊、車身側殼藍色警用飾條、後置警用置物箱與紅藍警示燈桿；所有部件以半寬 hw 為基準置中
function tacRtfMoto(g, len, wid, flash, id, T) {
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
