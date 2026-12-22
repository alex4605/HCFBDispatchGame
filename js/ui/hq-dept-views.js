// 局本部行政與統籌科室即時俯視圖（執勤戰情室、秘書室、會計室、民力運用科）與統一繪製入口
'use strict';
// 1) 執勤戰情室（stats）：案件影像牆＋GIS 熱區沙盤＋AAR 覆盤區
function drawDeptStats(g, W, H, t) {
  const st =
    typeof statsEnsure === 'function'
      ? statsEnsure()
      : { tot: { ok: 0, fail: 0, arrN: 0, arrSum: 0 }, heat: [], hist: [] };
  const T = st.tot || { ok: 0, fail: 0, arrN: 0, arrSum: 0 };
  const total = T.ok + T.fail;
  const rate = total ? Math.round((T.ok / total) * 100) : 100;
  const avgArr = T.arrN ? Math.round(T.arrSum / T.arrN) : 0;
  const heatOn = typeof mapHeatOn !== 'undefined' && mapHeatOn;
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
  const donCh = typeof econDonChance === 'function' ? Math.round(econDonChance() * 100) : 0;
  const hasSave = typeof saveNewest === 'function' && !!saveNewest();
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
  hqTxt(g, '歷任局長', x + w / 2, 60, 'rgba(203,213,225,.55)', 7.5);
  for (let i = 0; i < nF; i++) {
    const fx = x + w / 2 + (i - (nF - 1) / 2) * 17 - 6;
    const cur = renew && i === nF - 1,
      old = i === (renew ? nF - 2 : nF - 1);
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

// 3) 會計室（acct）：金庫＋出納櫃台點鈔＋理賠／預算會議
function drawDeptAcct(g, W, H, t) {
  const nextBud = typeof econDailyBudget === 'function' ? econDailyBudget(S.day + 1, S.rep, S.nst) : 0;
  const crashN = (S.crashLog || []).length;
  const lowMoney = S.money < 300; // 單位：萬元（約一日預算）
  hqDeptShell(g, W, H, {
    accent: lowMoney ? '#e2564f' : '#5dcaa5',
    wallTitle: '會計室 · 歲計預算與保險理賠',
    wallSub: '現有經費 ' + fmtMoney(S.money) + ' · 明日預估 ' + fmtMoney(nextBud),
    wallColor: lowMoney ? '#f87171' : '#6ee7b7',
    leftTxt: '在席：會計主任 1 · 出納 1 · 佐理員 2' + (crashN ? ' · 保險公估 1' : ''),
    rightTxt: lowMoney ? '⚠ 經費吃緊 · 撙節會議' : crashN ? '車損理賠紀錄 ' + crashN + ' 件' : '財務收支平穩',
    rightColor: lowMoney ? '#f87171' : crashN ? '#f59e0b' : '#5dcaa5',
    alertTint: lowMoney ? `rgba(239,68,68,${(0.03 + 0.02 * Math.sin(t * 3)).toFixed(3)})` : null,
  });

  // 左側金庫：門開啟、庫內現金綑數對應經費；轉盤緩慢轉動
  const vx = 14,
    vy = 50,
    vw = 64,
    vh = 104;
  hqBox(g, vx, vy, vw, vh, '#2b3036', lowMoney ? '#ef4444' : '#94a3b8', 4);
  hqBox(g, vx + 5, vy + 5, vw - 10, vh - 10, '#15191e', null, 2);
  const bars = Math.min(12, Math.max(0, Math.ceil(S.money / 250)));
  for (let i = 0; i < 12; i++) {
    const col = i % 2,
      row = Math.floor(i / 2),
      x = vx + 10 + col * 24,
      y = vy + vh - 20 - row * 13;
    if (i < bars) {
      hqBox(g, x, y, 20, 10, '#3f7d4e', '#86efac', 1);
      g.fillStyle = '#fef3c7';
      g.fillRect(x + 8, y, 3, 10);
    }
  }
  // 金庫門（右側鉸鏈，向室內打開約 60°；轉盤緩慢轉動）
  g.save();
  g.translate(vx + vw - 2, vy + 4);
  g.rotate(0.75 + 0.05 * Math.sin(t * 0.7));
  hqBox(g, 0, -4, 42, 8, '#4b5563', '#9ca3af', 2);
  g.translate(22, 0);
  g.rotate(t * 0.8);
  g.strokeStyle = '#e5e7eb';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(0, 0, 3.2, 0, TAU);
  for (let k = 0; k < 3; k++) {
    g.moveTo(0, 0);
    g.lineTo(Math.cos((k * TAU) / 3) * 5, Math.sin((k * TAU) / 3) * 5);
  }
  g.stroke();
  g.restore();
  if (lowMoney && Math.sin(t * 6) > 0) {
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(vx + vw - 6, vy + 6, 3, 0, TAU);
    g.fill();
  }
  hqTxt(g, '歲計金庫', vx + vw / 2, vy + vh + 7, 'rgba(203,213,225,.7)');

  // 中央出納櫃台：防彈玻璃窗＋點鈔機（鈔票翻動）
  const cx = W * 0.44,
    cy = 78;
  hqBox(g, cx - 42, cy - 8, 84, 14, '#262d36', '#6ee7b7', 3);
  g.strokeStyle = 'rgba(186,230,253,.5)';
  g.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.moveTo(cx - 40 + k * 20, cy - 8);
    g.lineTo(cx - 40 + k * 20, cy - 14);
    g.stroke();
  }
  hqBox(g, cx - 8, cy - 5, 16, 9, '#111827', '#9ca3af', 1.5);
  for (let k = 0; k < 4; k++) {
    const ph = (t * 6 + k / 4) % 1;
    g.fillStyle = '#86efac';
    g.globalAlpha = 1 - ph;
    g.fillRect(cx - 6 + ph * 12, cy - 3, 3, 5);
  }
  g.globalAlpha = 1;
  hqDrawStaff(g, cx, cy + 16, { sleeve: '#21443a', trim: '#6ee7b7', t, idx: 1, busy: true });
  hqTxt(g, '出納 · 點鈔', cx, cy + 34, 'rgba(203,213,225,.7)');

  // 右側：理賠公估（有車損）／撙節或預算會議
  const rx = W * 0.79;
  if (crashN) {
    // 車損照片板
    hqBox(g, rx - 34, 44, 68, 30, '#1f2937', '#f59e0b', 2);
    for (let i = 0; i < Math.min(4, crashN); i++) {
      const px = rx - 30 + i * 16;
      hqBox(g, px, 50, 13, 18, '#e5e7eb', null, 1);
      hqBox(g, px + 3, 53, 7, 12, '#b91c1c', null, 1);
      g.strokeStyle = '#111827';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(px + 3, 57);
      g.lineTo(px + 6, 59);
      g.lineTo(px + 4, 61);
      g.lineTo(px + 9, 63);
      g.stroke();
    }
    hqDrawDesk(g, rx, 104, 50, 16, { accent: '#f59e0b', t, idx: 2, busy: true, papers: true, label: '理賠稽核' });
    hqGuest(g, rx + 34, 122, -0.6, t, 2, 'hold'); // 保險公估人
    hqBubble(g, rx + 40, 106, t, '#fde68a', '$', 2);
  } else {
    // 圓桌預算會議
    const my = 112;
    g.fillStyle = '#2a323c';
    g.strokeStyle = lowMoney ? '#ef4444' : '#5dcaa5';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(rx, my, 17, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.fillRect(rx - 8, my - 6, 7, 9);
    g.fillRect(rx + 2, my - 2, 7, 9);
    const n = lowMoney ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * TAU) / n + 0.4;
      hqDrawStaff(g, rx + Math.cos(a) * 27, my + Math.sin(a) * 27, {
        ang: a - Math.PI / 2,
        sleeve: i === 0 ? '#1f2a44' : '#21443a',
        trim: lowMoney ? '#f87171' : '#6ee7b7',
        t,
        idx: 3 + i,
        busy: lowMoney,
        badge: i === 0 ? 'gold' : '',
      });
    }
    if (lowMoney) hqBubble(g, rx + 22, my - 30, t, '#fca5a5', '!', 1);
    hqTxt(g, lowMoney ? '撙節會議' : '預算編列', rx, my + 46, lowMoney ? '#fca5a5' : 'rgba(203,213,225,.7)');
  }
  // 佐理員座位：兩張併桌、計算機、帳冊與待核銷單據（車損理賠多時單據疊高）
  const ax = W * 0.33,
    aw = Math.min(W * 0.3, 110),
    ay = 128;
  hqBox(g, ax, ay, aw, 14, '#2f3a46', '#64748b', 2);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(ax + aw / 2 - 0.5, ay + 1, 1, 12);
  for (let k = 0; k < 2; k++) {
    const sx = ax + (aw / 4) * (1 + k * 2);
    hqBox(g, sx - 12, ay + 2, 9, 6, '#0d1117', null, 1);
    g.fillStyle = 'rgba(110,231,183,.7)';
    g.fillRect(sx - 11, ay + 3, 7, 4);
    hqBox(g, sx + 1, ay + 3, 6, 8, '#d1d5db', null, 1); // 計算機
    g.fillStyle = '#374151';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) g.fillRect(sx + 2 + c * 2.4, ay + 5.5 + r * 1.8, 1.4, 1);
    const pile = Math.min(5, 1 + crashN);
    for (let i = 0; i < pile; i++) {
      g.fillStyle = i % 2 ? '#f8fafc' : '#e2e8f0';
      g.fillRect(sx + 8 + (k ? -26 : 0), ay + 9 - i * 1.2, 8, 4);
    }
    hqDrawStaff(g, sx, ay + 22, { ang: 0, sleeve: '#21443a', trim: '#6ee7b7', t, idx: 3 + k, busy: true });
  }
  hqTxt(g, crashN ? '理賠核銷 · 單據 ' + crashN + ' 件' : '帳務核銷', ax + aw / 2, ay + 36, 'rgba(203,213,225,.7)');
}

// 4) 民力運用科（civil）：義消大隊部（態勢白板、裝備櫃、訓練墊、會議／表揚區）
function drawDeptCivil(g, W, H, t) {
  const gs =
    typeof hqGearStore === 'function'
      ? hqGearStore().fire
      : { helmet: 'en443', suit: 'en469', boots: 'f2a', pass: 'std', ldv: 'vol_none' };
  const cg = typeof civGlobalMetrics === 'function' ? civGlobalMetrics() : null;
  const c = typeof civEnsure === 'function' ? civEnsure() : null;
  const cr = c && c.crisis,
    def = cr && typeof CIV_CRISES !== 'undefined' ? CIV_CRISES[cr.type] : null,
    good = !!(def && def.good),
    hasCrisis = !!cr && !good;
  const leakWarn = !!(cg && (cg.u.leakRisk === 'high' || cg.r.leakRisk === 'high'));
  const drd = gs.suit === 'blend_drd';
  const volUp = (gs.ldv && gs.ldv !== 'vol_none') || !!(cg && (cg.u.maskEquipped || cg.r.maskEquipped));
  const sp = cg
    ? {
        ems: cg.u.specs.ems || cg.r.specs.ems,
        resc: cg.u.specs.resc || cg.r.specs.resc,
        log: cg.u.specs.log || cg.r.specs.log,
      }
    : {};
  const specsOn = (sp.ems ? 1 : 0) + (sp.resc ? 1 : 0) + (sp.log ? 1 : 0);
  hqDeptShell(g, W, H, {
    accent: hasCrisis ? '#e2564f' : good ? '#facc15' : '#e9a13b',
    wallTitle: '民力運用科 · 義消大隊部與裝備整備室',
    wallSub: cg
      ? '都市義消+ ' + cg.u.volpRate + '% · 鄉間義消+ ' + cg.r.volpRate + '% · 總隊關係 ' + cg.rel
      : drd
        ? 'DRD 複合防護服'
        : '義消裝備整備',
    wallColor: hasCrisis ? '#f87171' : '#f59e0b',
    leftTxt: '在席：民力科長 1 · 承辦 2 · 義消幹部 ' + (1 + specsOn),
    rightTxt: hasCrisis
      ? '⚠ ' + (def ? def.tag : '危機') + ' · 協調會'
      : good
        ? '✨ ' + def.tag + ' · 待裁示'
        : leakWarn
          ? '⚠ 資訊紅線警戒'
          : specsOn
            ? '專責分科 ' + specsOn + '/3 編成'
            : '雙板塊常態運轉',
    rightColor: hasCrisis ? '#f87171' : good ? '#facc15' : leakWarn ? '#fbbf24' : '#5dcaa5',
  });

  // 左上：雙板塊態勢白板（掛牆）
  const rx = 12,
    ry = 42,
    rw = Math.round(W * 0.4),
    rh = 52;
  hqBox(g, rx, ry, rw, rh, '#e5e7eb', '#94a3b8', 3);
  if (cg) {
    const bw = rw / 2 - 14;
    /** @type {Array<[string, any, number]>} */ ([
      ['都市', cg.u, rx + 7],
      ['鄉間', cg.r, rx + rw / 2 + 5],
    ]).forEach(([nm, m, bx]) => {
      hqTxt(g, nm + ' +' + m.volpRate + '%', bx, ry + 8, '#1f2937', 7.5, 'left');
      [
        [m.rel, m.rel <= 32 ? '#dc2626' : '#16a34a'],
        [m.prof, '#d97706'],
        [m.info, m.leakRisk === 'high' ? '#dc2626' : '#0284c7'],
        [m.youth, '#2563eb'],
      ].forEach(([v, col], k) => {
        g.fillStyle = '#cbd5e1';
        g.fillRect(bx, ry + 17 + k * 8, bw, 4);
        g.fillStyle = col;
        g.fillRect(bx, ry + 17 + k * 8, (bw * Math.max(0, Math.min(100, v))) / 100, 4);
      });
    });
  }
  // 右上：義消裝備櫃（消防衣＋頭盔；配發面罩時掛面罩）
  const lx = W * 0.47,
    lw = W - 14 - lx,
    nL = Math.max(5, Math.floor(lw / 17));
  for (let i = 0; i < nL; i++) {
    const x = lx + (i * lw) / nL,
      w = lw / nL - 2,
      open = (Math.floor(t / 2.5) + i * 3) % 7 === 0;
    hqBox(g, x, 42, w, 24, '#1f2937', '#4b5563', 1.5);
    hqBox(g, x + 2, 46, w - 4, 15, drd ? '#c8a96a' : '#3f3a2a', null, 2);
    g.fillStyle = '#facc15';
    g.fillRect(x + 2, 52, w - 4, 1.6);
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(x + w / 2, 44.5, 2.6, 0, TAU);
    g.fill();
    if (volUp) {
      g.fillStyle = '#475569';
      g.beginPath();
      g.arc(x + w - 3, 63, 2, 0, TAU);
      g.fill();
    }
    if (open) hqBox(g, x + w - 1, 42, 3, 24, '#6b7280', null, 0.5);
  }
  hqTxt(g, volUp ? '裝備櫃 · 面罩已列管' : '義消裝備櫃', lx + lw / 2, 72, 'rgba(203,213,225,.65)');

  // 左下：訓練墊（依專責分科開設訓練站：鳳凰 CPR／搜義 繩索／資通 無線電）
  const mx = 12,
    my = 100,
    mw = rw,
    mh = 66;
  hqZone(g, mx, my, mw, mh, '#16324a', 'rgba(56,189,248,.35)', '專訓墊', '#7dd3fc');
  const sx = [mx + mw * 0.2, mx + mw * 0.5, mx + mw * 0.8],
    syy = my + 40;
  // 鳳凰：安妮＋按壓
  hqBox(g, sx[0] - 4, syy - 14, 8, 16, '#fde68a', null, 3);
  if (sp.ems)
    hqDrawStaff(g, sx[0], syy + 8, { sleeve: '#1e3a5f', trim: '#f97316', t, idx: 1, chair: false, pose: 'cpr' });
  // 搜義：繩索（拉繩來回）
  const pull = Math.sin(t * 2.4) * 3;
  g.strokeStyle = '#f59e0b';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(sx[1], syy - 18);
  g.quadraticCurveTo(sx[1] + 6, syy - 6, sx[1], syy + pull);
  g.stroke();
  if (sp.resc)
    hqDrawStaff(g, sx[1], syy + 6 + pull, {
      sleeve: '#1e3a5f',
      trim: '#f97316',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
    });
  // 資通：無線電機＋天線訊號
  hqBox(g, sx[2] - 6, syy - 14, 12, 8, '#374151', '#9ca3af', 1);
  if (sp.log) {
    hqRing(g, sx[2], syy - 16, t, '#5dcaa5');
    hqDrawStaff(g, sx[2], syy + 6, { sleeve: '#1e3a5f', trim: '#f97316', t, idx: 3, busy: true });
  }
  if (!specsOn) hqTxt(g, '尚未編成專責分科', mx + mw / 2, my + mh - 8, 'rgba(157,154,146,.6)');

  // 右下：依事件切換（危機協調會／表揚與邀約／資安警戒／日常點裝）
  const ex = W * 0.47 + lw / 2,
    ey = 124;
  if (hasCrisis) {
    g.fillStyle = '#2a323c';
    g.strokeStyle = '#ef4444';
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(ex, ey, 30, 15, 0, 0, TAU);
    g.fill();
    g.stroke();
    const seat = [
      [-44, 0, Math.PI / 2],
      [44, 0, -Math.PI / 2],
      [-16, -24, Math.PI],
      [16, -24, Math.PI],
      [0, 24, 0],
    ];
    seat.forEach(([dx, dy, a], i) =>
      hqDrawStaff(g, ex + dx, ey + dy, {
        ang: a,
        sleeve: i === 4 ? '#1f2a44' : '#1e3a5f',
        trim: i === 4 ? '#f59e0b' : '#f97316',
        t,
        idx: 6 + i,
        busy: true,
        badge: i === 4 ? 'gold' : '',
      }),
    );
    hqBubble(g, ex - 30 + (Math.floor(t * 0.8) % 3) * 30, ey - 34, t, '#fca5a5', '!', 0);
    hqTxt(g, def ? def.tag + ' 協調會' : '危機協調會', ex, ey + 44, '#fca5a5');
  } else if (good) {
    // 表揚／邀約：紅布條、講台、受獎義消與拍照
    hqBox(g, ex - 40, 80, 80, 9, '#b91c1c', '#facc15', 2);
    hqTxt(g, def ? def.tag : '表揚', ex, 84.5, '#fde68a', 7);
    hqBox(g, ex - 9, 94, 18, 9, '#78350f', '#d97706', 2);
    hqDrawStaff(g, ex, 110, {
      ang: Math.PI,
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 6,
      chair: false,
      pose: 'hold',
      badge: 'gold',
    });
    for (let i = 0; i < 3; i++)
      hqDrawStaff(g, ex - 24 + i * 24, 140, {
        sleeve: '#1e3a5f',
        trim: '#f97316',
        t,
        idx: 7 + i,
        chair: false,
        pose: 'stand',
      });
    hqFlash(g, ex + 36, 126, t, 2.2);
    hqGuest(g, ex + 38, 132, -2.2, t, 4, 'hold');
  } else if (leakWarn) {
    hqBox(g, ex - 18, ey - 10, 36, 18, '#111827', '#fbbf24', 2);
    const on = Math.sin(t * 6) > 0;
    g.strokeStyle = on ? '#ef4444' : '#7f1d1d';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ex, ey - 3, 3, Math.PI, 0);
    g.stroke();
    g.fillStyle = on ? '#ef4444' : '#7f1d1d';
    g.fillRect(ex - 4, ey - 3, 8, 6);
    hqDrawStaff(g, ex, ey + 20, { sleeve: '#1e3a5f', trim: '#fbbf24', t, idx: 6, busy: true });
    hqTxt(g, '資安稽核中', ex, ey + 40, '#fde68a');
  } else {
    // 日常點裝：幹部拿清冊沿裝備櫃巡檢，義消開櫃
    hqDrawStaff(g, lx + 10 + (Math.sin(t * 0.4) * 0.5 + 0.5) * (lw - 20), 88, {
      ang: Math.PI,
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 6,
      chair: false,
      pose: 'hold',
      badge: 'gold',
    });
    hqDesk2(g, ex, 136, t);
  }
}

// 統一入口：依目前局本部分頁繪製對應局處即時俯視圖
/** 今天的局長信箱（畫面每一幀都要用，每天、每次士氣或經費變動才重算） */
let HQ_MAIL_C = { key: '', v: /** @type {any[]} */ ([]) };
function hqMailToday() {
  if (typeof mailLetters !== 'function') return [];
  const key = S.day + '|' + S.money + '|' + (S.hr ? Math.round(S.hr.morale || 0) : 0);
  if (HQ_MAIL_C.key !== key) HQ_MAIL_C = { key, v: mailLetters() };
  return HQ_MAIL_C.v;
}

function drawHQDeptView(tab) {
  const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('hqDeptView'));
  if (!cv) return;
  // 辦公室放大：內容以 196 高的邏輯座標等比放大（邏輯寬度至少留 270），畫布高度跟著放大比例
  const CW = cv.clientWidth || 340;
  const s = Math.max(1, Math.min(1.35, CW / 270));
  // 下方再接一條科室辦公區（Cubicle 與日常）
  const OH = typeof drawHQOffice === 'function' ? HQ_OFF_H : 0;
  const CH = Math.round((196 + OH) * s);
  if (cv.style.height !== CH + 'px') cv.style.height = CH + 'px';
  const W = CW / s,
    H = 196;
  const d = (window.devicePixelRatio || 1) * s;
  const pw = Math.round(CW * (d / s)),
    ph = Math.round(CH * (d / s));
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  HQ_SPK = [];
  if (tab === 'stats' || (tab === 'insp' && typeof inspSub !== 'undefined' && inspSub === 'stats'))
    drawDeptStats(g, W, H, t);
  else if (tab === 'sec') drawDeptSec(g, W, H, t);
  else if (tab === 'acct') drawDeptAcct(g, W, H, t);
  else if (tab === 'civil') drawDeptCivil(g, W, H, t);
  else if (tab === 'ems') drawDeptEms(g, W, H, t);
  else if (tab === 'rescue') {
    if (typeof hqRescTab !== 'undefined' && hqRescTab === 'gear' && typeof drawDeptGear === 'function')
      drawDeptGear(g, W, H, t);
    else drawDeptRescue(g, W, H, t);
  } else if (tab === 'prev' || tab === 'haz' || tab === 'fi') drawDeptPrev(g, W, H, t);
  else if (tab === 'insp') drawDeptInsp(g, W, H, t);
  else drawDeptMgmt(g, W, H, t);
  if (OH) {
    g.translate(0, H);
    drawHQOffice(g, W, tab === 'haz' || tab === 'fi' ? 'prev' : tab, t);
    g.setTransform(d, 0, 0, d, 0, 0);
  }
  hqDrawTalk(g, W, H, tab === 'haz' || tab === 'fi' ? 'prev' : tab, d, t);
  HQ_SPK = null;
}
