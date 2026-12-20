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
  const eg = typeof hqGearStore === 'function' ? hqGearStore().ems : {};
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

// 6) 災害搶救科（rescue）：車輛維修工場＋戰術磁鐵板＋氣瓶充填站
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
    wallTitle: '災害搶救科 · 車輛整備工場與戰術規劃',
    wallSub: '救災車輛待命 ' + idle + '/' + tot + ' 輛 · 轄區分隊 ' + S.nst + ' 處',
    wallColor: '#f87171',
    leftTxt: '在席：搶救科長 1 · 車輛技士 2',
    rightTxt: alarm ? '火警／救助 ' + frCalls + ' 件 · 整備車趕修歸建' : '救災車隊全線待命 · 例行保養',
    rightColor: alarm ? '#f87171' : '#5dcaa5',
  });
  // 左側維修車道：水泥地、黃線、維修中的水箱車
  const bx = 12,
    bw = Math.round(W * 0.52);
  hqBox(g, bx, 42, bw, 124, '#1b1e23', 'rgba(250,204,21,.25)', 3);
  g.setLineDash([5, 4]);
  g.strokeStyle = 'rgba(250,204,21,.55)';
  g.lineWidth = 1.2;
  g.strokeRect(bx + 8, 66, bw - 16, 60);
  g.setLineDash([]);
  hqTxt(g, alarm ? '維修車道 · 緊急歸建' : '維修車道 · 例行保養', bx + bw / 2, 51, alarm ? '#fca5a5' : '#fde68a', 7.5);
  const vx = bx + bw / 2 - 6,
    vy = 96;
  // 維修中的車：全市車況最差的救災車（沒有就用一台預設水箱車），用戰術模式同一套車輛圖
  let rv = null;
  for (const u of S.units) {
    if (u.gone || u.hq || u.code === '91' || u.code === '95' || u.code === '99' || u.code === '警') continue;
    if (typeof fleetCond === 'function' && (!rv || fleetCond(u) < fleetCond(rv))) rv = u;
  }
  const ru = rv
    ? alarm
      ? Object.assign({}, rv, { st: 'go' })
      : Object.assign({}, rv, { st: 'oos' })
    : { code: '11', id: -1, st: alarm ? 'go' : 'oos' };
  const len = (typeof TAC_VLEN !== 'undefined' && TAC_VLEN[ru.code]) || 8;
  const want = Math.min(110, bw - 34);
  const [vl, vw] = typeof tacVehDim === 'function' ? tacVehDim(ru.code, want / len, 0, ru) : [want, 30];
  // 駕駛室：保養時前傾露出引擎（車頭前方的引擎艙）
  const cab = vl * 0.22;
  if (!alarm) hqBox(g, vx + vl / 2 - cab, vy - vw / 2 + 3, cab + 6, vw - 6, '#374151', '#6b7280', 2);
  g.save();
  g.translate(vx, vy);
  if (typeof tacVeh === 'function') tacVeh(g, ru, S.t || t, vl, vw, 0);
  else hqBox(g, -vl / 2, -vw / 2, vl, vw, '#b91c1c', '#fecaca', 3);
  g.restore();
  if (rv) hqTxt(g, rv.cs + ' · 車況 ' + Math.round(fleetCond(rv)), vx, vy + vw / 2 + 22, 'rgba(226,232,240,.75)', 6.5);
  // 技士：保養時蹲在引擎旁（火花）；趕修時走向駕駛座
  if (!alarm) {
    const tx0 = vx + vl / 2 - cab + 4,
      ty0 = vy + vw / 2 + 10;
    hqDrawStaff(g, tx0, ty0, { sleeve: '#1e3a8a', trim: '#f59e0b', t, idx: 1, chair: false, pose: 'hold' });
    for (let k = 0; k < 5; k++) {
      const ph = (t * 3 + k * 0.21) % 1;
      g.fillStyle = 'rgba(253,224,71,' + (1 - ph).toFixed(2) + ')';
      g.fillRect(tx0 + Math.cos(k * 2.3) * ph * 9, ty0 - 12 + Math.sin(k * 2.3) * ph * 7 - ph * 4, 1.4, 1.4);
    }
    hqDrawStaff(g, vx - vl / 2 + 14, vy - vw / 2 - 10, {
      ang: Math.PI,
      sleeve: '#1e3a8a',
      trim: '#94a3b8',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
    });
  } else {
    const k = (t * 0.5) % 1;
    hqDrawStaff(g, vx - vl / 2 + k * vl, vy + vw / 2 + 10, {
      ang: Math.PI / 2,
      sleeve: '#1e3a8a',
      trim: '#f59e0b',
      t,
      idx: 1,
      chair: false,
      pose: 'stand',
    });
  }
  // 工具推車
  hqBox(g, bx + 10, 134, 26, 14, '#7f1d1d', '#fca5a5', 2);
  for (let k = 0; k < 3; k++) hqBox(g, bx + 13 + k * 8, 137, 5, 8, ['#94a3b8', '#f59e0b', '#64748b'][k], null, 1);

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
    lodN = typeof lodPending === 'function' ? lodPending() : 0,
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
  const sum = typeof hqGearSummary === 'function' ? hqGearSummary() : { upg: 0, tot: 12 };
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
