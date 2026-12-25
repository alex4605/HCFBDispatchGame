// 局本部各局處即時同步室內俯視圖（秘書室、會計室、戰情室、民力、救護、搶救、災管、預防、督察）
'use strict';

/**
 * 把畫布調成螢幕解析度並取得畫筆；尺寸沒變時不重設，避免每幀清空重配
 * @param {HTMLCanvasElement} cv @param {number} w 顯示寬（CSS px） @param {number} h 顯示高 @param {number} [s] 內容放大倍率
 */
function cvFit(cv, w, h, s = 1) {
  const dpr = window.devicePixelRatio || 1,
    pw = Math.round(w * dpr),
    ph = Math.round(h * dpr);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (g) g.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
  return g;
}

// 通用辦公室地板、外牆、北側螢幕牆與底部狀態列
function hqDeptShell(g, W, H, opt) {
  const { accent, wallTitle, wallSub, wallColor, leftTxt, rightTxt, rightColor, alertTint, noClock } = opt;
  const hr = civHourNow();
  const night = hr < 6 || hr >= 19;
  g.fillStyle = '#10141a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.032)';
  g.lineWidth = 1;
  for (let x = 16; x < W; x += 20) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 16; y < H; y += 20) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  if (alertTint) {
    g.fillStyle = alertTint;
    g.fillRect(4, 4, W - 8, H - 8);
  }
  // 天花板燈光：夜裡辦公區的燈特別明顯
  for (const fx of [0.28, 0.72]) {
    const gr = g.createRadialGradient(W * fx, H * 0.52, 4, W * fx, H * 0.52, H * 0.55);
    gr.addColorStop(0, night ? 'rgba(253,230,138,.07)' : 'rgba(255,255,255,.035)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(4, 4, W - 8, H - 8);
  }
  g.strokeStyle = accent;
  g.globalAlpha = 0.36;
  g.lineWidth = 1.8;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.globalAlpha = 1;
  hqWindows(g, W, H, hr);

  // 北側局處態勢牆
  const wx = 12,
    wy = 9,
    ww = W - 24,
    wh = 28;
  g.fillStyle = '#0a0f17';
  g.strokeStyle = wallColor || accent;
  g.lineWidth = 1.25;
  scRR(g, wx, wy, ww, wh, 4);
  g.fill();
  g.stroke();
  g.font = '600 9.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#eceae3';
  g.fillText(wallTitle, wx + 8, wy + 10);
  g.font = '500 8.5px ' + FONT;
  g.fillStyle = wallColor || accent;
  g.fillText(wallSub, wx + 8, wy + 20.5);
  // 牆上時鐘（與頂欄遊戲時間一致）：放得下才畫
  if (!noClock) {
    g.font = '600 9.5px ' + FONT;
    const tw = Math.max(g.measureText(wallTitle).width, g.measureText(wallSub).width * 0.95);
    if (wx + 8 + tw + 34 < wx + ww) hqClock(g, wx + ww - 16, wy + wh / 2, 9.5);
  }

  // 底部同步狀態列
  g.fillStyle = 'rgba(12,15,20,.9)';
  g.fillRect(5, H - 20, W - 10, 15);
  // 左右兩段放不下時縮小字級（辦公室放大後邏輯寬度較窄）
  let fs = 9;
  g.font = '500 9px ' + FONT;
  const need = g.measureText(leftTxt).width + g.measureText(rightTxt).width + 30;
  if (need > W) fs = Math.max(6, (9 * (W - 30)) / (need - 30));
  g.font = '500 ' + fs.toFixed(2) + 'px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#9d9a92';
  g.fillText(leftTxt, 11, H - 12.5);
  g.textAlign = 'right';
  g.fillStyle = rightColor || '#5dcaa5';
  g.fillText(rightTxt, W - 11, H - 12.5);
}

// 東西兩側外牆窗戶：白天透亮、傍晚橘、夜裡暗藍帶一點城市燈光
function hqWindows(g, W, H, hr) {
  const col =
    hr >= 7 && hr < 17
      ? 'rgba(147,197,253,.55)'
      : hr >= 17 && hr < 19
        ? 'rgba(251,146,60,.45)'
        : hr >= 5 && hr < 7
          ? 'rgba(196,181,253,.4)'
          : 'rgba(30,58,138,.6)';
  for (let y = 46; y < H - 30; y += 30) {
    for (const x of [3, W - 6]) {
      g.fillStyle = '#0a0d12';
      g.fillRect(x - 0.5, y - 0.5, 4, 19);
      g.fillStyle = col;
      g.fillRect(x, y, 3, 18);
      if (hr < 5 || hr >= 19) {
        g.fillStyle = 'rgba(253,224,71,.6)';
        g.fillRect(x + 1, y + 4 + ((y * 7) % 9), 1, 1);
      }
    }
  }
}

// 指針時鐘（遊戲時間）
function hqClock(g, x, y, r) {
  const min = gameMinOfDay();
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = '#475569';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = '#475569';
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    g.fillRect(x + Math.cos(a) * (r - 2) - 0.5, y + Math.sin(a) * (r - 2) - 0.5, 1, 1);
  }
  const hA = (((min / 60) % 12) / 12) * TAU - Math.PI / 2,
    mA = ((min % 60) / 60) * TAU - Math.PI / 2;
  g.strokeStyle = '#111827';
  g.lineCap = 'round';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(hA) * r * 0.5, y + Math.sin(hA) * r * 0.5);
  g.stroke();
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(mA) * r * 0.78, y + Math.sin(mA) * r * 0.78);
  g.stroke();
  g.lineCap = 'butt';
}

// 繪製單一局處俯視辦公人員（支援任意朝向 ang 與制服配色）
function hqDrawStaff(g, x, y, opt) {
  hqSpkAdd(g, x, y, opt);
  const {
    ang = 0,
    sleeve = '#244166',
    trim = '#7db3e8',
    t = 0,
    idx = 0,
    busy = true,
    badge = '',
    chair = true,
    pose = 'type',
    hair = '#242220',
  } = opt;
  const sway = Math.sin(t * (busy ? 3.2 : 1.2) + idx * 1.9) * (busy ? 0.07 : 0.025);
  const armL = busy ? Math.sin(t * 9.5 + idx * 2.1) * 1.6 : 0;
  const armR = busy ? Math.cos(t * 9.5 + idx * 2.1) * 1.6 : 0;
  // 手的位置：type 打字／stand 垂手／point 單手指向前方／cpr 雙手按壓／hold 雙手持物／phone 單手持話筒
  const cb = Math.abs(Math.sin(t * 10.5 + idx)) * 1.8;
  const HP = {
    type: [-5, -9.5 + armL, 5, -9.5 + armR],
    stand: [-8.2, 1.5, 8.2, 1.5],
    point: [-8.2, 1.5, 6, -15 + Math.sin(t * 2 + idx) * 1.2],
    cpr: [-1.8, -9.5 + cb, 1.8, -9.5 + cb],
    hold: [-4.2, -8.5, 4.2, -8.5],
    phone: [-8.2, 1.5, 3.2, -3.5],
  }[pose] || [-5, -9.5 + armL, 5, -9.5 + armR];
  g.save();
  g.translate(x, y);
  g.rotate(ang + sway);
  if (opt.walk) {
    // 走路時前後交替的腳
    const st = Math.sin(t * 9 + idx) * 3.2;
    g.fillStyle = '#111827';
    g.beginPath();
    g.ellipse(-3.2, st, 1.9, 3, 0, 0, TAU);
    g.ellipse(3.2, -st, 1.9, 3, 0, 0, TAU);
    g.fill();
  }
  if (chair) {
    g.fillStyle = '#232933';
    g.strokeStyle = '#485466';
    g.lineWidth = 0.9;
    scRR(g, -9.5, 3.5, 19, 6, 2.5);
    g.fill();
    g.stroke();
  }
  g.strokeStyle = sleeve;
  g.lineWidth = 3.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-7, -1);
  g.lineTo(HP[0], HP[1]);
  g.moveTo(7, -1);
  g.lineTo(HP[2], HP[3]);
  g.stroke();
  g.fillStyle = '#e8c4a2';
  g.beginPath();
  g.arc(HP[0], HP[1] - 0.5, 1.8, 0, TAU);
  g.moveTo(HP[2] + 1.8, HP[3] - 0.5);
  g.arc(HP[2], HP[3] - 0.5, 1.8, 0, TAU);
  g.fill();
  g.fillStyle = sleeve;
  scRR(g, -9, -4.5, 18, 8.8, 4.4);
  g.fill();
  g.strokeStyle = trim;
  g.lineWidth = 1;
  g.stroke();
  if (badge === 'gold') {
    g.fillStyle = '#f3c43b';
    g.fillRect(-8, -2, 2.6, 4);
    g.fillRect(5.4, -2, 2.6, 4);
  } else if (badge === 'med') {
    g.fillStyle = '#ecfdf5';
    g.fillRect(4.3, -1.2, 2.8, 0.9);
    g.fillRect(5.2, -2.1, 0.9, 2.8);
  }
  g.fillStyle = hair;
  g.beginPath();
  g.arc(0, -1.2, 4.6, 0, TAU);
  g.fill();
  g.fillStyle = '#e5c09e';
  g.beginPath();
  g.arc(0, -4, 2.8, Math.PI * 0.15, Math.PI * 0.85, true);
  g.fill();
  g.restore();
}

// 繪製標準辦公桌（含螢幕、文件與入座人員）
function hqDrawDesk(g, x, y, w, h, opt) {
  const {
    accent = '#7db3e8',
    label = '',
    t = 0,
    idx = 0,
    busy = true,
    sleeve,
    badge,
    papers = false,
    facing = 'N',
  } = opt;
  g.fillStyle = '#222a34';
  g.strokeStyle = accent;
  g.lineWidth = 1.1;
  scRR(g, x - w / 2, y - h / 2, w, h, 3.5);
  g.fill();
  g.stroke();
  // 螢幕與桌面微光
  const mw = Math.min(20, w * 0.44),
    mh = 4;
  const my = facing === 'N' ? y - h / 2 + 3 : y + h / 2 - 7;
  g.fillStyle = '#0c1017';
  g.fillRect(x - mw / 2, my, mw, mh);
  const pulse = 0.65 + 0.3 * Math.sin(t * 3.4 + idx * 1.3);
  g.fillStyle = accent;
  g.globalAlpha = pulse;
  g.fillRect(x - mw / 2 + 1, my + 1, mw - 2, mh - 2);
  g.globalAlpha = 0.12;
  g.fillRect(x - mw / 2 - 2, facing === 'N' ? my + mh : my - 5, mw + 4, 5);
  g.globalAlpha = 1;
  if (papers) {
    g.fillStyle = '#e2e8f0';
    g.fillRect(x + w * 0.22, y - 3, 7, 5);
    g.fillStyle = '#cbd5e1';
    g.fillRect(x + w * 0.25, y - 1, 6, 4);
  }
  const py = facing === 'N' ? y + h / 2 + 9 : y - h / 2 - 9;
  hqDrawStaff(g, x, py, {
    ang: facing === 'N' ? 0 : Math.PI,
    sleeve: sleeve || '#233f63',
    trim: accent,
    t,
    idx,
    busy,
    badge,
  });
  if (label) {
    g.font = '600 8.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillStyle = 'rgba(203,213,225,.82)';
    g.fillText(label, x, facing === 'N' ? y + h / 2 + 19 : y + h / 2 + 4);
  }
}

// ===== 室內道具小工具（各局處共用） =====
function hqTxt(g, s, x, y, col, sz, al) {
  g.font = '600 ' + (sz || 7.5) + 'px ' + FONT;
  g.textAlign = al || 'center';
  g.textBaseline = 'middle';
  g.fillStyle = col || 'rgba(203,213,225,.82)';
  g.fillText(s, x, y);
}
function hqBox(g, x, y, w, h, fill, stroke, r) {
  g.fillStyle = fill;
  scRR(g, x, y, w, h, r === undefined ? 2 : r);
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 1;
    g.stroke();
  }
}
// 紙箱（俯視：封箱膠帶十字）
function hqCrate(g, x, y, s, col) {
  hqBox(g, x - s / 2, y - s / 2, s, s, col || '#a16207', 'rgba(0,0,0,.4)', 1);
  g.fillStyle = 'rgba(254,243,199,.55)';
  g.fillRect(x - s / 2, y - 0.8, s, 1.6);
}
// 對話泡泡（上下浮動；ch 為符號）
function hqBubble(g, x, y, t, col, ch, idx) {
  const by = y - 3 + Math.sin(t * 4 + (idx || 0) * 1.7) * 1.5;
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, by, 5.2, 0, TAU);
  g.moveTo(x - 2, by + 4);
  g.lineTo(x - 4, by + 8);
  g.lineTo(x + 1, by + 4.5);
  g.fill();
  hqTxt(g, ch, x, by + 0.3, '#0b0f15', 7.5);
}
// 電話響鈴弧線
function hqRing(g, x, y, t, col) {
  for (let k = 0; k < 2; k++) {
    const r = 4 + ((t * 1.6 + k * 0.5) % 1) * 7,
      a = 1 - ((t * 1.6 + k * 0.5) % 1);
    g.strokeStyle = col;
    g.globalAlpha = a;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, r, -0.9, 0.9);
    g.moveTo(x - r * Math.cos(0.9), y - r * Math.sin(0.9));
    g.arc(x, y, r, Math.PI + 0.9, Math.PI - 0.9, true);
    g.stroke();
  }
  g.globalAlpha = 1;
}
// 相機閃光
function hqFlash(g, x, y, t, per) {
  const k = (t % (per || 2.4)) / (per || 2.4);
  if (k > 0.12) return;
  const a = 1 - k / 0.12,
    rg = g.createRadialGradient(x, y, 0, x, y, 26);
  rg.addColorStop(0, 'rgba(255,255,255,' + (0.85 * a).toFixed(2) + ')');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(x, y, 26, 0, TAU);
  g.fill();
}
// 民眾／來賓（便服、不同髮色；站立無椅）
const HQ_CIV = ['#4b5563', '#7c2d12', '#365314', '#3f3f46', '#831843', '#1e3a8a'],
  HQ_HAIR = ['#1c1917', '#57534e', '#44403c', '#a8a29e'];
function hqGuest(g, x, y, ang, t, i, pose) {
  hqDrawStaff(g, x, y, {
    ang,
    sleeve: HQ_CIV[i % HQ_CIV.length],
    trim: 'rgba(255,255,255,.25)',
    hair: HQ_HAIR[i % HQ_HAIR.length],
    guest: true,
    t,
    idx: i,
    busy: false,
    chair: false,
    pose: pose || 'stand',
  });
}
// 局處地面分區（防滑地墊、水泥地等）
function hqZone(g, x, y, w, h, fill, edge, lab, labCol) {
  hqBox(g, x, y, w, h, fill, edge, 4);
  if (lab) hqTxt(g, lab, x + w / 2, y + 7, labCol || edge, 7.5);
}
// 案類配色
function hqClsCol(cls) {
  return cls === '火警' ? '#ef4444' : cls === '救護' ? '#38bdf8' : cls === '救助' ? '#f59e0b' : '#94a3b8';
}
// 民力：日常承辦桌（兩席面對面）
function hqDeskCivil(g, x, y, t) {
  hqBox(g, x - 26, y - 8, 52, 16, '#222a34', '#e9a13b', 3);
  g.fillStyle = '#e2e8f0';
  g.fillRect(x - 6, y - 4, 7, 6);
  hqDrawStaff(g, x - 12, y + 17, { sleeve: '#233f63', trim: '#e9a13b', t, idx: 8, busy: true });
  hqDrawStaff(g, x + 12, y - 17, { ang: Math.PI, sleeve: '#233f63', trim: '#7db3e8', t, idx: 9, busy: true });
}
function hqDesk2b(g, x, y, t) {
  hqBox(g, x - 24, y - 7, 48, 13, '#222a34', '#f87171', 3);
  g.fillStyle = '#e2e8f0';
  g.fillRect(x - 14, y - 4, 9, 6);
  hqDrawStaff(g, x, y + 15, { sleeve: '#3b242a', trim: '#f87171', t, idx: 3, busy: true, badge: 'gold' });
}
