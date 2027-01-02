// 戰術指揮：警車俯視圖與警示燈（燈條、閃燈模式、巡邏車、SUV 型警車、國道警察「紅斑馬」）
// 由 tac-pol-draw.js 拆出；人物、霹靂廂型車、裝甲車、軍用越野車、警用機車仍在 tac-pol-draw.js
'use strict';

// 警用／軍用車輛警示燈條（紅藍交替＋路面反光）
// mode（巡邏車、SUV）：燈條分四段（左紅外、左紅內、右藍內、右藍外），依閃燈模式取各段亮滅；未給 mode 沿用整側紅藍交替
function tacPolLightBar(g, lx, hw, wid, lw, on, mode, id) {
  g.fillStyle = '#111827';
  g.fillRect(lx - lw / 2 - 0.4, -hw * 0.76, lw + 0.8, hw * 1.52);
  const seg = PARKED
    ? [0, 0, 0, 0]
    : mode
      ? tacPolFlashSegs(mode, tacLightClock() + (id || 0) * 0.137)
      : on
        ? [1, 1, 0, 0]
        : [0, 0, 1, 1];
  const sh = hw * 0.34;
  const ys = [-hw * 0.72, -hw * 0.37, hw * 0.04, hw * 0.39];
  for (let i = 0; i < 4; i++) {
    const red = i < 2;
    g.fillStyle = seg[i] ? (red ? '#ef4444' : '#3b82f6') : red ? '#3f1212' : '#10204a';
    g.fillRect(lx - lw / 2, ys[i], lw, sh - 0.2);
  }
  const rOn = seg[0] || seg[1],
    bOn = seg[2] || seg[3];
  if (!rOn && !bOn) return;
  const gr = g.createRadialGradient(lx, 0, 0, lx, 0, wid * 1.1);
  gr.addColorStop(0, rOn && bOn ? 'rgba(168,85,247,.28)' : rOn ? 'rgba(239,68,68,.3)' : 'rgba(59,130,246,.32)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(lx, 0, wid * 1.1, 0, TAU);
  g.fill();
}

/**
 * 警車閃燈模式：[名稱, 每格秒數, 各格四段亮滅（左紅外、左紅內、右藍內、右藍外）]
 * alt 紅藍交替、quad 紅藍各四連閃、wigwag 左右雙閃、sweep 由左往右掃描、sync 紅藍同閃、cruise 巡邏低速呼吸（停車警戒）
 * @type {Record<string, [string, number, number[][]]>}
 */
const POL_FLASH = {
  alt: [
    '紅藍交替',
    0.36,
    [
      [1, 1, 0, 0],
      [0, 0, 1, 1],
    ],
  ],
  quad: [
    '紅藍四連閃',
    0.055,
    [
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 1, 1],
      [0, 0, 0, 0],
    ],
  ],
  wigwag: [
    '左右雙閃',
    0.08,
    [
      [1, 0, 0, 1],
      [0, 0, 0, 0],
      [1, 0, 0, 1],
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
  ],
  sweep: [
    '掃描',
    0.09,
    [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
      [0, 0, 1, 0],
      [0, 1, 0, 0],
    ],
  ],
  sync: [
    '紅藍同閃',
    0.07,
    [
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  cruise: [
    '巡邏警戒',
    0.5,
    [
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
  ],
};
const POL_FLASH_K = ['alt', 'quad', 'wigwag', 'sweep', 'sync'];

/** 各警車固定一種閃燈模式（依車輛編號）；parked 為停車警戒時改巡邏警戒的一半機率 */
function polFlashMode(id, parked) {
  const n = Math.abs(id | 0);
  if (parked && n % 2 === 0) return 'cruise';
  return POL_FLASH_K[n % POL_FLASH_K.length];
}

/** t 秒時各段亮滅 */
function tacPolFlashSegs(mode, t) {
  const P = POL_FLASH[mode] || POL_FLASH.alt;
  const fr = P[2];
  const i = Math.floor(t / P[1]) % fr.length;
  return fr[(i + fr.length) % fr.length];
}

function tacPolWheels(g, hl, hw, len, wid, xs, tw, tl) {
  g.fillStyle = '#0b0f17';
  for (const x of xs)
    for (const sy of [-1, 1])
      g.fillRect(
        x - len * (tl || 0.08),
        sy < 0 ? -hw - wid * (tw || 0.07) : hw - wid * 0.0,
        len * (tl || 0.08) * 2,
        wid * (tw || 0.07),
      );
}

// 俯視警用／軍用車輛（車頭朝 +x）：patrol 巡邏車（variant 'sedan'／'suv'）、swat 霹靂小組廂型車（variant 'police' 警察塗裝／'cib' 刑事局黑車）、npasog 維安特勤裝甲車、marine/infantry/reserve 軍用越野車
// door：0 關門，±1 開啟該側車門（作為掩體）；variant：軍用越野車差分 'open'（開頂式）|'hardtop'（典型硬頂）|'turret'（機槍盾砲塔）
function tacRtfCar(g, tier, len, wid, flash, door, id, T, variant, bSide) {
  const hl = len / 2,
    hw = wid / 2,
    on = (flash + (id || 0)) % 2,
    isMil = tier === 'marine' || tier === 'infantry' || tier === 'reserve',
    look = tacPolLook(id);
  // 巡邏車約三分之一是 SUV 型警車（依車輛編號固定）；variant 'sedan'／'suv' 可指定
  const suv =
    tier === 'patrol' &&
    variant !== 'hwp' &&
    (variant === 'suv' || (variant !== 'sedan' && Math.abs(id | 0) % 3 === 2));
  g.fillStyle = 'rgba(0,0,0,.36)';
  scRR(g, -hl + 1.8, -hw + 2, len, wid, wid * (tier === 'patrol' ? (suv ? 0.16 : 0.28) : 0.14));
  g.fill();
  if (tier === 'patrol' && variant === 'hwp') tacPolHwp(g, hl, hw, len, wid, id, bSide);
  else if (suv) tacPolSuv(g, hl, hw, len, wid, id, bSide);
  else if (tier === 'patrol') {
    tacPolWheels(g, hl, hw, len, wid, [hl * 0.55, -hl * 0.6]);
    g.fillStyle = '#f8fafc';
    scRR(g, -hl, -hw, len, wid, wid * 0.28);
    g.fill();
    g.save();
    scRR(g, -hl, -hw, len, wid, wid * 0.28);
    g.clip();
    g.fillStyle = '#172554';
    g.fillRect(hl * 0.48, -hw, hl * 0.54, wid);
    g.fillRect(-hl, -hw, hl * 0.38, wid); // 車頭（引擎蓋）與車尾深藍
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(hl * 0.52, -hw * 0.58, hl * 0.34, wid * 0.06);
    g.fillRect(hl * 0.52, hw * 0.52, hl * 0.34, wid * 0.06);
    tacPolHood(g, look, hl * 0.52, hl * 0.94, wid);
    tacPolStripe(g, look, -hl * 0.62, len * 0.62, hw, wid * 0.08, '#1d4ed8'); // 車側警用藍飾條
    g.restore();
    g.strokeStyle = 'rgba(15,23,42,.55)';
    g.lineWidth = 0.8;
    scRR(g, -hl, -hw, len, wid, wid * 0.28);
    g.stroke();
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.moveTo(hl * 0.2, -hw * 0.78);
    g.lineTo(hl * 0.48, -hw * 0.64);
    g.lineTo(hl * 0.48, hw * 0.64);
    g.lineTo(hl * 0.2, hw * 0.78);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(186,230,253,.28)';
    g.fillRect(hl * 0.26, -hw * 0.58, len * 0.05, wid * 0.32);
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.moveTo(-hl * 0.42, -hw * 0.74);
    g.lineTo(-hl * 0.62, -hw * 0.62);
    g.lineTo(-hl * 0.62, hw * 0.62);
    g.lineTo(-hl * 0.42, hw * 0.74);
    g.closePath();
    g.fill();
    g.fillStyle = '#f1f5f9';
    scRR(g, -hl * 0.4, -hw * 0.72, len * 0.3, wid * 0.72, wid * 0.1);
    g.fill();
    g.fillStyle = '#172554';
    g.font = '700 ' + Math.max(5.5, wid * 0.3).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(-hl * 0.22, 0);
    g.rotate(Math.PI / 2);
    g.fillText('警察', 0, 0);
    g.restore();
    tacPolMast(g, look, -hl * 0.4, wid);
    g.fillStyle = '#64748b';
    g.fillRect(hl * 0.18, -hw - wid * 0.08, len * 0.05, wid * 0.1);
    g.fillRect(hl * 0.18, hw - wid * 0.02, len * 0.05, wid * 0.1);
    g.fillStyle = '#fef3c7';
    g.fillRect(hl - 1.3, -hw * 0.76, 1.3, wid * 0.2);
    g.fillRect(hl - 1.3, hw * 0.56, 1.3, wid * 0.2);
    g.fillStyle = '#dc2626';
    g.fillRect(-hl, -hw * 0.76, 1.3, wid * 0.2);
    g.fillRect(-hl, hw * 0.56, 1.3, wid * 0.2);
    tacPolLightBar(g, hl * 0.12, hw, wid, len * 0.05, on, polFlashMode(id, !!bSide), id);
    tacSideLights(g, [hl * 0.72, -hl * 0.78], hw, wid, tacLightClock() * 4 + (id || 0) * 0.37, '#3b82f6');
  } else if (tier === 'swat') tacPolVan(g, hl, hw, len, wid, on, T, id, variant);
  else if (isMil) tacHumvee(g, hl, hw, len, wid, T, id, variant, bSide, tier);
  else tacPolArmored(g, hl, hw, len, wid, on);
  // 開啟的車門（約 55° 外開；廂型車為側滑門；開頂越野車為帆布半門／無硬門）
  if (door && !(isMil && variant === 'open')) {
    if (tier === 'swat') {
      g.fillStyle = '#0b0f17';
      g.fillRect(-hl * 0.1, door > 0 ? hw - wid * 0.06 : -hw, len * 0.3, wid * 0.06);
      g.fillStyle = tacPolVanLivery(id, variant) === 'cib' ? '#0b0d12' : '#f1f5f9';
      g.fillRect(-hl * 0.62, door > 0 ? hw : -hw - wid * 0.06, len * 0.3, wid * 0.06);
    } else {
      const hx = isMil ? hl * 0.1 : hl * 0.2,
        hy = door * hw;
      g.save();
      g.translate(hx, hy);
      g.rotate(-door * 0.95);
      g.fillStyle = tier === 'patrol' ? '#f1f5f9' : isMil ? (tier === 'reserve' ? '#566037' : '#4b5a2e') : '#26262b';
      g.fillRect(-len * 0.22, door > 0 ? 0 : -wid * 0.1, len * 0.22, wid * 0.1);
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 0.6;
      g.strokeRect(-len * 0.22, door > 0 ? 0 : -wid * 0.1, len * 0.22, wid * 0.1);
      g.restore();
    }
  }
  skyCar(g, id, len, wid, tier === 'patrol' ? 0 : tier === 'swat' || isMil ? 1 : 2, tier === 'patrol');
}

// SUV 型警車（車頭朝 +x）：白色車身、深藍短引擎蓋與尾門、長車頂＋車頂行李架、後座側窗、車側藍色飾條與「警察」字樣
function tacPolSuv(g, hl, hw, len, wid, id, bSide) {
  const look = tacPolLook(id);
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.6, -hl * 0.58], 0.09, 0.09);
  const r = wid * 0.16;
  g.fillStyle = '#f8fafc';
  scRR(g, -hl, -hw, len, wid, r);
  g.fill();
  g.save();
  scRR(g, -hl, -hw, len, wid, r);
  g.clip();
  g.fillStyle = '#172554';
  g.fillRect(hl * 0.66, -hw, hl * 0.36, wid); // 短引擎蓋
  g.fillRect(-hl, -hw, hl * 0.14, wid); // 尾門
  tacPolHood(g, look, hl * 0.68, hl * 0.96, wid);
  tacPolStripe(g, look, -hl * 0.86, len * 0.72, hw, wid * 0.09, '#1d4ed8'); // 車側藍飾條
  g.fillStyle = '#93c5fd';
  g.fillRect(-hl * 0.86, -hw + wid * 0.09, len * 0.72, wid * 0.025);
  g.fillRect(-hl * 0.86, hw - wid * 0.115, len * 0.72, wid * 0.025);
  g.restore();
  g.strokeStyle = 'rgba(15,23,42,.6)';
  g.lineWidth = 0.8;
  scRR(g, -hl, -hw, len, wid, r);
  g.stroke();
  // 前擋風玻璃（較立、較寬）
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.moveTo(hl * 0.46, -hw * 0.82);
  g.lineTo(hl * 0.66, -hw * 0.72);
  g.lineTo(hl * 0.66, hw * 0.72);
  g.lineTo(hl * 0.46, hw * 0.82);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.3)';
  g.fillRect(hl * 0.5, -hw * 0.6, len * 0.035, wid * 0.3);
  // 長車頂（延伸到車尾）與後擋
  g.fillStyle = '#f1f5f9';
  scRR(g, -hl * 0.8, -hw * 0.78, hl * 1.26, wid * 0.78, wid * 0.08);
  g.fill();
  g.fillStyle = '#1e293b';
  g.fillRect(-hl * 0.86, -hw * 0.7, hl * 0.06, wid * 0.7);
  // 後座側窗（車頂兩側深色帶）
  g.fillStyle = 'rgba(30,41,59,.85)';
  g.fillRect(-hl * 0.72, -hw * 0.86, hl * 1.12, wid * 0.07);
  g.fillRect(-hl * 0.72, hw * 0.79, hl * 1.12, wid * 0.07);
  // 車頂行李架縱桿
  g.strokeStyle = '#64748b';
  g.lineWidth = Math.max(0.7, wid * 0.035);
  g.beginPath();
  g.moveTo(-hl * 0.74, -hw * 0.66);
  g.lineTo(hl * 0.3, -hw * 0.66);
  g.moveTo(-hl * 0.74, hw * 0.66);
  g.lineTo(hl * 0.3, hw * 0.66);
  g.stroke();
  // 車頂「警察」字樣
  g.fillStyle = '#172554';
  g.font = '700 ' + Math.max(5.5, wid * 0.3).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(-hl * 0.36, 0);
  g.rotate(Math.PI / 2);
  g.fillText('警察', 0, 0);
  g.restore();
  tacPolMast(g, look, -hl * 0.6, wid);
  // 後視鏡、頭燈、尾燈
  g.fillStyle = '#64748b';
  g.fillRect(hl * 0.42, -hw - wid * 0.08, len * 0.05, wid * 0.1);
  g.fillRect(hl * 0.42, hw - wid * 0.02, len * 0.05, wid * 0.1);
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1.3, -hw * 0.8, 1.3, wid * 0.22);
  g.fillRect(hl - 1.3, hw * 0.58, 1.3, wid * 0.22);
  g.fillStyle = '#dc2626';
  g.fillRect(-hl, -hw * 0.84, 1.3, wid * 0.26);
  g.fillRect(-hl, hw * 0.58, 1.3, wid * 0.26);
  // 燈條在前座上方；尾門加一組後向爆閃（停車時才閃）
  tacPolLightBar(g, hl * 0.34, hw, wid, len * 0.05, 0, polFlashMode((id | 0) + 1, !!bSide), id);
  if (bSide) {
    const sg = tacPolFlashSegs('wigwag', tacLightClock() + (id || 0) * 0.21);
    g.fillStyle = sg[0] ? '#ef4444' : '#3f1212';
    g.fillRect(-hl * 0.98, -hw * 0.5, len * 0.025, wid * 0.18);
    g.fillStyle = sg[3] ? '#3b82f6' : '#10204a';
    g.fillRect(-hl * 0.98, hw * 0.32, len * 0.025, wid * 0.18);
  }
  tacSideLights(g, [hl * 0.62, -hl * 0.74], hw, wid, tacLightClock() * 4 + (id || 0) * 0.29, '#3b82f6');
}

/**
 * 國道警察「紅斑馬」（車頭朝 +x）：BMW 5 系列房車（約三分之一是 Touring 旅行車，依車輛編號固定），
 * 白色車身、車側與引擎蓋紅色斜紋（斑馬紋）、雙腎格柵、車頂紅藍燈條與「國道警察」；
 * 停車時（bSide）車尾後擋上方亮琥珀色 LED 箭頭看板，往開放車道方向流動，提醒後方來車變換車道
 */
function tacPolHwp(g, hl, hw, len, wid, id, bSide) {
  const wagon = Math.abs(id | 0) % 3 === 1,
    r = wid * 0.24;
  tacPolWheels(g, hl, hw, len, wid, [hl * 0.58, -hl * 0.6], 0.08, 0.085);
  g.fillStyle = '#f8fafc';
  scRR(g, -hl, -hw, len, wid, r);
  g.fill();
  g.save();
  scRR(g, -hl, -hw, len, wid, r);
  g.clip();
  // 車側紅色斑馬斜紋（俯視只看得到車側外緣一條帶）
  const n = 9,
    sw = (len * 0.86) / n;
  g.fillStyle = '#dc2626';
  for (const sy of [-1, 1])
    for (let i = 0; i < n; i += 2) {
      const x0 = -hl * 0.9 + i * sw,
        y0 = sy < 0 ? -hw : hw,
        y1 = sy < 0 ? -hw + wid * 0.16 : hw - wid * 0.16;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + sw, y0);
      g.lineTo(x0 + sw * 0.45, y1);
      g.lineTo(x0 - sw * 0.55, y1);
      g.closePath();
      g.fill();
    }
  // 引擎蓋兩道紅色斜紋
  g.beginPath();
  g.moveTo(hl * 0.6, -hw);
  g.lineTo(hl * 0.74, -hw);
  g.lineTo(hl * 0.94, hw);
  g.lineTo(hl * 0.8, hw);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(15,23,42,.55)';
  g.lineWidth = 0.8;
  scRR(g, -hl, -hw, len, wid, r);
  g.stroke();
  // 雙腎格柵
  g.fillStyle = '#111827';
  g.fillRect(hl - len * 0.022, -hw * 0.3, len * 0.02, wid * 0.13);
  g.fillRect(hl - len * 0.022, hw * 0.04, len * 0.02, wid * 0.13);
  // 前擋（長引擎蓋、斜前擋）
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.moveTo(hl * 0.22, -hw * 0.8);
  g.lineTo(hl * 0.52, -hw * 0.66);
  g.lineTo(hl * 0.52, hw * 0.66);
  g.lineTo(hl * 0.22, hw * 0.8);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.28)';
  g.fillRect(hl * 0.28, -hw * 0.56, len * 0.045, wid * 0.3);
  // 車頂（旅行車延伸到車尾）與後擋
  const rx0 = wagon ? -hl * 0.86 : -hl * 0.46;
  g.fillStyle = '#f1f5f9';
  scRR(g, rx0, -hw * 0.74, hl * 0.22 - rx0, wid * 0.74, wid * 0.1);
  g.fill();
  g.fillStyle = '#1e293b';
  if (wagon) g.fillRect(-hl * 0.92, -hw * 0.66, hl * 0.06, wid * 0.66);
  else {
    g.beginPath();
    g.moveTo(-hl * 0.46, -hw * 0.74);
    g.lineTo(-hl * 0.64, -hw * 0.62);
    g.lineTo(-hl * 0.64, hw * 0.62);
    g.lineTo(-hl * 0.46, hw * 0.74);
    g.closePath();
    g.fill();
  }
  if (wagon) {
    // 旅行車後座／行李廂側窗
    g.fillStyle = 'rgba(30,41,59,.85)';
    g.fillRect(-hl * 0.8, -hw * 0.82, hl * 1.0, wid * 0.06);
    g.fillRect(-hl * 0.8, hw * 0.76, hl * 1.0, wid * 0.06);
  }
  // 車頂「國道警察」
  g.fillStyle = '#b91c1c';
  g.font = '700 ' + Math.max(4.5, wid * 0.2).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(wagon ? -hl * 0.4 : -hl * 0.14, 0);
  g.rotate(Math.PI / 2);
  g.fillText('國道警察', 0, 0);
  g.restore();
  tacPolMast(g, tacPolLook(id), wagon ? -hl * 0.66 : -hl * 0.36, wid);
  // 後視鏡、頭燈、尾燈
  g.fillStyle = '#64748b';
  g.fillRect(hl * 0.2, -hw - wid * 0.08, len * 0.05, wid * 0.1);
  g.fillRect(hl * 0.2, hw - wid * 0.02, len * 0.05, wid * 0.1);
  g.fillStyle = '#fef3c7';
  g.fillRect(hl - 1.3, -hw * 0.78, 1.3, wid * 0.2);
  g.fillRect(hl - 1.3, hw * 0.58, 1.3, wid * 0.2);
  g.fillStyle = '#dc2626';
  g.fillRect(-hl, -hw * 0.8, 1.3, wid * 0.24);
  g.fillRect(-hl, hw * 0.56, 1.3, wid * 0.24);
  tacPolLightBar(g, hl * 0.14, hw, wid, len * 0.05, 0, polFlashMode((id | 0) + 2, !!bSide), id);
  if (bSide) tacPolArrowBoard(g, wagon ? -hl * 0.78 : -hl * 0.56, hw, wid, len, id, bSide);
  tacSideLights(g, [hl * 0.7, -hl * 0.76], hw, wid, tacLightClock() * 4 + (id || 0) * 0.31, '#3b82f6');
}

/**
 * 國道警察車尾 LED 箭頭看板（停車時亮）：琥珀色三段箭頭依序流動，指向開放車道（bSide &gt; 0 往車身 +y 側、否則往 -y 側）
 * @param {CanvasRenderingContext2D} g
 */
function tacPolArrowBoard(g, x, hw, wid, len, id, bSide) {
  const bw = len * 0.06,
    bh = wid * 0.78,
    dir = bSide > 0 ? 1 : -1;
  g.fillStyle = '#0b0f17';
  g.fillRect(x - bw / 2, -bh / 2, bw, bh);
  const k = Math.floor(tacLightClock() / 0.18 + (id || 0) * 0.5) % 4;
  for (let i = 0; i < 3; i++) {
    g.fillStyle = k === 3 || i <= k ? '#fbbf24' : '#3a2a0a';
    const cy = dir * (-bh * 0.32 + i * bh * 0.28),
      ch = bh * 0.12;
    g.beginPath();
    g.moveTo(x - bw * 0.34, cy - dir * ch);
    g.lineTo(x, cy + dir * ch * 0.4);
    g.lineTo(x + bw * 0.34, cy - dir * ch);
    g.lineTo(x + bw * 0.34, cy - dir * ch * 0.4);
    g.lineTo(x, cy + dir * ch);
    g.lineTo(x - bw * 0.34, cy - dir * ch * 0.4);
    g.closePath();
    g.fill();
  }
  if (k === 3) {
    const gr = g.createRadialGradient(x, 0, 0, x, 0, wid * 0.9);
    gr.addColorStop(0, 'rgba(251,191,36,.25)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, 0, wid * 0.9, 0, TAU);
    g.fill();
  }
}
