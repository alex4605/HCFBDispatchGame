// 局本部業務科室即時俯視圖：緊急救護科、災害搶救科、災害管理科 EOC、火災預防科、督察室（由 hq-dept-views.js 拆出）
'use strict';
// 5) 緊急救護科（ems）：線上醫療指導台＋救護車動態板＋技能教室＋衛材庫
function drawDeptEms(g, W, H, t) {
  let tot = 0,
    idle = 0,
    tp = 0,
    emsCalls = 0,
    ohca = 0;
  const amb = [];
  for (const u of S.units) {
    if (u.code === '91' || u.code === '95' || u.code === '99') {
      tot++;
      if (u.st === 'idle') idle++;
      amb.push(u.st === 'idle');
    }
  }
  for (let i = 0; i < S.nst; i++) tp += S.tp[i] || 0;
  for (const inc of S.inc) {
    if (KIND[inc.k].cls === '救護' || inc.pm.ohca) emsCalls++;
    if (inc.pm.ohca) ohca++;
  }
  const eg = hqGearStore().ems;
  const hasVest = eg && eg.vest && eg.vest !== 'none';
  const busyDay = emsCalls >= 3;
  hqDeptShell(g, W, H, {
    accent: ohca ? '#ef4444' : '#38bdf8',
    wallTitle: '緊急救護科 · EMS 醫療指導室',
    noClock: true,
    wallSub: '救護車待命 ' + idle + '/' + tot + ' 輛 · 全市 EMT-P ' + tp + ' 名',
    wallColor: ohca ? '#f87171' : '#38bdf8',
    leftTxt: '在席：救護科長 1 · 醫指醫師 1 · 教官 1',
    rightTxt: ohca
      ? 'OHCA 線上醫療指導中'
      : emsCalls
        ? '救護勤務 ' + emsCalls + ' 件進行中'
        : '救護量能充裕 · 技能複訓',
    rightColor: ohca ? '#f87171' : emsCalls ? '#38bdf8' : '#5dcaa5',
  });
  // 心電圖監測窗（北牆右端；OHCA 時轉為 VF 亂顫波形）
  const ex = W - 82,
    ey = 23;
  g.strokeStyle = ohca ? '#f87171' : '#34d399';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let i = 0; i <= 56; i += 2) {
    const ph = ((i / 56 + t * 0.65) % 1) * 10;
    let dy = 0;
    if (ohca) dy = Math.sin(i * 0.9 + t * 14) * 3 + Math.sin(i * 0.37 + t * 5) * 2;
    else if (ph > 4.2 && ph < 4.7) dy = -6.5;
    else if (ph >= 4.7 && ph < 5.1) dy = 4.5;
    else if (ph > 5.4 && ph < 6.0) dy = -2.2;
    if (i === 0) g.moveTo(ex + i, ey + dy);
    else g.lineTo(ex + i, ey + dy);
  }
  g.stroke();

  // 左上：線上醫療指導台（醫師戴耳麥；OHCA 時起身、無線電波）
  const L = Math.round(W * 0.44);
  hqZone(g, 12, 42, L, 50, ohca ? 'rgba(127,29,29,.35)' : '#13202a', ohca ? '#ef4444' : 'rgba(56,189,248,.4)');
  hqBox(g, 22, 48, L - 20, 12, '#0f172a', ohca ? '#f87171' : '#38bdf8', 2);
  for (let k = 0; k < 3; k++) {
    const on = ohca ? Math.sin(t * 9 + k) > 0 : true;
    hqBox(g, 28 + k * ((L - 32) / 3), 50, (L - 40) / 3, 8, on ? (ohca ? '#7f1d1d' : '#0c4a6e') : '#111827', null, 1);
  }
  const docX = 12 + L / 2;
  hqDrawStaff(g, docX, 74, {
    sleeve: '#f1f5f9',
    trim: '#38bdf8',
    t,
    idx: 1,
    busy: !ohca,
    chair: !ohca,
    pose: ohca ? 'phone' : 'type',
    badge: 'med',
  });
  // 耳麥
  g.strokeStyle = '#111827';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(docX, 73, 5.4, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  if (ohca) {
    hqRing(g, docX + 14, 62, t, '#f87171');
    hqTxt(g, 'OHCA 線上指導 CPR', 12 + L / 2, 88, '#fca5a5', 7);
  } else hqTxt(g, '線上醫療指導台', 12 + L / 2, 88, 'rgba(125,211,252,.75)', 7);

  // 左下：技能教室（安妮＋學員按壓；勤務繁忙時學員被調回）
  hqZone(
    g,
    12,
    98,
    L,
    68,
    '#14303a',
    'rgba(52,211,153,.35)',
    busyDay ? '技能教室 · 學員回防' : 'EMT 技能複訓',
    '#6ee7b7',
  );
  const nT = busyDay ? 1 : 2;
  for (let i = 0; i < 2; i++) {
    const mx = 12 + L * (0.3 + i * 0.4),
      my = 132;
    hqBox(g, mx - 9, my - 5, 18, 10, '#334155', null, 3);
    hqBox(g, mx - 3, my - 4, 7, 8, '#fde68a', null, 2);
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.arc(mx + 7, my, 2.6, 0, TAU);
    g.fill();
    if (i < nT)
      hqDrawStaff(g, mx, my + 13, { sleeve: '#15544d', trim: '#34d399', t, idx: 2 + i, chair: false, pose: 'cpr' });
  }
  hqDrawStaff(g, 12 + L / 2, 156, {
    ang: Math.PI,
    sleeve: '#15544d',
    trim: '#f59e0b',
    t,
    idx: 4,
    chair: false,
    pose: 'point',
    badge: 'med',
  });

  // 右上：救護車動態板（每格一車：綠＝待命、橘＝出勤）
  const bx = 12 + L + 10,
    bw = W - 14 - bx;
  hqBox(g, bx, 42, bw, 50, '#0b1219', 'rgba(56,189,248,.4)', 3);
  const cols = Math.max(6, Math.floor(bw / 12)),
    nA = Math.min(amb.length, cols * 3);
  for (let i = 0; i < nA; i++) {
    const x = bx + 6 + (i % cols) * ((bw - 12) / cols),
      y = 49 + Math.floor(i / cols) * 13;
    hqBox(g, x, y, 9, 6, '#f1f5f9', null, 1);
    g.fillStyle = '#dc2626';
    g.fillRect(x, y + 2.4, 9, 1.2);
    g.fillStyle = amb[i] ? '#34d399' : Math.sin(t * 6 + i) > 0 ? '#f59e0b' : '#7c2d12';
    g.beginPath();
    g.arc(x + 4.5, y + 9.5, 1.6, 0, TAU);
    g.fill();
  }
  hqTxt(g, '救護車動態', bx + bw / 2, 88, 'rgba(125,211,252,.7)', 7);
  // 右下：衛材庫（氧氣瓶、創傷包、AED、背心架）＋補給員
  const sy = 100;
  hqBox(g, bx, sy, bw, 66, '#151d26', 'rgba(255,255,255,.1)', 3);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#15803d';
    g.beginPath();
    g.arc(bx + 8 + i * 7, sy + 10, 2.8, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 4; i++) hqBox(g, bx + 8 + i * 12, sy + 20, 10, 8, '#dc2626', null, 1.5);
  hqBox(g, bx + bw - 20, sy + 7, 12, 10, '#16a34a', '#bbf7d0', 1.5);
  hqTxt(g, '+', bx + bw - 14, sy + 12, '#fff', 8);
  for (let i = 0; i < 4; i++)
    hqBox(
      g,
      bx + 8 + i * 12,
      sy + 34,
      9,
      12,
      hasVest ? '#1e3a8a' : 'rgba(255,255,255,.06)',
      hasVest ? '#93c5fd' : null,
      2,
    );
  hqTxt(g, hasVest ? '防刺背心 已配發' : '背心架', bx + 30, sy + 52, hasVest ? '#bae6fd' : '#64748b', 7);
  if (emsCalls) {
    const k = Math.sin(t * 0.8) * 0.5 + 0.5;
    hqDrawStaff(g, bx + bw - 16, sy + 26 + k * 28, {
      ang: -Math.PI / 2,
      sleeve: '#15544d',
      trim: '#38bdf8',
      t,
      idx: 6,
      chair: false,
      pose: 'hold',
    });
  }
}

// 6) 災害搶救科（rescue）：車輛規劃室（改裝藍圖、保養廠進度）＋戰術磁鐵板＋氣瓶充填站
function drawDeptRescue(g, W, H, t) {
  let tot = 0,
    idle = 0;
  const fires = [];
  for (const u of S.units) {
    if (u.code !== '91' && u.code !== '95' && u.code !== '99') {
      tot++;
      if (u.st === 'idle') idle++;
    }
  }
  for (const inc of S.inc) if (KIND[inc.k].cls !== '救護') fires.push(inc);
  const frCalls = fires.length,
    alarm = frCalls > 0;
  hqDeptShell(g, W, H, {
    accent: '#e2564f',
    wallTitle: '災害搶救科 · 車輛規劃與戰術規劃',
    wallSub: '救災車輛待命 ' + idle + '/' + tot + ' 輛 · 轄區分隊 ' + S.nst + ' 處',
    wallColor: '#f87171',
    leftTxt: '在席：搶救科長 1 · 車輛規劃 1（技士在訓練中心保養廠）',
    rightTxt: alarm ? '火警／救助 ' + frCalls + ' 件 · 保養廠趕修歸建' : '救災車隊全線待命',
    rightColor: alarm ? '#f87171' : '#5dcaa5',
  });
  // 左側：車輛規劃室（改裝設計藍圖＋訓練中心保養廠進度看板）；實體維修在訓練中心保養廠
  const bx = 12,
    bw = Math.round(W * 0.52);
  hqBox(g, bx, 42, bw, 124, '#151b26', 'rgba(147,197,253,.25)', 3);
  hqTxt(g, '車輛規劃室 · 採購與改裝設計', bx + bw / 2, 51, '#bfdbfe', 7.5);
  // 繪圖桌：藍圖上畫目前改裝範本的車（藍線框）
  const tx = bx + 8,
    ty = 58,
    tw = bw - 16,
    th = 52;
  hqBox(g, tx, ty, tw, th, '#1e3a8a', 'rgba(191,219,254,.55)', 2);
  g.strokeStyle = 'rgba(191,219,254,.16)';
  g.lineWidth = 0.6;
  for (let k = 1; k < 8; k++) {
    g.beginPath();
    g.moveTo(tx + (k * tw) / 8, ty + 2);
    g.lineTo(tx + (k * tw) / 8, ty + th - 2);
    g.stroke();
  }
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(tx + 2, ty + (k * th) / 4);
    g.lineTo(tx + tw - 2, ty + (k * th) / 4);
    g.stroke();
  }
  const codes = ['11', '21', '61', '71', '31', '57'];
  const bpCode = codes[Math.floor(t / 6) % codes.length];
  const bl = Math.min(tw * 0.7, 96),
    bwid = bl * 0.26;
  g.save();
  g.translate(tx + tw / 2, ty + th / 2);
  g.globalAlpha = 0.55;
  tacVeh(g, { code: bpCode, id: -3, st: 'oos' }, S.t || t, bl, bwid, 0);
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(219,234,254,.9)';
  g.lineWidth = 1;
  g.strokeRect(-bl / 2, -bwid / 2, bl, bwid);
  // 尺寸標註
  g.beginPath();
  g.moveTo(-bl / 2, bwid / 2 + 6);
  g.lineTo(bl / 2, bwid / 2 + 6);
  g.stroke();
  g.restore();
  hqTxt(g, bpCode + ' 車系改裝範本', tx + tw / 2, ty + th - 4, 'rgba(219,234,254,.85)', 6.5);
  hqDrawStaff(g, tx + tw - 14, ty + th + 9, {
    sleeve: '#1e3a8a',
    trim: '#93c5fd',
    t,
    idx: 4,
    chair: false,
    pose: 'point',
  });
  // 保養廠進度看板：每個車位一格，排隊數在下方
  const D = depotState();
  const py = ty + th + 20,
    pw = (tw - 30) / D.bays;
  hqTxt(
    g,
    '訓練中心保養廠 施工 ' + D.on.length + '/' + D.bays + (D.q.length ? ' · 排隊 ' + D.q.length : ''),
    bx + bw / 2 - 12,
    py - 3,
    D.q.length ? '#fca5a5' : '#86efac',
    6.5,
  );
  for (let k = 0; k < D.bays; k++) {
    const u = D.on[k],
      x = tx + k * pw;
    hqBox(g, x, py, pw - 4, 26, u ? '#3f2d12' : '#1f2937', u ? '#f59e0b' : 'rgba(255,255,255,.12)', 2);
    hqTxt(
      g,
      u ? String(u.cs).slice(pw < 26 ? -2 : -5) : pw < 26 ? '空' : '空車位',
      x + (pw - 4) / 2,
      py + 10,
      u ? '#fde68a' : '#64748b',
      6.5,
    );
    if (u) {
      const p = depotProg(u);
      g.fillStyle = '#f59e0b';
      g.fillRect(x + 3, py + 18, (pw - 10) * Math.max(0.05, p), 3);
      if (pw >= 26) hqTxt(g, u.oosReason, x + (pw - 4) / 2, py + 25, 'rgba(253,230,138,.7)', 5.5);
    }
  }

  // 右上：戰術磁鐵板（每件火警／救助一顆閃爍磁鐵；有案時科長站板前指揮）
  const rx = bx + bw + 8,
    rw = W - 14 - rx;
  hqBox(g, rx, 42, rw, 46, '#e5e7eb', '#94a3b8', 3);
  g.strokeStyle = 'rgba(100,116,139,.35)';
  g.lineWidth = 0.6;
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(rx + (k * rw) / 4, 44);
    g.lineTo(rx + (k * rw) / 4, 86);
    g.stroke();
  }
  const gridN = typeof N === 'number' && N > 0 ? N : 80;
  fires.slice(0, 10).forEach((it, i) => {
    const ix = it.x,
      iy = it.y,
      px = rx + 6 + (ix / gridN) * (rw - 12),
      py = 46 + (iy / gridN) * 38;
    g.fillStyle = Math.sin(t * 5 + i) > -0.3 ? hqClsCol(KIND[it.k].cls) : '#7f1d1d';
    g.beginPath();
    g.arc(px, py, 3, 0, TAU);
    g.fill();
  });
  if (!frCalls) hqTxt(g, '戰術板 · 無進行中案件', rx + rw / 2, 65, '#64748b', 7);
  if (alarm)
    hqDrawStaff(g, rx + rw / 2, 100, {
      sleeve: '#3b242a',
      trim: '#f87171',
      t,
      idx: 3,
      chair: false,
      pose: 'point',
      badge: 'gold',
    });
  else hqDesk2b(g, rx + rw / 2, 108, t);
  // 右下：空氣呼吸器氣瓶充填站（瓶身充氣進度循環）
  const cy0 = 128;
  hqBox(g, rx, cy0, rw, 38, '#151a20', 'rgba(255,255,255,.12)', 3);
  for (let i = 0; i < 4; i++) {
    const x = rx + 8 + i * ((rw - 16) / 4),
      lv = (t * 0.12 + i * 0.27) % 1,
      w = (rw - 16) / 4 - 4;
    hqBox(g, x, cy0 + 6, w, 22, '#334155', '#94a3b8', 3);
    g.fillStyle = lv > 0.9 ? '#34d399' : '#facc15';
    g.fillRect(x + 1.5, cy0 + 27 - lv * 20, w - 3, lv * 20);
  }
  hqTxt(g, '氣瓶充填站', rx + rw / 2, cy0 + 33, 'rgba(203,213,225,.65)', 7);
}

// 7) 災害管理科 / EOC 應變中心（mgmt）：平時規劃 → 預警整備 → 一級開設 → 復原收尾
function drawDeptMgmt(g, W, H, t) {
  const sd = S.sday || {};
  const warn = !!(sd.sched && !sd.sched.hide),
    eoc = !!sd.cur,
    wrap = !eoc && !!sd.wrap;
  const ek = eoc ? sd.cur.k : warn ? sd.sched.k : '';
  const sdn = ek && typeof SDAY !== 'undefined' && SDAY[ek] ? SDAY[ek].n : '';
  const mode = eoc ? 'eoc' : warn ? 'warn' : wrap ? 'wrap' : 'norm';
  hqDeptShell(g, W, H, {
    accent: eoc ? '#ef4444' : warn ? '#f59e0b' : '#5dcaa5',
    wallTitle: eoc ? '災害應變中心（EOC）· 一級開設' : '災害管理科 · 分隊布建與減災室',
    wallSub:
      (eoc
        ? (sdn || '災害') + ' 應變中'
        : warn
          ? (sdn || '災害') + ' 預警 · 整備中'
          : wrap
            ? '災後復原收尾中'
            : '平時減災與分隊規劃') +
      ' · 現役分隊 ' +
      S.nst +
      '/' +
      SPOT.length,
    wallColor: eoc ? '#f87171' : warn ? '#fbbf24' : '#5dcaa5',
    leftTxt: eoc
      ? '進駐：指揮官 1 · 跨局處聯絡官 6'
      : warn
        ? '在席：災管科長 1 · 整備人員 3'
        : '在席：災管科長 1 · 規劃員 2',
    rightTxt: eoc ? '警戒應變模式' : warn ? '預警 · 物資前推' : wrap ? '復原報告彙整' : '全市常態整備',
    rightColor: eoc ? '#ef4444' : warn ? '#fbbf24' : '#5dcaa5',
    alertTint: eoc
      ? `rgba(239,68,68,${(0.05 + 0.03 * Math.sin(t * 4)).toFixed(3)})`
      : warn
        ? 'rgba(245,158,11,.04)'
        : null,
  });
  // 災害視覺化（颱風／豪雨：旋轉雲系；地震：震波；停電：電網）
  const hazard = (x, y, r) => {
    if (ek === 'quake') {
      g.strokeStyle = '#f87171';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i <= 2 * r; i += 2) {
        const a = Math.sin(i * 0.8 + t * 18) * Math.exp(-Math.abs(i - r) / (r * 0.35)) * r * 0.45;
        if (i === 0) g.moveTo(x - r + i, y + a);
        else g.lineTo(x - r + i, y + a);
      }
      g.stroke();
    } else if (ek === 'outage') {
      for (let i = 0; i < 16; i++) {
        const dark = (i * 7 + Math.floor(t * 0.5)) % 5 < 2;
        g.fillStyle = dark ? '#0b0f15' : '#fde68a';
        g.fillRect(x - r + (i % 4) * (r / 2), y - r * 0.5 + Math.floor(i / 4) * (r / 4), r / 2 - 1.5, r / 4 - 1.5);
      }
    } else {
      g.save();
      g.translate(x, y);
      g.rotate(-t * 0.9);
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = ek === 'rain' ? 'rgba(96,165,250,.8)' : 'rgba(226,232,240,.8)';
        g.lineWidth = 2;
        g.beginPath();
        for (let a = 0; a < 4.5; a += 0.25) {
          const rr = (a / 4.5) * r,
            aa = a + (k * TAU) / 3;
          if (a === 0) g.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
          else g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
        }
        g.stroke();
      }
      g.fillStyle = '#0b0f15';
      g.beginPath();
      g.arc(0, 0, 2.5, 0, TAU);
      g.fill();
      g.restore();
    }
  };
  if (mode === 'eoc') {
    // 主牆：災害態勢大螢幕
    const cx = W / 2;
    hqBox(g, cx - 70, 42, 140, 34, '#0a1220', '#f87171', 3);
    hazard(cx - 38, 59, 14);
    hqTxt(g, sdn || '災害', cx + 22, 52, '#fecaca', 8);
    const st = sd.cur.st || { n: 0, ok: 0 };
    hqTxt(g, '案件 ' + st.n + ' · 結案 ' + st.ok, cx + 22, 66, '#fca5a5', 7);
    // 聯合進駐席（兩排面向主螢幕）：各局處聯絡官（警察、國軍、電力、自來水、工務、社會）
    const AG = [
      ['警', '#1e3a8a', '#93c5fd'],
      ['軍', '#3f6212', '#bef264'],
      ['電', '#78350f', '#fde047'],
      ['水', '#0c4a6e', '#7dd3fc'],
      ['工', '#7c2d12', '#fdba74'],
      ['社', '#581c87', '#d8b4fe'],
    ];
    const dw = Math.min(70, (W - 60) / 3);
    AG.forEach(([lab, sl, tr], i) => {
      const x = cx + ((i % 3) - 1) * (dw + 12),
        y = 106 + Math.floor(i / 3) * 40;
      hqBox(g, x - dw / 2, y - 6, dw, 11, '#222a34', tr, 3);
      hqBox(g, x - 8, y - 4, 16, 4, '#0c1017', null, 1);
      hqBox(g, x + dw / 2 - 14, y - 4, 10, 7, '#e5e7eb', null, 1);
      hqTxt(g, lab, x + dw / 2 - 9, y - 0.5, '#111827', 6.5);
      hqDrawStaff(g, x, y + 15, { sleeve: sl, trim: tr, t, idx: i, busy: true });
      if ((Math.floor(t * 0.7) + i * 2) % 5 === 0) hqRing(g, x - dw / 2 + 6, y, t, tr);
    });
    // 指揮官（站在主螢幕旁指揮）
    hqDrawStaff(g, cx - 84, 64 + Math.sin(t * 0.4) * 3, {
      ang: Math.PI / 2,
      sleeve: '#1c4042',
      trim: '#f87171',
      t,
      idx: 9,
      chair: false,
      pose: 'point',
      badge: 'gold',
    });
    return;
  }
  // 平時／預警／收尾：中央分隊布建沙盤
  const mx = W * 0.4,
    my = 108,
    mw = Math.min(150, W * 0.46),
    mh = 62;
  g.fillStyle = '#0e1924';
  g.strokeStyle = warn ? '#f59e0b' : '#5dcaa5';
  g.lineWidth = 1.3;
  scRR(g, mx - mw / 2, my - mh / 2, mw, mh, 6);
  g.fill();
  g.stroke();
  const gridN = typeof N === 'number' && N > 0 ? N : 80;
  for (let i = 0; i < SPOT.length; i++) {
    const sp = SPOT[i];
    if (!sp || !sp.p) continue;
    const px = mx - mw / 2 + 12 + (sp.p[0] / gridN) * (mw - 24);
    const py = my - mh / 2 + 10 + (sp.p[1] / gridN) * (mh - 20);
    if (i < S.nst) {
      g.fillStyle = wrap ? '#a7f3d0' : '#34d399';
      g.beginPath();
      g.arc(px, py, 3, 0, TAU);
      g.fill();
      if (wrap && i % 3 === 0) hqTxt(g, '✓', px + 4, py - 3, '#6ee7b7', 6);
    } else if (i === S.nst) {
      const p = 0.55 + 0.45 * Math.sin(t * 5);
      g.fillStyle = `rgba(250,204,21,${p.toFixed(2)})`;
      g.beginPath();
      g.arc(px, py, 3.6, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = 'rgba(148,163,184,.28)';
      g.beginPath();
      g.arc(px, py, 2, 0, TAU);
      g.fill();
    }
  }
  if (warn) hazard(mx + mw / 2 - 16, my - mh / 2 + 14, 10);
  hqDrawStaff(g, mx - 34, my - mh / 2 - 9, {
    ang: Math.PI,
    sleeve: '#1c4042',
    trim: warn ? '#fbbf24' : '#5dcaa5',
    t,
    idx: 1,
    busy: true,
    badge: 'gold',
  });
  hqDrawStaff(g, mx + 34, my + mh / 2 + 9, { sleeve: '#1f3654', trim: '#7db3e8', t, idx: 2, busy: true });
  if (wrap) {
    // 復原報告堆
    for (let k = 0; k < 4; k++) hqBox(g, mx - 10 + k * 3, my + mh / 2 - 12 - k * 2, 14, 10, '#e2e8f0', '#94a3b8', 1);
  }
  // 右側：防災物資儲備區（沙包、抽水機、發電機）；預警時人員把物資推往門口
  const sx = W * 0.8,
    sw = W - 14 - (sx - 30);
  hqZone(
    g,
    sx - 30,
    42,
    sw,
    124,
    '#1a1e24',
    warn ? 'rgba(251,191,36,.55)' : 'rgba(255,255,255,.12)',
    warn ? '物資前推' : '防災物資庫',
    warn ? '#fde68a' : '#94a3b8',
  );
  const stock = warn ? 4 : 7;
  for (let i = 0; i < stock; i++) {
    const x = sx - 22 + (i % 3) * 18,
      y = 64 + Math.floor(i / 3) * 18;
    if (i % 3 === 2)
      hqBox(g, x - 6, y - 6, 13, 11, '#1d4ed8', '#93c5fd', 2); // 抽水機
    else {
      g.fillStyle = '#a8a29e';
      for (let k = 0; k < 3; k++) {
        scRR(g, x - 7, y - 6 + k * 4, 14, 3.5, 1.5);
        g.fill();
      }
    }
  }
  if (warn) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.25 + i * 0.5) % 1,
        y = 112 + k * 46;
      hqDrawStaff(g, sx - 12 + i * 22, y, {
        ang: Math.PI,
        sleeve: '#1c4042',
        trim: '#fbbf24',
        t,
        idx: 3 + i,
        chair: false,
        pose: 'hold',
      });
      hqCrate(g, sx - 12 + i * 22, y + 9, 8, '#78716c');
    }
  } else
    hqDrawStaff(g, sx - 4, 140, {
      ang: Math.PI,
      sleeve: '#1c4042',
      trim: '#5dcaa5',
      t,
      idx: 3,
      chair: false,
      pose: 'hold',
    });
}
