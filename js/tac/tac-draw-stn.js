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
  skyMan(g, r);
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
