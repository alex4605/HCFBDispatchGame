// 分隊平面圖的環境細節與閒聊：電視光、時鐘、熱氣、夜燈、走動拿東西的人，以及沒出勤時的對話泡泡
// 只讀狀態；台詞提到的火警、車況、士氣、災害警報都以實際狀態為準
'use strict';

/** 地板與牆面的環境細節（畫在人員之前） */
function stnAmbBack(g, L, life, t, lead) {
  const D = L.desk,
    N = L.dine,
    lx = D.x + D.w * 0.48;
  const night = life.mode === 'night',
    day = life.hr >= 7 && life.hr < 17;
  stnAmbProps(g, L);
  // 左側外牆窗戶與照進來的光
  for (const R of [L.desk, L.office, L.boss, L.gym, ...(L.top ? [L.top] : [])]) {
    const wy = R.y + R.h * 0.42;
    g.fillStyle = day ? 'rgba(147,197,253,.75)' : life.hr >= 17 && life.hr < 19 ? 'rgba(251,146,60,.6)' : '#1e3a5f';
    g.fillRect(R.x - 1, wy, 2, 14);
    if (day) {
      g.fillStyle = 'rgba(253,230,138,.05)';
      g.beginPath();
      g.moveTo(R.x + 1, wy);
      g.lineTo(R.x + 26, wy + 8);
      g.lineTo(R.x + 26, wy + 24);
      g.lineTo(R.x + 1, wy + 14);
      g.fill();
    }
  }
  // 電視的光打在交誼廳地上，換畫面時變色
  if (!lead && !night) {
    const c = ['96,165,250', '74,222,128', '248,180,113', '196,181,253'][Math.floor(t / 3.5) % 4];
    g.fillStyle = 'rgba(' + c + ',' + (0.07 + 0.025 * Math.sin(t * 9)).toFixed(3) + ')';
    g.beginPath();
    g.moveTo(lx + 5, D.y + 17);
    g.lineTo(lx + 33, D.y + 17);
    g.lineTo(lx + 42, D.y + 50);
    g.lineTo(lx - 1, D.y + 50);
    g.fill();
  }
  // 值班台牆上的鐘
  const cx = D.x + D.w * 0.4,
    cy = D.y + D.h - 9,
    m = life.m || 0;
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.arc(cx, cy, 4.2, 0, TAU);
  g.fill();
  g.strokeStyle = '#111827';
  g.lineWidth = 0.8;
  for (const [f, r] of [
    [(m / 720) % 1, 2.1],
    [(m % 60) / 60, 3.2],
  ]) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.sin(f * TAU) * r, cy - Math.cos(f * TAU) * r);
    g.stroke();
  }
  // 走廊：滅火器、AED、飲水機（滴水燈）
  for (const y of [L.h1Y, L.h2Y, L.h3Y, ...(L.top ? [L.h4Y] : [])]) {
    stnBox(g, L.stair.x - 12, y - 3.2, 2.6, 5, '#dc2626', 1);
    g.fillStyle = 'rgba(250,250,250,.7)';
    g.fillRect(L.stair.x - 11.3, y - 1.6, 1.2, 1.2);
  }
  stnBox(g, L.W * 0.44, L.h1Y - 3.4, 6, 5, '#15803d', 1);
  g.fillStyle = Math.sin(t * 2) > 0 ? '#bbf7d0' : '#4ade80';
  g.fillRect(L.W * 0.44 + 2, L.h1Y - 2, 2, 2);
  stnBox(g, N.x + 3, N.y + 13, 6, 6, '#bfdbfe', 1.5);
  g.fillStyle = Math.floor(t * 1.5) % 4 ? '#ef4444' : '#22c55e';
  g.fillRect(N.x + 5.4, N.y + 14.4, 1.2, 1.2);
  // 公布欄
  stnBox(g, N.x + 14, N.y + 11.5, 17, 5.5, '#78552f', 0.8);
  for (const [k, c] of ['#fef3c7', '#bfdbfe', '#fecaca', '#dcfce7'].entries()) {
    g.fillStyle = c;
    g.fillRect(N.x + 15.4 + k * 3.9, N.y + 12.7, 2.9, 3);
  }
}

/** 房間裡的固定擺設，補在原本空著的角落；快取成點陣圖，不用每張畫面重畫 */
function stnAmbProps(g, L) {
  stnBlit(g, 'props|' + L.W + '|' + (L.cache ? 1 : 0), 0, L.desk.y, L.W, L.H - L.desk.y, (gg) => stnPaintProps(gg, L));
}

function stnPaintProps(g, L) {
  const line = (c, w, pts) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  // 餐廳：分類垃圾桶、微波爐架
  const N = L.dine;
  ['#2563eb', '#16a34a', '#64748b'].forEach((c, k) => stnBox(g, N.x + 5 + k * 8, N.y + N.h - 9, 6.5, 6, c, 1.5));
  stnBox(g, N.x + N.w * 0.62, N.y + N.h - 10, 13, 7, '#3f4651', 1);
  stnBox(g, N.x + N.w * 0.62 + 1.5, N.y + N.h - 8.5, 7, 4, '#0f172a', 0.8);
  // 澡堂：洗手台與鏡子、毛巾架
  const B = L.bath;
  for (let k = 0; k < 3; k++) {
    stnBox(g, B.x + 25 + k * 11, B.y + B.h - 9, 9, 6, '#cbd5e1', 2);
    g.fillStyle = '#64748b';
    g.beginPath();
    g.ellipse(B.x + 29.5 + k * 11, B.y + B.h - 6, 2.6, 1.7, 0, 0, TAU);
    g.fill();
  }
  // 隊員寢室：地毯、書架、換鞋長椅
  const C = L.crew,
    cx = C.x + C.w - 42;
  if (C.w > 150) {
    stnBox(g, cx - 2, C.y + C.h * 0.36, 22, 22, 'rgba(120,113,108,.22)', 3);
    stnBox(g, cx + 4, C.y + C.h - 9, 20, 5, '#6b4f35', 1);
    for (let k = 0; k < 7; k++) {
      g.fillStyle = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#f97316', '#94a3b8'][k];
      g.fillRect(cx + 5 + k * 2.6, C.y + C.h - 8, 1.9, 3.2);
    }
  }
  // 洗衣間：燙衣板與洗衣籃
  const A = L.wash;
  stnBox(g, A.x + A.w - 27, A.y + A.h * 0.45, 20, 6, '#94a3b8', 3);
  stnBox(g, A.x + A.w - 15, A.y + A.h * 0.45 + 1, 6, 4, '#38bdf8', 1);
  stnBox(g, A.x + 6, A.y + A.h * 0.45, 9, 8, '#a16207', 1.5);
  stnBox(g, A.x + 8, A.y + A.h * 0.45 + 1.5, 5, 5, '#e2e8f0', 1.5);
  // 勤教室：講桌、轄區圖、資料櫃
  const R = L.brief,
    rx = R.x + R.w;
  if (R.w > 100) {
    stnBox(g, rx - 46, R.y + 24, 13, 8, '#6b4f35', 1);
    stnBox(g, rx - 28, R.y + R.h - 32, 23, 17, '#dbeafe', 1);
    line('#64748b', 0.8, [
      [rx - 26, R.y + R.h - 20],
      [rx - 18, R.y + R.h - 27],
      [rx - 8, R.y + R.h - 22],
    ]);
    line('#38bdf8', 1.2, [
      [rx - 24, R.y + R.h - 30],
      [rx - 15, R.y + R.h - 21],
      [rx - 12, R.y + R.h - 16],
    ]);
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(rx - 18, R.y + R.h - 24, 1.3, 0, TAU);
    g.fill();
    for (let k = 0; k < 3; k++) stnBox(g, rx - 50 + k * 7, R.y + R.h - 9, 6, 6, '#475569', 0.8);
  }
}

/** 熱氣、夜燈、睡覺的呼吸聲、車頭警示燈測試（畫在人員之後） */
function stnAmbFront(g, L, P, bays, life, F, t, lead) {
  const D = L.desk,
    N = L.dine,
    kx = N.x + N.w - 7.5;
  if (lead) return;
  talkSteam(g, D.x + D.w * 0.44 - 20, D.y + 25, t, 0);
  if (F.cooking) {
    talkSteam(g, kx, N.y + 17, t, 1);
    talkSteam(g, kx, N.y + 26, t, 2);
    talkSteam(g, kx, N.y + 50, t, 3);
  }
  // 器材檢查：在隊的車輪流測警示燈
  if (life.mode === 'check') {
    const home = bays.filter((b) => stnUnitWhere(b.u) === 'home');
    const b = home[Math.floor(t / 3) % Math.max(1, home.length)];
    if (b) {
      const on = Math.floor(t * 5) % 2;
      for (const s of [-1, 1]) {
        g.fillStyle = s > 0 === !!on ? 'rgba(239,68,68,.55)' : 'rgba(59,130,246,.5)';
        g.beginPath();
        g.arc(b.cx + s * b.sz.W * 0.28, b.cy - b.sz.L * 0.32, 5, 0, TAU);
        g.fill();
      }
    }
  }
  if (life.mode === 'night') {
    // 寢室關燈，值班台留一盞燈
    g.fillStyle = 'rgba(2,6,23,.38)';
    for (const R of [L.boss, L.crew, L.gym, L.brief, ...(L.top ? [L.top] : [])])
      g.fillRect(R.x + 1, R.y + 11, R.w - 2, R.h - 12);
    const gr = g.createRadialGradient(D.x + 24, D.y + 34, 2, D.x + 24, D.y + 34, 34);
    gr.addColorStop(0, 'rgba(253,224,130,.16)');
    gr.addColorStop(1, 'rgba(253,224,130,0)');
    g.fillStyle = gr;
    g.fillRect(D.x + 1, D.y + 11, D.w * 0.5, D.h - 12);
  }
  // 睡著的人：輪流冒 Z
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  P.sleepIdx.forEach((k, i) => {
    const bd = P.beds[k],
      p = (t * 0.28 + i * 0.37) % 3;
    if (!bd || p >= 1) return;
    g.fillStyle = 'rgba(191,219,254,' + (0.85 * (1 - p)).toFixed(2) + ')';
    g.font = '700 ' + (4.5 + p * 3).toFixed(1) + 'px ' + FONT;
    g.fillText('z', bd[0] + bd[2] * 0.6 + p * 4, (bd[4] ? bd[1] + 5 : bd[1] + bd[3] - 5) - p * 9);
  });
}

/**
 * 平常時段有一個人起身走動：去庫房拿東西、去辦公室拿文件、去倒水，再走回原位
 * 直接改 ready 的那一格（位置、角度、是否走路），人數不變
 */
function stnAmbWalk(L, ready, life, t, si) {
  if (life.mode !== 'day' || ready.length < 4) return;
  let k = -1;
  for (let i = ready.length - 1; i >= 0; i--)
    if (ready[i][4] === 'desk' && (ready[i][3] === 'stand' || ready[i][3] === 'sit')) {
      k = i;
      break;
    }
  if (k < 0) return;
  const T = 44,
    n = Math.floor(t / T),
    p = t / T - n,
    s = ready[k];
  if (p < 0.12) return;
  const room = ['store', 'office', 'comp', 'store'][talkHash('walk|' + si + '|' + n) % 4],
    d = L.door[room];
  const pts = [
    [s[0], s[1]],
    [L.door.desk, s[1]],
    [L.door.desk, L.gearY + 4],
    [L.stairMid, L.gearY + 4],
    [L.stairMid, L.h1Y],
    [d, L.h1Y],
    [d, L.yB + 30],
  ];
  const out = p < 0.46,
    back = p >= 0.6;
  const [x, y, a] = out
    ? stnAlong(pts, (p - 0.12) / 0.34)
    : back
      ? stnAlong(pts.slice().reverse(), (p - 0.6) / 0.38)
      : [d, L.yB + 30, Math.PI / 2];
  if (back && p >= 0.98) return;
  // 第 6、7 格：正在走路、手上拿的東西
  ready[k] = [x, y, a, back ? 'carry' : 'stand', room, !(p >= 0.46 && p < 0.6), room];
}

/** 走回來時手上拿的東西：庫房的箱子、辦公室的文件、空氣瓶 */
function stnAmbCarry(g, x, y, a, room) {
  const hx = x + Math.cos(a) * 4.5,
    hy = y + Math.sin(a) * 4.5;
  if (room === 'store') stnBox(g, hx - 2.5, hy - 2, 5, 4, '#a16207', 0.8);
  else if (room === 'comp') stnBox(g, hx - 1.4, hy - 3, 2.8, 6, '#facc15', 1.4);
  else stnBox(g, hx - 2, hy - 1.5, 4, 3, '#f8fafc', 0.4);
}

/** 用餐時間 */
function stnMealHour(life) {
  return (life.hr >= 11 && life.hr < 13) || (life.hr >= 17 && life.hr < 19);
}
