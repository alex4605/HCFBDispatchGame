// 局本部科室俯視圖：火災預防、督察與裝備（緊急救護、災害搶救、災害管理在 hq-dept-ops.js）
'use strict';

// 8) 火災預防科（prev）：左 危物安檢股（偵測器充電架、業者來電）／右 火調實驗室與宣導股
function drawDeptPrev(g, W, H, t) {
  const sub = typeof prevSub !== 'undefined' ? prevSub : 'haz';
  const hz = S.hz || { sites: [], dlg: [] };
  const fi = S.fi || /** @type {any} */ ({ cases: [], fx: [] });
  const sites = hz.sites || [],
    dlgN = (hz.dlg || []).length,
    caseN = (fi.cases || []).length,
    campN = (fi.fx || []).length,
    ev = fi.evt && typeof FI_EVT !== 'undefined' ? FI_EVT[fi.evt.k] : null;
  hqDeptShell(g, W, H, {
    accent: sub === 'fi' ? '#f59e0b' : '#38bdf8',
    wallTitle: '火災預防科 · ' + (sub === 'fi' ? '火災調查與宣導股' : '危物安檢與業者列管股'),
    wallSub: '列管場所 ' + sites.length + ' 處 · 待回覆來電 ' + dlgN + ' · 火調待結 ' + caseN,
    wallColor: sub === 'fi' ? '#f59e0b' : '#7db3e8',
    leftTxt: '安檢列管 ' + sites.length + ' 處 · 宣導專案 ' + campN + ' 項',
    rightTxt: dlgN
      ? '業者來電待處置 ' + dlgN
      : ev
        ? (ev.good ? '✨ ' : '') + ev.n + ' · 待回覆'
        : caseN
          ? '火調鑑定中 ' + caseN + ' 案'
          : '預防業務正常',
    rightColor: dlgN ? '#ef4444' : ev ? '#fbbf24' : caseN ? '#f59e0b' : '#5dcaa5',
  });
  const lx = 12,
    lw = Math.round(W * 0.46),
    rx = lx + lw + 8,
    rw = W - rx - 12;
  // ---- 左：危物安檢股 ----
  hqZone(
    g,
    lx,
    42,
    lw,
    124,
    sub === 'haz' ? 'rgba(56,189,248,.07)' : 'rgba(255,255,255,.025)',
    sub === 'haz' ? 'rgba(56,189,248,.5)' : 'rgba(255,255,255,.1)',
    '危物安檢股',
    '#7db3e8',
  );
  // 列管場所合規燈牆（2 列）
  const nS = Math.min(12, Math.max(6, sites.length));
  for (let i = 0; i < nS; i++) {
    const s = sites[i],
      x = lx + 8 + (i % 6) * ((lw - 16) / 6),
      y = 56 + Math.floor(i / 6) * 10;
    const c = !s ? '#334155' : s.comp >= 75 ? '#34d399' : s.comp >= 45 ? '#f59e0b' : '#ef4444';
    hqBox(g, x, y, (lw - 16) / 6 - 3, 6, c, null, 1.5);
  }
  // 氣體偵測器充電架（指示燈閃）
  const dy0 = 84;
  hqBox(g, lx + 8, dy0, lw * 0.46, 22, '#111827', '#475569', 2);
  for (let i = 0; i < 5; i++) {
    const x = lx + 12 + i * ((lw * 0.46 - 8) / 5);
    hqBox(g, x, dy0 + 4, 7, 13, '#facc15', '#713f12', 1.5);
    g.fillStyle = Math.sin(t * 3 + i * 1.3) > 0 ? '#22c55e' : '#14532d';
    g.fillRect(x + 2.5, dy0 + 6, 2, 2);
  }
  hqTxt(g, '偵測器充電架', lx + 8 + lw * 0.23, dy0 + 28, 'rgba(203,213,225,.6)', 7);
  // 安檢員：有業者來電時起身接電話（響鈴），否則校正偵測器
  const px = lx + lw * 0.76,
    py = 112;
  hqBox(g, px - 22, py - 14, 44, 12, '#222a34', dlgN ? '#ef4444' : '#7db3e8', 3);
  hqBox(g, px + 8, py - 12, 8, 7, '#0f172a', null, 1);
  if (dlgN) {
    hqRing(g, px + 12, py - 9, t, '#f87171');
    hqDrawStaff(g, px, py + 9, { sleeve: '#1f3654', trim: '#ef4444', t, idx: 1, chair: false, pose: 'phone' });
    hqBubble(g, px - 16, py - 20, t, '#fca5a5', String(Math.min(9, dlgN)), 1);
  } else hqDrawStaff(g, px, py + 9, { sleeve: '#1f3654', trim: '#7db3e8', t, idx: 1, busy: sub === 'haz' });
  hqTxt(g, dlgN ? '業者來電中' : '安檢承辦', px, py + 30, dlgN ? '#fca5a5' : 'rgba(203,213,225,.7)', 7);
  // 安全帽與檢查表
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(lx + 20, 150, 5, 0, TAU);
  g.fill();
  hqBox(g, lx + 30, 145, 9, 11, '#e2e8f0', '#94a3b8', 1);

  // ---- 右：火調實驗室＋宣導股 ----
  hqZone(
    g,
    rx,
    42,
    rw,
    124,
    sub === 'fi' ? 'rgba(245,158,11,.07)' : 'rgba(255,255,255,.025)',
    sub === 'fi' ? 'rgba(245,158,11,.5)' : 'rgba(255,255,255,.1)',
    '火調實驗室 · 宣導股',
    '#f59e0b',
  );
  // 殘跡鑑定台（焦黑殘骸、證物袋；有案時餘燼紅光閃爍）
  const tx = rx + 8,
    tw = rw * 0.62;
  hqBox(g, tx, 56, tw, 34, '#cbd5e1', '#64748b', 2);
  if (caseN) {
    g.fillStyle = '#1c1917';
    g.beginPath();
    g.moveTo(tx + 8, 64);
    g.lineTo(tx + 22, 60);
    g.lineTo(tx + 30, 70);
    g.lineTo(tx + 20, 84);
    g.lineTo(tx + 9, 78);
    g.closePath();
    g.fill();
    const em = 0.35 + 0.35 * Math.sin(t * 7);
    g.fillStyle = 'rgba(249,115,22,' + em.toFixed(2) + ')';
    g.fillRect(tx + 16, 70, 3, 3);
    g.fillRect(tx + 21, 75, 2, 2);
    for (let i = 0; i < Math.min(4, caseN); i++) {
      hqBox(g, tx + 36 + (i % 2) * 12, 60 + Math.floor(i / 2) * 14, 10, 12, 'rgba(255,255,255,.75)', '#94a3b8', 1);
      g.fillStyle = '#facc15';
      g.fillRect(tx + 37 + (i % 2) * 12, 61 + Math.floor(i / 2) * 14, 8, 3);
    }
    // 鑑識人員（白色防護衣）
    hqDrawStaff(g, tx + tw / 2, 100, {
      sleeve: '#e5e7eb',
      trim: '#f59e0b',
      hair: '#3b82f6',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
    });
  } else hqTxt(g, '鑑定台清空', tx + tw / 2, 73, '#64748b', 7);
  // 顯微鏡
  const mcx = tx + tw + (rw - tw - 8) / 2;
  hqBox(g, mcx - 7, 60, 14, 18, '#1f2937', '#9ca3af', 2);
  g.fillStyle = '#9ca3af';
  g.beginPath();
  g.arc(mcx, 66, 3, 0, TAU);
  g.fill();
  // 宣導品區：吉祥物立牌＋宣導品紙箱（宣導中箱子減少、搬運）
  const ax = rx + 18,
    ay = 136;
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.arc(ax, ay, 8, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(ax - 3, ay - 2, 1.6, 0, TAU);
  g.arc(ax + 3, ay - 2, 1.6, 0, TAU);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(ax, ay + 1, 3.5, 0.2, Math.PI - 0.2);
  g.stroke();
  const boxes = Math.max(1, 5 - campN);
  for (let i = 0; i < boxes; i++) hqCrate(g, ax + 18 + (i % 3) * 11, ay - 4 + Math.floor(i / 3) * 11, 9, '#b45309');
  if (campN) {
    const k = (t * 0.3) % 1;
    hqDrawStaff(g, ax + 30 + k * (rw - 56), ay + 14, {
      ang: Math.PI / 2,
      sleeve: '#1f3654',
      trim: '#f59e0b',
      t,
      idx: 3,
      chair: false,
      pose: 'hold',
    });
  }
  // 社區事件：訪客在門口等候回覆
  if (ev) {
    hqGuest(g, rx + rw - 14, 150, -0.3, t, 4, 'hold');
    hqBubble(g, rx + rw - 12, 132, t, ev.good ? '#fde68a' : '#fdba74', '?', 3);
    g.font = '9px ' + FONT;
    g.textAlign = 'center';
    g.fillText(ev.ic, rx + rw - 28, 128);
  }
}

// 9) 督察室（insp）：遙測機櫃＋監看牆＋約談室
function drawDeptInsp(g, W, H, t) {
  const I = typeof INSP !== 'undefined' ? INSP : { err: [], stuck: [], fr: { n: 0, sum: 0, slow: 0 } };
  const errN = I.err.length,
    stuckN = I.stuck.length,
    lodN = lodPending(),
    avgMs = I.fr.n ? I.fr.sum / I.fr.n : 16.7,
    fps = Math.min(120, Math.round(1000 / Math.max(8, avgMs)));
  const bad = errN > 0 || stuckN > 0 || lodN > 0;
  hqDeptShell(g, W, H, {
    accent: bad ? '#ef4444' : '#5dcaa5',
    wallTitle: '督察室 · 勤務稽核與職安調查中心',
    wallSub: '畫面 ~' + fps + ' FPS · 職安待辦 ' + lodN + ' · 異常 ' + errN + ' · 卡關 ' + stuckN,
    wallColor: bad ? '#f87171' : '#5dcaa5',
    leftTxt: '在席：督察長 1 · 職安督察員 ' + (lodN ? 2 : 1),
    rightTxt: lodN
      ? '傷亡調查待辦 ' + lodN + ' 件 · 專案會議中'
      : errN + stuckN > 0
        ? '發現 ' + (errN + stuckN) + ' 項 · 約談調查中'
        : '全系統健康無異常 · 例行監看',
    rightColor: bad ? '#f87171' : '#5dcaa5',
  });
  // 左側遙測機櫃
  const sx = 14,
    sy = 44,
    sw = Math.round(W * 0.26),
    sh = 120;
  hqBox(g, sx, sy, sw, sh, '#121822', bad ? 'rgba(239,68,68,.55)' : 'rgba(93,202,165,.4)', 4);
  hqTxt(g, '遙測機櫃', sx + sw / 2, sy + 8, bad ? '#f87171' : '#6ee7b7', 7.5);
  for (let r = 0; r < 5; r++) {
    const ry = sy + 18 + r * 19;
    hqBox(g, sx + 6, ry, sw - 12, 14, '#0b0f15', null, 2);
    for (let c = 0; c < 4; c++) {
      const blink = Math.sin(t * (bad ? 8 : 2.5) + r * 2 + c * 1.4) > -0.2;
      g.fillStyle = bad && r === 0 ? (blink ? '#ef4444' : '#7f1d1d') : blink ? '#34d399' : '#1e293b';
      g.beginPath();
      g.arc(sx + 14 + c * ((sw - 24) / 3), ry + 7, 2, 0, TAU);
      g.fill();
    }
  }
  // 中上：監看牆（6 格勤務畫面：車流移動、畫面雜訊；異常格閃紅）
  const mx = sx + sw + 10,
    mw = W - 14 - mx,
    tw = mw / 3;
  for (let i = 0; i < 6; i++) {
    const x = mx + (i % 3) * tw,
      y = 44 + Math.floor(i / 3) * 24,
      er = bad && i === 0 && Math.sin(t * 6) > 0;
    hqBox(g, x + 1, y, tw - 2, 21, '#0a0f16', er ? '#ef4444' : '#334155', 1.5);
    g.strokeStyle = 'rgba(148,163,184,.3)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 3, y + 13);
    g.lineTo(x + tw - 3, y + 13);
    g.stroke();
    const k = (t * (0.2 + i * 0.05) + i * 0.3) % 1;
    g.fillStyle = i % 2 ? '#ef4444' : '#f1f5f9';
    g.fillRect(x + 3 + k * (tw - 10), y + 11, 5, 3);
    g.fillStyle = 'rgba(255,255,255,.06)';
    g.fillRect(x + 2, y + 2 + ((t * 30 + i * 7) % 16), tw - 4, 1);
    if (er) hqTxt(g, 'ERR', x + tw / 2, y + 7, '#fca5a5', 7);
  }
  // 下方：約談室（異常時兩人對坐、錄音燈閃；平時督察員監看畫面＋巡查）
  const cx = mx + mw / 2,
    cy = 130;
  if (bad) {
    hqBox(g, cx - 22, cy - 9, 44, 18, '#2a2f37', '#f87171', 3);
    g.fillStyle = Math.sin(t * 4) > 0 ? '#ef4444' : '#450a0a';
    g.beginPath();
    g.arc(cx + 14, cy, 2.4, 0, TAU);
    g.fill();
    g.fillStyle = '#e2e8f0';
    g.fillRect(cx - 12, cy - 5, 8, 9);
    hqDrawStaff(g, cx - 6, cy - 19, {
      ang: Math.PI,
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 1,
      busy: true,
      badge: 'gold',
    });
    hqDrawStaff(g, cx + 2, cy + 19, { sleeve: '#3f3f46', trim: 'rgba(255,255,255,.2)', t, idx: 2, busy: false });
    hqBubble(g, cx + 20, cy + 6, t, '#fde68a', '?', 2);
    hqTxt(g, '約談室', cx - 34, cy + 22, '#fca5a5', 7);
  } else {
    hqDrawDesk(g, cx - mw * 0.2, 112, 50, 14, {
      accent: '#5dcaa5',
      t,
      idx: 1,
      busy: true,
      badge: 'gold',
      label: '監看席',
    });
    const k = Math.sin(t * 0.5) * 0.5 + 0.5;
    hqDrawStaff(g, cx + mw * 0.12 + k * mw * 0.2, 150, {
      ang: Math.PI / 2,
      sleeve: '#1f2a44',
      trim: '#7db3e8',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
    });
  }
}

// 10) 人員裝備整備庫（gear）：消防・救助・救護三線個人防護裝備集中整備室
function drawDeptGear(g, W, H, t) {
  const sum = hqGearSummary();
  hqDeptShell(g, W, H, {
    accent: '#7db3e8',
    wallTitle: '局本部裝備整備庫 · 消防／救助／救護個人裝備',
    wallSub: '已完成升級 ' + sum.upg + ' / ' + sum.tot + ' 項 · 全市外勤個人防護裝備統一列管',
    wallColor: '#93c5fd',
    leftTxt: '在席：裝備技士 2 · 庫房管理員 1',
    rightTxt: sum.upg >= sum.tot ? '全線個人裝備皆達頂規' : '裝備整備與驗收配發中',
    rightColor: sum.upg >= sum.tot ? '#5dcaa5' : '#7db3e8',
  });
  const pad = 12;
  const zw = Math.floor((W - pad * 4) / 3);
  const zones = [
    { x: pad, title: '消防防護線', col: '#e2564f', fill: 'rgba(226,86,79,.12)', suit: '#b45309', helm: '#facc15' },
    {
      x: pad * 2 + zw,
      title: '救助特搜線',
      col: '#e9a13b',
      fill: 'rgba(233,161,59,.12)',
      suit: '#ea580c',
      helm: '#f8fafc',
    },
    {
      x: pad * 3 + zw * 2,
      title: '救護勤務線',
      col: '#5dcaa5',
      fill: 'rgba(93,202,165,.12)',
      suit: '#1d4ed8',
      helm: '#e2e8f0',
    },
  ];
  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    hqZone(g, z.x, 44, zw, 122, z.fill, z.col, z.title, z.col);
    const cols = Math.max(3, Math.floor((zw - 12) / 18));
    for (let i = 0; i < cols; i++) {
      const lx = z.x + 6 + i * ((zw - 12) / cols);
      const lw = (zw - 12) / cols - 3;
      hqBox(g, lx, 62, lw, 30, '#18202a', 'rgba(255,255,255,.14)', 2);
      hqBox(g, lx + 2, 68, lw - 4, 18, z.suit, null, 2);
      g.fillStyle = z.helm;
      g.beginPath();
      g.arc(lx + lw / 2, 65.5, 2.8, 0, TAU);
      g.fill();
    }
    hqBox(g, z.x + 8, 104, zw - 16, 16, '#1f2937', 'rgba(255,255,255,.12)', 2);
    hqTxt(g, '驗收檯', z.x + zw / 2, 112, 'rgba(203,213,225,.75)', 7);
    const px = z.x + 14 + (Math.sin(t * 0.65 + zi * 2) * 0.5 + 0.5) * (zw - 28);
    hqDrawStaff(g, px, 138, {
      ang: Math.PI,
      sleeve: '#1e3a5f',
      trim: z.col,
      t,
      idx: zi + 1,
      chair: false,
      pose: 'hold',
    });
  }
}
