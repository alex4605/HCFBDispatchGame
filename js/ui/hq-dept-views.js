// 局本部行政與統籌科室即時俯視圖（執勤戰情室、秘書室、會計室、民力運用科）與統一繪製入口
'use strict';
// 1) 執勤戰情室（stats）：案件影像牆＋GIS 熱區沙盤＋AAR 覆盤區
function drawDeptStats(g, W, H, t) {
  const st = statsEnsure();
  const T = st.tot || { ok: 0, fail: 0, arrN: 0, arrSum: 0 };
  const total = T.ok + T.fail;
  const rate = total ? Math.round((T.ok / total) * 100) : 100;
  const avgArr = T.arrN ? Math.round(T.arrSum / T.arrN) : 0;
  const heatOn = mapHeatOn;
  const nInc = S.inc.length,
    histN = st.hist ? st.hist.length : 0,
    surge = nInc >= 3,
    debrief = !nInc && histN > 0;
  hqDeptShell(g, W, H, {
    accent: surge ? '#ef4444' : heatOn ? '#f97316' : '#7db3e8',
    wallTitle: '執勤戰情分析室 · GIS 決策牆',
    wallSub: '累計 ' + total + ' 案 · 結案率 ' + rate + '% · 平均到場 ' + (avgArr ? avgArr + 's' : '—'),
    wallColor: heatOn ? '#fb923c' : '#7db3e8',
    leftTxt: '在席：戰情官 1 · 分析師 ' + (surge ? 3 : 2) + ' · AAR ' + histN + ' 筆',
    rightTxt: surge
      ? '多案併發 ' + nInc + ' 件 · 全員進駐'
      : debrief
        ? 'AAR 覆盤進行中'
        : heatOn
          ? '熱區圖層 啟用中'
          : '熱區圖層 待命',
    rightColor: surge ? '#f87171' : heatOn ? '#fb923c' : debrief ? '#7db3e8' : '#9d9a92',
  });

  // 北牆下方：進行中案件影像牆（一格一案，依案類著色；3 分鐘內新案閃框）
  const vx0 = 14,
    vy = 43,
    vw = Math.min(W * 0.58, 210),
    tw0 = vw / 6;
  hqBox(g, vx0 - 2, vy - 2, vw + 4, 19, '#05080c', null, 2);
  for (let i = 0; i < 6; i++) {
    const it = S.inc[i],
      x = vx0 + i * tw0 + 1;
    if (!it) {
      hqBox(g, x, vy, tw0 - 2, 15, '#0d141d', 'rgba(255,255,255,.05)', 1.5);
      continue;
    }
    const kd = KIND[it.k],
      col = hqClsCol(kd ? kd.cls : ''),
      fresh = S.t - (it.t0 || 0) < 180 && Math.sin(t * 8) > 0;
    hqBox(g, x, vy, tw0 - 2, 15, '#0d141d', fresh ? '#fde68a' : col, 1.5);
    g.globalAlpha = 0.28 + 0.12 * Math.sin(t * 3 + i);
    g.fillStyle = col;
    g.fillRect(x + 1, vy + 1, tw0 - 4, 13);
    g.globalAlpha = 1;
    // 影像內容：火焰／十字／三角
    const cx = x + (tw0 - 2) / 2,
      cy = vy + 7.5;
    g.fillStyle = col;
    if (kd && kd.cls === '火警') {
      const f = 1 + 0.18 * Math.sin(t * 11 + i);
      g.beginPath();
      g.moveTo(cx, cy - 5 * f);
      g.quadraticCurveTo(cx + 4, cy, cx, cy + 4);
      g.quadraticCurveTo(cx - 4, cy, cx, cy - 5 * f);
      g.fill();
    } else if (kd && kd.cls === '救護') {
      g.fillRect(cx - 1.2, cy - 4, 2.4, 8);
      g.fillRect(cx - 4, cy - 1.2, 8, 2.4);
    } else {
      g.beginPath();
      g.moveTo(cx, cy - 4.5);
      g.lineTo(cx + 4.5, cy + 3.5);
      g.lineTo(cx - 4.5, cy + 3.5);
      g.fill();
    }
  }

  // 中央發光 GIS 熱區沙盤桌
  const tx = W * 0.34,
    ty = 113,
    tw = Math.min(132, W * 0.4),
    th = 56;
  g.fillStyle = '#121c27';
  g.strokeStyle = heatOn ? '#f97316' : 'rgba(125,179,232,.55)';
  g.lineWidth = heatOn ? 1.8 : 1.2;
  scRR(g, tx - tw / 2, ty - th / 2, tw, th, 6);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(125,179,232,.14)';
  g.lineWidth = 0.7;
  for (let gx = tx - tw / 2 + 16; gx < tx + tw / 2; gx += 16) {
    g.beginPath();
    g.moveTo(gx, ty - th / 2 + 4);
    g.lineTo(gx, ty + th / 2 - 4);
    g.stroke();
  }
  const gridN = typeof N === 'number' && N > 0 ? N : 80;
  const buckets = new Map();
  if (Array.isArray(st.heat)) {
    for (const p of st.heat) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const bx = Math.floor(p.x / 3);
      const by = Math.floor(p.y / 3);
      const bk = bx + ',' + by;
      const cur = buckets.get(bk);
      if (cur) cur.n++;
      else buckets.set(bk, { bx, by, n: 1 });
    }
  } else if (st.heat && typeof st.heat === 'object') {
    for (const k of Object.keys(st.heat)) {
      const [bx, by] = k.split(',').map(Number);
      const n = Number(st.heat[k]);
      if (Number.isFinite(bx) && Number.isFinite(by) && Number.isFinite(n) && n > 0) {
        buckets.set(k, { bx, by, n });
      }
    }
  }
  let maxH = 1;
  for (const b of buckets.values()) if (b.n > maxH) maxH = b.n;
  for (const b of buckets.values()) {
    const px = tx - tw / 2 + 8 + (Math.max(0, Math.min(gridN, b.bx * 3)) / gridN) * (tw - 16);
    const py = ty - th / 2 + 8 + (Math.max(0, Math.min(gridN, b.by * 3)) / gridN) * (th - 16);
    const r = 3 + (b.n / maxH) * 6.5;
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(r) || r <= 0.5) continue;
    const rg = g.createRadialGradient(px, py, 0.5, px, py, r);
    rg.addColorStop(0, heatOn ? 'rgba(249,115,22,.85)' : 'rgba(233,161,59,.7)');
    rg.addColorStop(1, 'rgba(249,115,22,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
  }
  // 進行中案件：沙盤上的脈動標記
  for (const it of S.inc.slice(0, 8)) {
    const ix = it.x,
      iy = it.y;
    if (!Number.isFinite(ix) || !Number.isFinite(iy)) continue;
    const px = tx - tw / 2 + 8 + (ix / gridN) * (tw - 16),
      py = ty - th / 2 + 8 + (iy / gridN) * (th - 16),
      k = (t * 1.2 + ix * 0.1) % 1;
    g.strokeStyle = hqClsCol(KIND[it.k] ? KIND[it.k].cls : '');
    g.globalAlpha = 1 - k;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(px, py, 2 + k * 7, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
  }
  const sy = ty - th / 2 + 6 + ((t * 22) % (th - 12));
  g.strokeStyle = heatOn ? 'rgba(251,146,60,.45)' : 'rgba(125,179,232,.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(tx - tw / 2 + 4, sy);
  g.lineTo(tx + tw / 2 - 4, sy);
  g.stroke();
  hqDrawStaff(g, tx - 26, ty - th / 2 - 9, { ang: Math.PI, sleeve: '#1f3654', trim: '#7db3e8', t, idx: 1, busy: true });
  hqDrawStaff(g, tx + 24, ty + th / 2 + 9, {
    sleeve: '#1f3654',
    trim: '#f59e0b',
    t,
    idx: 2,
    busy: true,
    badge: 'gold',
  });
  // 多案併發：第三名分析師站到影像牆前指揮
  if (surge)
    hqDrawStaff(g, vx0 + vw * (0.5 + 0.3 * Math.sin(t * 0.6)), vy + 26, {
      sleeve: '#1f3654',
      trim: '#f87171',
      t,
      idx: 3,
      chair: false,
      pose: 'point',
    });

  // 右側 AAR 覆盤區：投影幕＋座椅；無案件且有紀錄時開覆盤會
  const ax = W * 0.79,
    sw = Math.min(70, W * 0.24);
  hqBox(g, ax - sw / 2, 44, sw, 5, '#e5e7eb', null, 1);
  g.fillStyle = debrief ? 'rgba(125,179,232,.16)' : 'rgba(255,255,255,.03)';
  g.beginPath();
  g.moveTo(ax - sw / 2, 49);
  g.lineTo(ax + sw / 2, 49);
  g.lineTo(ax + sw / 2 - 6, 92);
  g.lineTo(ax - sw / 2 + 6, 92);
  g.fill();
  if (debrief) {
    // 投影中的時間軸長條
    for (let i = 0; i < 5; i++) {
      const w = (sw - 20) * (0.3 + 0.6 * Math.abs(Math.sin(i * 1.7 + Math.floor(t / 3))));
      g.fillStyle = i % 2 ? '#7db3e8' : '#5dcaa5';
      g.globalAlpha = 0.55;
      g.fillRect(ax - sw / 2 + 10, 56 + i * 6, w, 3);
    }
    g.globalAlpha = 1;
    hqDrawStaff(g, ax - sw / 2 - 4, 72, {
      ang: Math.PI / 2,
      sleeve: '#1f3654',
      trim: '#f59e0b',
      t,
      idx: 4,
      chair: false,
      pose: 'point',
      badge: 'gold',
    });
  }
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++) {
      const cx = ax - 22 + c * 22,
        cy = 118 + r * 26,
        seated = debrief && (r * 3 + c) % 2 === 0;
      if (seated) hqDrawStaff(g, cx, cy, { sleeve: '#25384f', trim: '#7db3e8', t, idx: 5 + c + r, busy: false });
      else hqBox(g, cx - 7, cy + 3, 14, 6, '#232933', '#485466', 2.5);
    }
  hqTxt(g, debrief ? 'AAR 覆盤會' : 'AAR 覆盤區', ax, 165, debrief ? '#9ecbf2' : 'rgba(157,154,146,.6)');
}

// 2) 秘書室（sec）：接待大廳＋捐贈點收區＋密集檔案庫
function drawDeptSec(g, W, H, t) {
  const dons = S.donations || [];
  const done = S.donDone || [];
  const donCh = Math.round(econDonChance() * 100);
  const hasSave = !!saveNewest();
  const nd = dons.length;
  hqDeptShell(g, W, H, {
    accent: nd ? '#e9a13b' : '#7db3e8',
    wallTitle: '秘書室 · 捐贈辦理與檔案管制',
    wallSub: '日捐贈觸發率 ' + donCh + '% · 已受理捐贈 ' + done.length + ' 案',
    wallColor: nd ? '#f59e0b' : '#9ecbf2',
    leftTxt: '在席：主任秘書 1 · 行政承辦 2' + (nd ? ' · 來賓 ' + Math.min(3, nd) + ' 位' : ''),
    rightTxt: nd ? '捐贈點交中 · 待審 ' + nd + ' 件' : '捐贈公文全數辦結',
    rightColor: nd ? '#f59e0b' : '#5dcaa5',
  });
  // 北牆：捐贈芳名榮譽牌
  for (let i = 0; i < 8; i++) {
    const filled = i < done.length;
    hqBox(
      g,
      14 + i * 22,
      42,
      18,
      8,
      filled ? 'rgba(245,158,11,.35)' : 'rgba(255,255,255,.05)',
      filled ? '#f59e0b' : 'rgba(255,255,255,.1)',
      2,
    );
  }
  // 南側大門與迎賓地墊
  const dx0 = 26;
  g.fillStyle = '#10141a';
  g.fillRect(dx0, H - 26, 44, 6);
  hqBox(g, dx0 + 4, H - 38, 36, 10, '#3f1d1d', 'rgba(248,113,113,.35)', 2);
  // 接待櫃台（L 型）＋接待員
  hqBox(g, 14, 106, 78, 11, '#3b2f25', '#a8805a', 3);
  hqBox(g, 82, 80, 10, 37, '#3b2f25', '#a8805a', 3);
  hqDrawStaff(g, 50, 96, { ang: Math.PI, sleeve: '#2b3d54', trim: '#e9a13b', t, idx: 1, busy: !!nd });
  hqTxt(g, '接待櫃台', 46, 72, 'rgba(203,213,225,.7)');
  if (nd) hqGuest(g, 44, 128, 0, t, 0, 'hold'); // 櫃台前辦理登記的來賓

  // 中央捐贈點收區：棧板、紙箱、大型捐贈支票板與拍照
  const cx0 = W * 0.31,
    cw = W * 0.37;
  if (nd) {
    g.setLineDash([3, 3]);
    g.strokeStyle = 'rgba(245,158,11,.55)';
    g.lineWidth = 1;
    g.strokeRect(cx0, 58, cw, 108);
    g.setLineDash([]);
  }
  if (!nd) hqSecOffice(g, cx0, cw, t);
  else {
    hqTxt(g, '捐贈點交儀式', cx0 + cw / 2, 64, '#fbbf24');
    // 支票板（畫架）
    const bx = cx0 + cw / 2;
    hqBox(g, bx - 28, 72, 56, 16, '#fef3c7', '#d97706', 2);
    hqTxt(g, '捐 贈', bx, 80, '#92400e', 8);
    // 棧板與紙箱（依待辦件數）
    for (let i = 0; i < Math.min(3, nd); i++) {
      const px = cx0 + 14 + i * ((cw - 28) / 2.2),
        py = 142;
      hqBox(g, px - 10, py - 10, 20, 20, '#78716c', 'rgba(0,0,0,.4)', 1);
      hqCrate(g, px - 4, py - 4, 9, i % 2 ? '#b45309' : '#a16207');
      hqCrate(g, px + 4, py + 3, 9, '#92400e');
      if (i === 1) {
        // AED 捐贈箱
        hqBox(g, px + 1, py - 9, 8, 6, '#16a34a', null, 1);
      }
    }
    // 主任秘書與捐贈者握手合影＋攝影
    hqDrawStaff(g, bx - 11, 104, {
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
      badge: 'gold',
    });
    hqGuest(g, bx + 11, 104, 0, t, 3, 'hold');
    if (nd > 1) hqGuest(g, bx + 28, 112, -0.3, t, 1);
    hqGuest(g, bx - 4, 124, Math.PI, t, 5, 'hold'); // 攝影
    hqFlash(g, bx - 4, 118, t, 2.6);
  }

  // 右側密集式檔案庫：手搖移動櫃（存檔時走道緩慢移動，承辦人在走道歸檔）
  const ax = W * 0.73,
    aw = W - 14 - ax,
    n = 5,
    shw = aw / (n + 1.2);
  hqTxt(g, hasSave ? '檔案庫 · 歸檔中' : '檔案庫', ax + aw / 2, 58, hasSave ? '#6ee7b7' : '#94a3b8');
  const gap = hasSave ? (Math.sin(t * 0.35) * 0.5 + 0.5) * (n - 1) : 1;
  for (let i = 0; i < n; i++) {
    const x = ax + i * shw + (i > gap ? shw * 1.2 : 0);
    hqBox(g, x, 66, shw - 2, 92, '#2a3340', '#475569', 1.5);
    for (let k = 0; k < 7; k++) {
      g.fillStyle = ['#64748b', '#94a3b8', '#b45309', '#475569'][(i + k) % 4];
      g.fillRect(x + 2, 70 + k * 12, shw - 6, 7);
    }
    // 轉輪
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(x + (shw - 2) / 2, 160, 2.5, 0, TAU);
    g.stroke();
  }
  if (hasSave) {
    const ix = ax + (Math.floor(gap) + 1) * shw + shw * 0.1;
    hqDrawStaff(g, ix, 112 + Math.sin(t * 0.9) * 22, {
      ang: Math.PI / 2,
      sleeve: '#25384f',
      trim: '#7db3e8',
      t,
      idx: 4,
      chair: false,
      pose: 'hold',
    });
  }
}

/** 秘書室平時：歷任局長照片、主任秘書辦公桌、局長信箱（今日來信數，老局長來信那天有金色信封）、會客沙發 */
function hqSecOffice(g, x, w, t) {
  // 歷任局長照片（老局長那張在最右；續聘後加上你的）
  const renew = S.term && S.term.n >= 2;
  const nF = renew ? 4 : 3;
  // 臨危受命：最右邊是一格空的框，續聘後才掛上你的
  const gap = legacyRescue() ? (renew ? nF - 2 : nF - 1) : -1;
  hqTxt(g, '歷任局長', x + w / 2, 60, 'rgba(203,213,225,.55)', 7.5);
  for (let i = 0; i < nF; i++) {
    const fx = x + w / 2 + (i - (nF - 1) / 2) * 17 - 6;
    const cur = renew && i === nF - 1,
      old = i === (renew ? nF - 2 : nF - 1);
    if (i === gap) {
      hqBox(g, fx, 66, 12, 14, 'rgba(0,0,0,.25)', '#6b7280', 1);
      hqTxt(g, '懸缺', fx + 6, 73, 'rgba(203,213,225,.6)', 5);
      continue;
    }
    hqBox(g, fx, 66, 12, 14, cur ? '#1e3a5f' : '#2a2a2a', cur ? '#e9a13b' : old ? '#c9a66b' : '#6b7280', 1);
    g.fillStyle = cur ? '#e8c4a2' : 'rgba(203,213,225,.55)';
    g.beginPath();
    g.arc(fx + 6, 71, 2.4, 0, TAU);
    g.fill();
    g.fillRect(fx + 3, 74.5, 6, 3.5);
  }
  // 主任秘書辦公桌（面向門口）與桌牌
  const dx = x + 10,
    dw = Math.min(56, w * 0.5);
  hqBox(g, dx, 92, dw, 16, '#3b2f25', '#a8805a', 2);
  hqBox(g, dx + 4, 95, 14, 5, '#0d1117', null, 1);
  g.fillStyle = 'rgba(125,179,232,.7)';
  g.fillRect(dx + 5, 96, 12, 3);
  g.fillStyle = '#f1f5f9';
  for (let k = 0; k < 3; k++) g.fillRect(dx + 22 + k * 2, 95 - k * 0.8, 9, 6); // 公文
  hqBox(g, dx + dw - 16, 102, 13, 4, '#e9a13b', null, 1);
  hqDrawStaff(g, dx + dw / 2, 117, { ang: Math.PI, sleeve: '#1f2a44', trim: '#e9a13b', t, idx: 6, badge: 'gold' });
  // 局長信箱：今天整理好的信
  const L = hqMailToday();
  const oldDay = L.some((m) => m.tone === 'old');
  const mx = x + w - 26,
    my = 90;
  hqBox(g, mx, my, 20, 16, '#7f1d1d', '#f87171', 2);
  g.fillStyle = '#111';
  g.fillRect(mx + 4, my + 3, 12, 1.5);
  hqTxt(g, '信箱', mx + 10, my + 11, '#fecaca', 7);
  for (let i = 0; i < Math.min(4, L.length); i++) {
    const gold = oldDay && i === 0;
    hqBox(
      g,
      mx - 2 + i * 5,
      my + 19 + (i % 2) * 2,
      9,
      6,
      gold ? '#fbbf24' : '#f8fafc',
      gold ? '#b45309' : '#94a3b8',
      0.5,
    );
  }
  if (L.length) {
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(mx + 20, my, 4.5, 0, TAU);
    g.fill();
    hqTxt(g, String(L.length), mx + 20, my, '#fff', 7);
  }
  // 會客沙發與茶几（茶杯冒熱氣）
  const sy = 140;
  hqBox(g, x + 14, sy, w - 28, 9, '#475569', '#64748b', 3);
  hqBox(g, x + w / 2 - 14, sy + 13, 28, 10, '#6b4f36', null, 2);
  for (let k = 0; k < 2; k++) {
    const cx = x + w / 2 - 6 + k * 12;
    g.fillStyle = '#f1f5f9';
    g.beginPath();
    g.arc(cx, sy + 18, 2, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,' + (0.25 + 0.15 * Math.sin(t * 2 + k)).toFixed(2) + ')';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(cx, sy + 15);
    g.quadraticCurveTo(cx + 2, sy + 12, cx, sy + 9);
    g.stroke();
  }
  hqBox(g, x + 4, sy + 6, 8, 16, '#475569', '#64748b', 3);
  hqBox(g, x + w - 12, sy + 6, 8, 16, '#475569', '#64748b', 3);
}
