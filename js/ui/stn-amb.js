// 分隊平面圖的環境細節與閒聊：電視光、時鐘、熱氣、夜燈、走動拿東西的人，以及沒出勤時的對話泡泡
// 只讀狀態；台詞提到的火警、車況、士氣、災害警報都以實際狀態為準
'use strict';

/** 地板與牆面的環境細節（畫在人員之前） */
function stnAmbBack(g, L, life, t, lead) {
  const D = L.desk,
    N = L.dine,
    lx = D.x + D.w * 0.48;
  const night = life.mode === 'night';
  // 電視的光打在交誼廳地上，換畫面時變色
  if (!lead && !night) {
    const c = ['96,165,250', '74,222,128', '248,180,113', '196,181,253'][Math.floor(t / 3.5) % 4];
    g.fillStyle = 'rgba(' + c + ',' + (0.13 + 0.03 * Math.sin(t * 9)).toFixed(3) + ')';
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
  // 飲水機的燈
  g.fillStyle = Math.floor(t * 1.5) % 4 ? '#ef4444' : '#22c55e';
  g.fillRect(N.x + 8, N.y + 17.6, 1.2, 1.2);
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
    // 夜裡關燈：寢室與三、四樓最暗，車庫、餐廳與走廊留小燈，值班台、樓梯照常亮著
    g.fillStyle = 'rgba(3,8,24,.56)';
    for (const R of [
      L.boss,
      L.crew,
      L.wash,
      L.gym,
      L.brief,
      L.store,
      L.comp,
      ...(L.top ? [L.top] : []),
      ...(L.cache ? [L.cache] : []),
    ])
      // prettier-ignore
      g.fillRect(R.x + 1.5, R.y + 1.5, R.w - 3, R.h - 3);
    g.fillStyle = 'rgba(3,8,24,.36)';
    g.fillRect(7, L.gy + 1, L.W - 14, L.gh - 2);
    for (const R of [L.dine, L.bath, ...(life.gameNight ? [] : [L.office])])
      g.fillRect(R.x + 1.5, R.y + 1.5, R.w - 3, R.h - 3);
    for (const y of [L.h1Y, L.h2Y, L.h3Y, ...(L.top ? [L.h4Y] : [])]) g.fillRect(7, y - 4, L.stair.x - 8, 8);
    // 交誼廳那半邊也關燈，只剩值班台的檯燈
    g.fillRect(D.x + D.w * 0.47, D.y + 1.5, D.w * 0.53 - 1.5, D.h - 3);
    const gr = g.createRadialGradient(D.x + 24, D.y + 34, 2, D.x + 24, D.y + 34, 40);
    gr.addColorStop(0, 'rgba(255,226,140,.3)');
    gr.addColorStop(1, 'rgba(255,226,140,0)');
    g.fillStyle = gr;
    g.fillRect(D.x + 2, D.y + 2, D.w * 0.45, D.h - 4);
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
