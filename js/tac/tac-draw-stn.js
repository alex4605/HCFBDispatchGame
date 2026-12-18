// 2D 俯視開設站點繪製（指揮站、集結區、充填區、照護區、檢傷、醫療站、前進指揮所、聯訪處）與氣瓶
// 由 tac-draw-actors.js 拆出：載入順序緊接在 tac-draw-actors.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 2D 俯視開設站點繪製（指揮站、待命集結區、氣瓶充填區、後勤照護區、檢傷區／站、醫療區／站、前進指揮所、聯訪處）=====
// 俯視小人（站點用）：肩膀橢圓＋頭／安全帽；it：'cam' 肩扛攝影機、'mic' 長桿麥克風、'clip' 記錄板、'sit' 坐姿（無帽）
function tacStnMan(g, x, y, a, body, head, it, T, id) {
  const r = 3.1;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.beginPath();
  g.ellipse(0.7, 0.7, r * 0.75, r * 1.15, 0, 0, TAU);
  g.fill();
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, r * 0.7, r * 1.1, 0, 0, TAU);
  g.fill();
  if (it === 'cam') {
    // 肩扛式攝影機（朝前方，右肩）
    g.fillStyle = '#111827';
    g.fillRect(-0.6, r * 0.35, r * 1.9, r * 0.75);
    g.fillStyle = '#374151';
    g.fillRect(r * 1.3, r * 0.42, r * 0.5, r * 0.6);
    if (((T || 0) * 1.7 + (id || 0) * 0.37) % 1 < 0.06) {
      g.fillStyle = 'rgba(254,249,195,.95)';
      g.beginPath();
      g.arc(r * 2.1, r * 0.72, 2.4, 0, TAU);
      g.fill();
    }
  } else if (it === 'mic') {
    // 長桿收音麥克風（毛罩）伸向前方
    g.strokeStyle = '#9ca3af';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(0, -r * 0.6);
    g.lineTo(r * 3.2, -r * 0.9);
    g.stroke();
    g.fillStyle = '#6b7280';
    g.beginPath();
    g.ellipse(r * 3.4, -r * 0.9, 1.6, 0.9, 0, 0, TAU);
    g.fill();
  } else if (it === 'hand') {
    // 手持錄音筆／手機伸向前
    g.fillStyle = '#1f2937';
    g.fillRect(r * 0.6, -r * 0.9, r * 0.9, r * 0.5);
  } else if (it === 'clip') {
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 0.4, -r * 0.5, r * 0.8, r * 1.0);
  }
  g.fillStyle = head;
  g.beginPath();
  g.arc(0, 0, r * 0.55, 0, TAU);
  g.fill();
  g.restore();
}
// 交通錐（俯視）
function tacStnCone(g, x, y) {
  g.fillStyle = '#ea580c';
  g.fillRect(x - 1.8, y - 1.8, 3.6, 3.6);
  g.fillStyle = '#f97316';
  g.beginPath();
  g.arc(x, y, 1.6, 0, TAU);
  g.fill();
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(x, y, 0.65, 0, TAU);
  g.fill();
}
// 一般（非歷史性）案件的簡易分區：沒有帳篷與站體，只是路邊劃一塊地方、放幾樣器材、站著幾個人
function tacStnSimple(g, k, T, B) {
  const ff = '#2b2f36',
    ffH = '#f3c43b',
    ems = '#1e3a8a',
    emsH = '#f8fafc';
  if (k === 'media') {
    // 聯訪區：一條警戒帶隔開，發言人（消防局公關，橘背心）面對一群記者、攝影機與腳架
    g.strokeStyle = 'rgba(250,204,21,.9)';
    g.lineWidth = 1;
    g.setLineDash([2.5, 2]);
    g.beginPath();
    g.moveTo(-22, -6);
    g.lineTo(22, -6);
    g.stroke();
    g.setLineDash([]);
    tacStnCone(g, -22, -6);
    tacStnCone(g, 22, -6);
    tacStnMan(g, 0, -10.5, Math.PI / 2, '#f97316', '#3f2a1d', '', T);
    const pr = [
      [-16, 0, 'cam', '#1f2937'],
      [-9, 3, 'hand', '#475569'],
      [-3, 0.5, 'mic', '#334155'],
      [4, 3.5, 'hand', '#7c2d12'],
      [10, 0, 'cam', '#0f172a'],
      [16, 3, 'hand', '#64748b'],
      [-12, 8.5, '', '#1e40af'],
      [1, 9, 'cam', '#374151'],
      [12, 9, '', '#57534e'],
    ];
    pr.forEach((m, i) => {
      const x = +m[0],
        y = +m[1],
        it = String(m[2]),
        c = String(m[3]);
      const a = Math.atan2(-10.5 - y, -x) + Math.sin(T * 0.7 + i) * 0.08;
      tacStnMan(g, x, y, a, c, i % 3 ? '#1c1917' : '#44403c', it, T, i);
    });
    // 兩具三腳架攝影機
    for (const [x, y] of [
      [-20, 7],
      [20, 7],
    ]) {
      g.strokeStyle = '#9ca3af';
      g.lineWidth = 0.6;
      g.beginPath();
      for (let j = 0; j < 3; j++) {
        const aa = (j * TAU) / 3 + 0.5;
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(aa) * 3, y + Math.sin(aa) * 3);
      }
      g.stroke();
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(-10.5 - y, -x));
      g.fillStyle = '#111827';
      g.fillRect(-1.5, -1.2, 5, 2.4);
      g.restore();
    }
    return true;
  }
  if (k === 'triage') {
    // 檢傷區：四色小防水布鋪在地上、交通錐圈一塊空地，救護員拿檢傷卡站在入口
    const cols = ['#dc2626', '#eab308', '#16a34a', '#334155'];
    for (let j = 0; j < 4; j++) {
      g.save();
      g.translate(-15 + j * 10, 2);
      g.rotate((j - 1.5) * 0.04);
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(-3.6, -5.4, 8, 12);
      g.fillStyle = cols[j];
      g.fillRect(-4, -6, 8, 12);
      g.strokeStyle = 'rgba(255,255,255,.3)';
      g.lineWidth = 0.5;
      g.strokeRect(-4, -6, 8, 12);
      g.restore();
    }
    for (const [x, y] of [
      [-21, -8],
      [21, -8],
      [-21, 11],
      [21, 11],
    ])
      tacStnCone(g, x, y);
    tacStnMan(g, -6, -9.5, Math.PI / 2, ems, emsH, 'clip', T);
    tacStnMan(g, 8, -9.5, Math.PI / 2, ems, emsH, '', T);
    return true;
  }
  if (k === 'treat') {
    // 醫療區：路邊一塊綠色帆布，上面一張擔架（傷患）＋救護包、氧氣瓶，救護員蹲在旁邊處置
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-19, -8, 30, 19);
    g.fillStyle = '#166534';
    g.fillRect(-20, -9, 30, 19);
    g.fillStyle = '#cbd5e1';
    scRR(g, -15, -5, 20, 7, 1.5);
    g.fill();
    g.fillStyle = '#fbbf24';
    g.beginPath();
    g.arc(-12.5, -1.5, 2, 0, TAU);
    g.fill();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-10, -4, 12, 5);
    g.fillStyle = '#ea580c';
    scRR(g, -14, 4, 6, 4, 1);
    g.fill();
    g.fillStyle = '#16a34a';
    scRR(g, -6, 4.5, 8, 2.6, 1.2);
    g.fill();
    tacStnMan(g, 0, 6.5, -Math.PI / 2, ems, emsH, '', T);
    tacStnMan(g, -4, -9, Math.PI / 2, ems, emsH, '', T);
    if ((T * 2.5) % 1 < 0.5) {
      g.fillStyle = '#4ade80';
      g.beginPath();
      g.arc(4, -6.5, 1, 0, TAU);
      g.fill();
    }
    // 一旁待用的長背板
    g.fillStyle = '#facc15';
    scRR(g, 14, -9, 6, 19, 2);
    g.fill();
    return true;
  }
  if (k === 'rehab') {
    // 後勤照護區：幾張摺疊椅、一個保冷箱與一箱瓶裝水，脫下安全帽的隊員坐著補水
    for (let j = 0; j < 3; j++) {
      const x = -15 + j * 9;
      g.fillStyle = '#475569';
      g.fillRect(x - 3, -2, 6, 6);
      tacStnMan(g, x, 1, -Math.PI / 2, ff, '#1c1917', '', T);
      g.fillStyle = ffH;
      g.beginPath();
      g.arc(x + 4, 6.5, 1.8, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#2563eb';
    scRR(g, 12, -6, 8, 6, 1);
    g.fill();
    g.fillStyle = '#f8fafc';
    g.fillRect(12, -6, 8, 1.6);
    g.fillStyle = '#e2e8f0';
    g.fillRect(12, 2, 8, 6);
    g.fillStyle = '#7dd3fc';
    for (let j = 0; j < 6; j++) {
      g.beginPath();
      g.arc(13.6 + (j % 3) * 2.4, 3.6 + Math.floor(j / 3) * 2.6, 0.9, 0, TAU);
      g.fill();
    }
    tacStnMan(g, 4, -9, Math.PI / 2, ems, emsH, 'clip', T);
    return true;
  }
  if (k === 'stage') {
    // 待命集結區：路邊一排交通錐圈出的空位，集結管制員拿記錄板登記到場車組
    for (let j = 0; j < 5; j++) tacStnCone(g, -20 + j * 10, -9);
    g.strokeStyle = 'rgba(255,255,255,.25)';
    g.lineWidth = 0.8;
    g.setLineDash([3, 3]);
    g.strokeRect(-20, -6, 40, 15);
    g.setLineDash([]);
    tacStnMan(g, -12, 2, 0, ff, '#f8fafc', 'clip', T);
    tacStnMan(g, 6, 3, Math.PI, ff, ffH, '', T);
    tacStnMan(g, 11, 1, Math.PI, ff, ffH, '', T);
    return true;
  }
  if (k === 'air') {
    // 氣瓶充填區：一般案件沒有空壓車，只是把備用氣瓶排在防水布上、空瓶另放一邊
    g.fillStyle = '#334155';
    g.fillRect(-20, -8, 26, 16);
    for (let j = 0; j < 8; j++) {
      const x = -18 + (j % 4) * 6,
        y = -6 + Math.floor(j / 4) * 7;
      g.fillStyle = '#facc15';
      scRR(g, x, y, 5, 5, 2.5);
      g.fill();
      g.fillStyle = '#22c55e';
      g.fillRect(x + 1.8, y + 1.8, 1.4, 1.4);
    }
    for (let j = 0; j < 3; j++) {
      g.fillStyle = '#a3a3a3';
      scRR(g, 10 + j * 4, 2, 3.5, 7, 1.7);
      g.fill();
      g.fillStyle = '#ef4444';
      g.fillRect(10.8 + j * 4, 2.6, 1.8, 1.2);
    }
    tacStnMan(g, 13, -6, Math.PI, ff, ffH, '', T);
    return true;
  }
  if (k === 'icp') {
    // 指揮站：一般案件沒有指揮帳篷，只是一張摺疊桌＋戰術白板，指揮官（白帽）與兩名幕僚圍著
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-9, -4, 20, 10);
    g.fillStyle = '#94a3b8';
    g.fillRect(-10, -5, 20, 10);
    g.fillStyle = '#f8fafc';
    g.fillRect(-8, -4, 10, 8);
    g.strokeStyle = '#ef4444';
    g.lineWidth = 0.6;
    g.strokeRect(-6.5, -2.5, 5, 4);
    g.fillStyle = '#1e293b';
    g.fillRect(4, -3, 4, 2.5);
    g.fillStyle = '#38bdf8';
    g.fillRect(4, 1, 4, 2);
    tacStnMan(g, 0, -9, Math.PI / 2, ff, '#f8fafc', 'clip', T);
    tacStnMan(g, -14, 0, 0, ff, '#ef4444', '', T);
    tacStnMan(g, 14, 0, Math.PI, ff, ffH, '', T);
    // 指揮旗
    const wv = Math.sin(T * 6) * 1.2;
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-19, 8);
    g.lineTo(-19, 0);
    g.stroke();
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(-19, 0);
    g.quadraticCurveTo(-15, 1 + wv, -12, 2);
    g.lineTo(-19, 4);
    g.closePath();
    g.fill();
    return true;
  }
  return false;
}

// 俯視快搭帳篷（Pop-up canopy）：方形頂棚、四片三角面板接縫、垂邊與地面陰影；alpha < 1 時可透見棚下
function tacCanopy(g, x, y, w, h, col, edge, alpha) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,.32)';
  g.fillRect(x + 2.5, y + 2.5, w, h);
  g.globalAlpha = alpha === undefined ? 1 : alpha;
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w, y + h);
  g.moveTo(x + w, y);
  g.lineTo(x, y + h);
  g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = edge;
  g.lineWidth = 1.6;
  g.strokeRect(x, y, w, h);
  // 四角立柱與營釘拉繩
  g.fillStyle = '#334155';
  for (const [px, py] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ]) {
    g.fillRect(px - 1, py - 1, 2, 2);
    g.strokeStyle = 'rgba(203,213,225,.4)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + (px === x ? -3 : 3), py + (py === y ? -3 : 3));
    g.stroke();
  }
  g.restore();
}
// 俯視傷患（躺在地墊／擔架上）：身體＋頭，腳邊檢傷色標
function tacStnPat(g, x, y, a, tag) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = '#94a3b8';
  g.fillRect(-4.5, -1.8, 9, 3.6);
  g.fillStyle = '#e0b48a';
  g.beginPath();
  g.arc(-4.6, 0, 1.5, 0, TAU);
  g.fill();
  if (tag) {
    g.fillStyle = tag;
    g.fillRect(3.2, -1.9, 1.8, 3.8);
  }
  g.restore();
}
// 歷史性案件（正式設站）：放大的俯視站點分區，約 ±42 × ±28
function tacStnHist(g, k, T, B) {
  const ff = '#2b2f36',
    ffH = '#f3c43b',
    ems = '#1e3a8a',
    W = '#f8fafc';
  // 分區地面：警戒帶圍界
  const zone = (col) => {
    g.fillStyle = 'rgba(15,23,42,.35)';
    g.fillRect(-42, -27, 84, 54);
    g.strokeStyle = col;
    g.lineWidth = 1.2;
    g.setLineDash([5, 3]);
    g.strokeRect(-42, -27, 84, 54);
    g.setLineDash([]);
  };
  if (k === 'icp') {
    // 指揮站：兩頂相連橘色指揮帳（棚下透見指揮桌與狀況板）、指揮車位、各組幕僚
    zone('rgba(245,158,11,.8)');
    g.fillStyle = '#64748b';
    g.fillRect(-30, -12, 24, 9);
    g.fillStyle = W;
    g.fillRect(-28, -11, 10, 7);
    g.fillStyle = '#38bdf8';
    g.fillRect(-16, -10, 4, 3);
    g.fillRect(-11, -10, 4, 3);
    g.fillStyle = '#e2e8f0';
    g.fillRect(-36, -22, 30, 4);
    tacCanopy(g, -38, -24, 34, 30, 'rgba(251,191,36,.22)', '#f59e0b', 1);
    tacStnMan(g, -18, -1, -Math.PI / 2, ff, W, 'clip', T);
    tacStnMan(g, -28, -1, -Math.PI / 2, ff, '#ef4444', '', T);
    tacStnMan(g, -10, -1, -Math.PI / 2, ff, '#22c55e', '', T);
    tacStnMan(g, -31, -15, 0, ff, '#3b82f6', '', T);
    // 指揮車停車格與白板架
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 0.8;
    g.strokeRect(4, -22, 34, 16);
    g.fillStyle = '#7f1d1d';
    g.fillRect(7, -20, 28, 12);
    g.fillStyle = '#fca5a5';
    g.fillRect(28, -19, 5, 10);
    g.fillStyle = W;
    g.fillRect(8, 6, 22, 3);
    tacStnMan(g, 19, 13, -Math.PI / 2, ff, ffH, '', T);
    tacStnMan(g, 33, 2, Math.PI, ff, W, 'clip', T);
    const wv = Math.sin(T * 6) * 1.6;
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-40, 24);
    g.lineTo(-40, 12);
    g.stroke();
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.moveTo(-40, 12);
    g.quadraticCurveTo(-35, 13 + wv, -31, 14);
    g.lineTo(-40, 17);
    g.closePath();
    g.fill();
    return true;
  }
  if (k === 'stage') {
    // 待命集結區：畫線停車格（部分停有待命車輛）、報到帳與集結管制員
    zone('rgba(250,204,21,.75)');
    g.strokeStyle = 'rgba(255,255,255,.4)';
    g.lineWidth = 0.8;
    for (let i = 0; i <= 5; i++) {
      g.beginPath();
      g.moveTo(-40 + i * 13, -24);
      g.lineTo(-40 + i * 13, 4);
      g.stroke();
    }
    const vc = ['#c8332c', '#eef2f6', '#c8332c', null, '#c8332c'];
    vc.forEach((col, i) => {
      if (!col) return;
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(-37 + i * 13 + 1, -21 + 1, 8, 22);
      g.fillStyle = col;
      g.fillRect(-37 + i * 13, -21, 8, 22);
      g.fillStyle = col === '#eef2f6' ? '#c8332c' : W;
      g.fillRect(-37 + i * 13, -21, 8, 5);
    });
    tacCanopy(g, 26, -22, 14, 14, 'rgba(250,204,21,.55)', '#eab308', 1);
    for (let i = 0; i < 6; i++) tacStnCone(g, -38 + i * 15, 10);
    tacStnMan(g, 20, 18, -Math.PI / 2, ff, W, 'clip', T);
    tacStnMan(g, -10, 19, Math.PI, ff, ffH, '', T);
    tacStnMan(g, -3, 21, Math.PI, ff, ffH, '', T);
    return true;
  }
  if (k === 'air') {
    // 氣瓶充填區：空氣瓶組拖車（高壓氣瓶排）、防爆充填櫃、滿瓶／空瓶分區架
    zone('rgba(56,189,248,.75)');
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-37, -21, 36, 22);
    g.fillStyle = '#475569';
    g.fillRect(-38, -22, 36, 22);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        g.fillStyle = '#9ca3af';
        g.beginPath();
        g.arc(-33 + i * 7, -16 + j * 6.5, 2.6, 0, TAU);
        g.fill();
      }
    g.fillStyle = '#334155';
    g.fillRect(4, -22, 12, 16);
    g.fillStyle = '#38bdf8';
    g.beginPath();
    g.arc(10, -14, 3, 0, TAU);
    g.fill();
    g.fillStyle = (T * 2) % 1 < 0.6 ? '#22c55e' : '#15803d';
    g.fillRect(13, -21, 2, 2);
    // 滿瓶（黃綠標）／空瓶（紅標）
    for (let i = 0; i < 8; i++) {
      g.fillStyle = '#facc15';
      scRR(g, 20 + (i % 4) * 5, -22 + Math.floor(i / 4) * 9, 4, 8, 2);
      g.fill();
      g.fillStyle = '#22c55e';
      g.fillRect(20.8 + (i % 4) * 5, -21 + Math.floor(i / 4) * 9, 2.4, 1.4);
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = '#a3a3a3';
      scRR(g, -36 + i * 5, 8, 4, 8, 2);
      g.fill();
      g.fillStyle = '#ef4444';
      g.fillRect(-35.2 + i * 5, 9, 2.4, 1.4);
    }
    tacStnMan(g, 10, 2, -Math.PI / 2, ff, ffH, '', T);
    tacStnMan(g, 26, 14, Math.PI, ff, ffH, '', T);
    g.fillStyle = W;
    g.font = '600 6px ' + FONT;
    g.textAlign = 'center';
    g.fillText('滿瓶', 29, -2);
    g.fillText('空瓶', -24, 22);
    return true;
  }
  if (k === 'rehab') {
    // 後勤照護區：兩頂相連遮陽帳（棚下透見座椅與休息隊員）、噴霧降溫扇、補水桌、救護員量測生命徵象
    zone('rgba(167,139,250,.8)');
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 4; j++) {
        const x = -34 + j * 9,
          y = -16 + i * 14;
        g.fillStyle = '#475569';
        g.fillRect(x - 3, y - 3, 6, 6);
        tacStnMan(g, x, y, i ? -Math.PI / 2 : Math.PI / 2, ff, '#1c1917', '', T, j);
      }
    tacCanopy(g, -40, -24, 40, 34, 'rgba(196,181,253,.2)', '#8b5cf6', 1);
    g.fillStyle = W;
    g.fillRect(6, -22, 10, 20);
    g.fillStyle = '#38bdf8';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(11, -19 + i * 4, 1.4, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.arc(28, -12, 6, 0, TAU);
    g.fill();
    g.strokeStyle = '#bae6fd';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let j = 0; j < 3; j++) {
      const a = T * 11 + (j * TAU) / 3;
      g.moveTo(28, -12);
      g.lineTo(28 + Math.cos(a) * 5, -12 + Math.sin(a) * 5);
    }
    g.stroke();
    for (let j = 0; j < 4; j++) {
      const q = (T * 0.8 + j / 4) % 1;
      g.fillStyle = 'rgba(186,230,253,' + (0.4 * (1 - q)).toFixed(2) + ')';
      g.beginPath();
      g.arc(28 - q * 26, -12 + Math.sin(j) * 4, 2 + q * 5, 0, TAU);
      g.fill();
    }
    tacStnMan(g, 10, 14, Math.PI, ems, W, 'clip', T);
    tacStnMan(g, 30, 14, Math.PI, ff, ffH, '', T);
    return true;
  }
  if (k === 'triage') {
    // 檢傷站：入口漏斗（交通錐）→ 檢傷官 → 紅黃綠黑四色分區地墊，各區躺有已檢傷傷患與插旗
    zone('rgba(250,204,21,.8)');
    tacStnCone(g, -40, -10);
    tacStnCone(g, -40, 10);
    tacStnCone(g, -30, -5);
    tacStnCone(g, -30, 5);
    tacStnMan(g, -34, 0, 0, ems, W, 'clip', T);
    tacStnMan(g, -24, -14, 0, ems, W, '', T, 1);
    const cols = ['#dc2626', '#eab308', '#16a34a', '#1f2937'];
    for (let j = 0; j < 4; j++) {
      const x = -20 + j * 15;
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(x + 1, -23, 13, 48);
      g.fillStyle = cols[j];
      g.globalAlpha = 0.85;
      g.fillRect(x, -24, 13, 48);
      g.globalAlpha = 1;
      g.fillStyle = W;
      g.fillRect(x + 1, -27, 1, 5);
      g.fillStyle = cols[j];
      g.fillRect(x + 2, -27, 4, 2.5);
      const n = [3, 3, 2, 1][j];
      for (let i = 0; i < n; i++) tacStnPat(g, x + 6.5, -14 + i * 12, Math.PI / 2, cols[j] === '#1f2937' ? '#111' : W);
    }
    tacStnMan(g, 3, 14, Math.PI, ems, W, '', T, 2);
    tacStnMan(g, -11, 2, 0, ems, W, '', T, 3);
    return true;
  }
  if (k === 'treat') {
    // 醫療站：充氣式醫療帳（半透明頂棚可見棚下擔架床）、紅十字、生理監視器、醫護穿梭
    zone('rgba(52,211,153,.8)');
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const x = -30 + j * 15,
          y = -14 + i * 18;
        g.fillStyle = '#cbd5e1';
        g.fillRect(x - 5.5, y - 3, 11, 6);
        tacStnPat(g, x, y, 0, i ? '#eab308' : '#dc2626');
        g.fillStyle = (T * 2 + i + j) % 1 < 0.5 ? '#4ade80' : '#166534';
        g.fillRect(x + 6, y - 2, 2, 2);
      }
    // 充氣帳：圓角白色頂棚＋拱肋＋紅十字
    g.save();
    g.fillStyle = 'rgba(0,0,0,.3)';
    scRR(g, -38, -23, 46, 46, 7);
    g.fill();
    g.globalAlpha = 0.42;
    g.fillStyle = '#f1f5f9';
    scRR(g, -40, -25, 46, 46, 7);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 1.6;
    scRR(g, -40, -25, 46, 46, 7);
    g.stroke();
    g.strokeStyle = 'rgba(148,163,184,.8)';
    g.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(-40 + i * 11.5, -25);
      g.lineTo(-40 + i * 11.5, 21);
      g.stroke();
    }
    g.fillStyle = 'rgba(220,38,38,.85)';
    g.fillRect(-19, -6, 4, 12);
    g.fillRect(-23, -2, 12, 4);
    g.restore();
    tacStnMan(g, -22, 4, -Math.PI / 2, ems, W, '', T, 1);
    tacStnMan(g, -8, -5, Math.PI / 2, W, '#e5e7eb', '', T, 2);
    // 帳外：後送救護車排隊點
    g.fillStyle = '#eef2f6';
    g.fillRect(16, -20, 22, 10);
    g.fillStyle = '#c8332c';
    g.fillRect(16, -16, 22, 2);
    g.fillStyle = '#1e293b';
    g.fillRect(33, -19, 4, 8);
    for (let i = 0; i < 3; i++) tacStnCone(g, 14 + i * 12, 2);
    tacStnMan(g, 26, 14, -Math.PI / 2, ems, W, 'clip', T, 3);
    return true;
  }
  if (k === 'media') {
    // 聯訪處：新聞背板與發言台、記者區兩排座位、後方攝影機架高台，警戒帶隔開
    zone('rgba(250,204,21,.8)');
    g.fillStyle = '#1d4ed8';
    g.fillRect(-26, -25, 52, 4);
    g.fillStyle = '#93c5fd';
    g.fillRect(-20, -24, 40, 1.5);
    g.fillStyle = '#94a3b8';
    g.fillRect(-4, -18, 8, 5);
    tacStnMan(g, 0, -20, Math.PI / 2, '#f97316', '#3f2a1d', '', T);
    tacStnMan(g, -12, -19, Math.PI / 2, ff, W, '', T, 1);
    tacStnMan(g, 12, -19, Math.PI / 2, '#1e3a8a', '#1e3a8a', '', T, 2);
    g.strokeStyle = 'rgba(250,204,21,.9)';
    g.lineWidth = 1;
    g.setLineDash([2.5, 2]);
    g.beginPath();
    g.moveTo(-40, -9);
    g.lineTo(40, -9);
    g.stroke();
    g.setLineDash([]);
    const it = ['hand', 'mic', 'hand', '', 'hand', 'mic', 'hand'];
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 7; i++) {
        const x = -30 + i * 10,
          y = -2 + r * 9;
        tacStnMan(
          g,
          x,
          y,
          -Math.PI / 2,
          ['#1f2937', '#475569', '#7c2d12', '#334155'][(i + r) % 4],
          '#1c1917',
          it[(i + r * 3) % 7],
          T,
          i + r * 7,
        );
      }
    // 攝影機架高台
    g.fillStyle = '#57534e';
    g.fillRect(-36, 17, 72, 8);
    for (let i = 0; i < 6; i++) {
      const x = -30 + i * 12;
      g.save();
      g.translate(x, 21);
      g.rotate(-Math.PI / 2);
      g.fillStyle = '#111827';
      g.fillRect(-1.5, -1.5, 6, 3);
      g.restore();
      if ((T * 1.3 + i * 0.37) % 1 < 0.05) {
        g.fillStyle = 'rgba(254,249,195,.9)';
        g.beginPath();
        g.arc(x, 15, 3, 0, TAU);
        g.fill();
      }
    }
    return true;
  }
  if (k === 'morgue') {
    // 遺體暫時放置處：不透明深灰隱私圍幕帳篷、入口遮蔽屏風、黑色檢傷標記與警戒員警
    zone('rgba(148,163,184,.72)');
    tacCanopy(g, -35, -22, 48, 44, '#334155', '#94a3b8', 0.96);
    // 隱私遮蔽屏風（阻隔媒體與外部視線）
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(18, -20);
    g.lineTo(18, 12);
    g.moveTo(18, 12);
    g.lineTo(28, 12);
    g.stroke();
    // 帳頂黑色檢傷標誌與識別編號牌
    g.fillStyle = '#0f172a';
    g.fillRect(-25, -8, 28, 16);
    g.strokeStyle = '#64748b';
    g.lineWidth = 1;
    g.strokeRect(-25, -8, 28, 16);
    g.fillStyle = '#e2e8f0';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MORGUE', -11, 0);
    // 入口三角錐與警戒值守員警＋紀錄人員
    tacStnCone(g, 24, -18);
    tacStnCone(g, 34, -18);
    tacStnMan(g, 29, -4, Math.PI / 2, '#1e3a8a', '#0f172a', 'clip', T, 1);
    tacStnMan(g, 30, 18, -Math.PI / 2, '#1e3a8a', '#0f172a', '', T, 2);
    return true;
  }
  return false;
}

function tacStnDraw(g, k, cx, cy, T, B, inc) {
  // 一般案件：不設站，只是簡易劃設的分區（不畫底板）
  // 歷史性案件：正式設站，放大的俯視站點分區
  const hist = typeof tacIsHistoric === 'function' && tacIsHistoric(inc, B);
  if (k !== 'fwd') {
    g.save();
    g.translate(cx, cy);
    const ok = hist ? tacStnHist(g, k, T, B) : tacStnSimple(g, k, T, B);
    g.restore();
    if (ok) return;
  }
  g.save();
  g.translate(cx, cy);
  // 地面陰影墊
  g.fillStyle = 'rgba(0,0,0,.35)';
  scRR(g, -24, -13, 48, 28, 4);
  g.fill();
  if (k === 'fwd') {
    // 前進指揮所：戰術地墊＋行動管制白板＋備用氣瓶束（數量對應 B.fwd.stock）
    g.fillStyle = '#134e4a';
    scRR(g, -20, -11, 40, 22, 3);
    g.fill();
    g.strokeStyle = '#5eead4';
    g.lineWidth = 1.2;
    scRR(g, -20, -11, 40, 22, 3);
    g.stroke();
    // 管制白板
    g.fillStyle = '#f1f5f9';
    g.fillRect(-17, -8, 14, 10);
    g.fillStyle = '#0f172a';
    g.fillRect(-15, -6, 10, 1.5);
    g.fillRect(-15, -3, 8, 1.5);
    g.fillRect(-15, 0, 9, 1.5);
    // 備用 SCBA 氣瓶束
    const nCyl = B && B.st && B.st.air ? 6 : B && B.fwd ? Math.max(0, Math.min(6, B.fwd.stock)) : 4;
    for (let j = 0; j < nCyl; j++) {
      const r = j % 3,
        cl2 = Math.floor(j / 3);
      g.fillStyle = '#facc15';
      g.beginPath();
      g.arc(3 + r * 5.5, -5 + cl2 * 7, 2.2, 0, TAU);
      g.fill();
      g.fillStyle = '#22c55e';
      g.beginPath();
      g.arc(3 + r * 5.5, -5 + cl2 * 7, 0.8, 0, TAU);
      g.fill();
    }
    // 無線電桌
    g.fillStyle = '#38bdf8';
    g.fillRect(-15, 4, 10, 4);
  } else {
    g.fillStyle = '#9d9a92';
    scRR(g, -14, -10, 28, 20, 3);
    g.fill();
  }
  g.restore();
}
// ===== 2D 桶裝瓦斯鋼瓶繪製（室內待搬／過熱警告／人員搬運中／屋外已安全移出）=====
function tacGasCylDraw(g, x, y, sc, state, T) {
  g.save();
  g.translate(x, y);
  g.scale(sc, sc);
  if (state === 'hot' || state === 'room') {
    const pul = 0.5 + 0.5 * Math.sin(T * (state === 'hot' ? 9 : 4));
    g.strokeStyle =
      state === 'hot'
        ? 'rgba(239,68,68,' + (0.55 + 0.4 * pul).toFixed(2) + ')'
        : 'rgba(245,158,11,' + (0.45 + 0.35 * pul).toFixed(2) + ')';
    g.lineWidth = state === 'hot' ? 2.4 : 1.8;
    g.beginPath();
    g.arc(0, 0, 11 + pul * 2.5, 0, TAU);
    g.stroke();
  } else if (state === 'safe') {
    g.fillStyle = 'rgba(22,163,74,.24)';
    g.beginPath();
    g.arc(0, 0, 13, 0, TAU);
    g.fill();
    g.strokeStyle = '#4ade80';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, 13, 0, TAU);
    g.stroke();
  }
  // 鋼瓶主體（台灣常見灰色桶裝瓦斯）
  g.fillStyle = '#9ca3af';
  scRR(g, -5.5, -7, 11, 15, 4.5);
  g.fill();
  g.fillStyle = '#d1d5db';
  g.fillRect(-3.5, -4, 2.5, 9); // 金屬高光
  g.strokeStyle = '#374151';
  g.lineWidth = 1;
  scRR(g, -5.5, -7, 11, 15, 4.5);
  g.stroke();
  // 護圈與紅色閥門
  g.fillStyle = '#4b5563';
  scRR(g, -4, -9.5, 8, 3.2, 1.2);
  g.fill();
  g.fillStyle = state === 'safe' ? '#22c55e' : '#ef4444';
  g.beginPath();
  g.arc(0, -8, 2, 0, TAU);
  g.fill();
  // 底部標籤
  if (state !== 'carry') {
    g.font = '600 9.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const lb = state === 'safe' ? '✓ 瓦斯已移出' : state === 'hot' ? '🔥瓦斯過熱' : '瓦斯桶';
    const tw = g.measureText(lb).width + 6;
    g.fillStyle = 'rgba(16,16,14,.84)';
    scRR(g, -tw / 2, 10, tw, 12, 2.5);
    g.fill();
    g.fillStyle = state === 'safe' ? '#4ade80' : state === 'hot' ? '#ff6a5a' : '#fbbf24';
    g.fillText(lb, 0, 11);
  }
  g.restore();
}
