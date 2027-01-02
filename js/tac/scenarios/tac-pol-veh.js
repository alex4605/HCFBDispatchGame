// 警用廂型車、裝甲車、軍用越野車與警用機車的俯視圖
// 接續檔：tac-mil-veh.js（軍用越野車的俯視圖）、tac-pol-moto.js（警用機車的俯視圖）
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
function tacPolArmored(g, hl, hw, len, wid, on) {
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
