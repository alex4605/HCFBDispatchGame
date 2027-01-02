// 分隊平面圖：一樓各房間不會動的傢俱（底圖由 stn-shell.js 存成一張圖）
// 位置要和 stn-layout.js 的座位對得上；螢幕、爐火、風扇等會動的在 stn-rooms.js
'use strict';

/** 值班台＋交誼廳 */
STN_STILL.desk = (K, R, o) => {
  const cw = R.w * 0.44,
    lx = R.x + R.w * 0.48,
    bot = R.y + R.h;
  // 洽公區的引導線與等候椅
  K.flat(R.x + 17, R.y + 20.4, cw - 20, 0.9, 'rgba(234,196,70,.7)');
  // 值班櫃台：木作台身、檯面、玻璃隔板
  K.box(R.x + 3, R.y + 23, cw - 4, 9.4, K.wood, 2);
  K.flat(R.x + 4, R.y + 24, cw - 6, 5.6, '#3a4149');
  K.flat(R.x + 4, R.y + 23.3, cw - 6, 0.8, 'rgba(190,225,240,.6)');
  // 值班椅後方：無線電充電櫃、文件櫃、鑰匙箱
  K.put('file', R.x + cw - 12, R.y + 42, 8, 20, { rot: 1 });
  K.box(R.x + cw - 24, R.y + 62, 20, 7, '#4a545c', 0.6);
  for (let k = 0; k < 5; k++) {
    K.flat(R.x + cw - 22.6 + k * 3.7, R.y + 63, 2.4, 4, '#14181b');
    K.flat(R.x + cw - 21.9 + k * 3.7, R.y + 66, 1, 0.8, k % 4 ? '#4fd08a' : '#e0a63a');
  }
  K.put('rug', R.x + 9, R.y + 36, 24, 12, { flat: 1, col: '#3f4a55' });
  // 勤務表與證照白板（掛在牆上）
  K.box(R.x + 4, bot - 14, 18, 10, '#eef1f0', 0.5);
  K.flat(R.x + 4, bot - 14, 18, 2, '#9a2f2f');
  for (let k = 0; k < 3; k++) K.flat(R.x + 6, bot - 11 + k * 2.2, 14, 0.8, k % 2 ? '#5b7fa5' : '#64748b');
  if (o.board) {
    K.box(R.x + 25, bot - 14, 18, 10, '#f1f5f9', 0.5);
    for (let k = 0; k < 3; k++) K.flat(R.x + 27, bot - 12 + k * 2.8, 11 - k * 3, 1, '#1d4ed8');
    K.dot(R.x + 40, bot - 7, 1.5, '#f59e0b');
  }
  // 隔間矮櫃：上面擺盆栽
  K.box(lx - 5.5, R.y + 30, 4, R.h - 36, '#7b6a55', 0.5);
  for (let k = 0; k < 3; k++) fnPlant(K.P, 2.9, lx - 3.5, R.y + 36 + k * 18);
  // 交誼廳：地毯、電視牆、茶几、沙發、單人椅
  K.put('rug', lx + 1, R.y + 27, 41, 46, { flat: 1, sd: 1 });
  K.box(lx + 2, R.y + 12, 34, 5.4, '#3d3a38', 0.6);
  K.box(lx + 4, R.y + 12.6, 30, 3.2, '#0b0f14', 0.5);
  K.box(lx + 10, bot - 36, 20, 8, K.wood, 1.4);
  K.flat(lx + 13, bot - 33.5, 5, 1.4, '#191c1f');
  K.box(lx + 23, bot - 34.4, 4, 5, '#d8d2c0', 0);
  K.put('sofa', lx + 3, bot - 21, 36, 14, { rot: 2, col: K.sofa, sd: 2 });
  K.put('sofa', R.x + R.w - 17, R.y + 27, 13, 14, { rot: 1, col: K.sofa, sd: 3 });
  // 右下：榮譽櫃（獎盃）與自動販賣機
  const ax = lx + 47;
  if (ax + 30 < R.x + R.w) {
    K.put('vend', R.x + R.w - 15, bot - 11, 12, 8.5, { rot: 2 });
    K.box(ax, bot - 8.5, R.x + R.w - 18 - ax, 6, K.wood, 0.5);
    for (let x = ax + 3, k = 0; x < R.x + R.w - 21; x += 4.6, k++) {
      K.dot(x, bot - 5.6, 1.5, k % 3 === 1 ? '#c9ced1' : '#d9a63a');
      K.dot(x, bot - 5.6, 0.6, k % 3 === 1 ? '#8b949a' : '#a5741d');
    }
  }
  if (o.poster) {
    // 士氣好：牆上貼小朋友畫的消防車，多一盆有人照顧的植物
    if (lx + 51 < R.x + R.w - 12) {
      K.box(lx + 39, R.y + 4, 13, 7, '#fef3c7', 0);
      K.flat(lx + 41, R.y + 6, 8, 2.6, '#dc2626');
      K.dot(lx + 43, R.y + 9, 0.8, '#1d2023');
      K.dot(lx + 47, R.y + 9, 0.8, '#1d2023');
    }
    fnPlant(K.P, 5.4, R.x + R.w - 10, R.y + 52);
  } else if (o.mess) {
    // 士氣低：紙箱疊著、便當盒沒收
    K.put('carton', R.x + R.w - 17, R.y + 47, 13, 13);
    K.box(lx + 21, bot - 41, 5, 3.5, '#d9c9a0', 0.4);
    K.box(lx + 12, bot - 26, 4.4, 3.2, '#d9c9a0', 0.4);
  }
};

/** 餐廳與廚房 */
STN_STILL.dine = (K, R, o) => {
  const kx = R.x + R.w - 12,
    kw = Math.min(38, R.w * 0.28),
    bot = R.y + R.h;
  // 廚房那一側鋪防滑磚
  K.floor(R.x + R.w - kw, R.y + 1.5, kw - 1.5, R.h - 3, stnFloorOf('kitch', K.si));
  K.flat(R.x + R.w - kw - 0.6, R.y + 2, 1, R.h - 4, '#8d877a');
  // L 型流理台：水槽、瓦斯爐、電鍋、砧板
  K.box(kx, R.y + 12, 9.5, R.h - 30, '#8f979b', 0.6);
  K.flat(kx + 8, R.y + 12.5, 1.2, R.h - 31, '#5d6468');
  K.box(kx + 0.8, R.y + 13, 7.2, 18, '#262a2e', 0.8);
  for (let k = 0; k < 2; k++) {
    K.dot(kx + 4.5, R.y + 18 + k * 9, 3.2, '#6d747a');
    K.dot(kx + 4.5, R.y + 18 + k * 9, 2.2, '#1b1d20');
  }
  K.box(kx + 1, R.y + 35, 7, 10, '#d3dadd', 1.2);
  K.flat(kx + 2, R.y + 36.2, 4.6, 7.4, '#79858b');
  K.line('#eef2f3', 1, [[kx + 8, R.y + 40], [kx + 4.6, R.y + 40]]); // prettier-ignore
  K.dot(kx + 4.5, R.y + 51, 3.2, '#d5e0d8');
  K.dot(kx + 4.5, R.y + 51, 2.1, '#eef2ee');
  K.box(kx + 1.4, R.y + 57, 6, 4, '#c49a62', 0.4);
  K.put('fridge', kx - 2, bot - 17, 12, 14, { rot: 1 });
  // 碗盤櫃與飲料架
  const sx = R.x + 50,
    sw = R.x + R.w - kw - 4 - sx;
  if (sw > 14) K.put('shelf', sx, R.y + 3.5, sw, 6.5, { cols: ['#eef1ee', '#d9a84e', '#e8e3d6', '#7fb0c4'], st: 0.3 });
  // 餐桌：長木桌、六張椅子、桌上的菜
  const tx = R.x + 8,
    tw = R.w * 0.5;
  for (let k = 0; k < 3; k++) {
    K.chair(tx + 6 + k * (tw / 3), R.y + 38, Math.PI / 2, '#8a5f3c');
    K.chair(tx + 6 + k * (tw / 3), R.y + 64, -Math.PI / 2, '#8a5f3c');
  }
  K.box(tx, R.y + 44, tw, 14, '#a9784a', 2);
  for (let k = 1; k < 4; k++) K.flat(tx + 1, R.y + 44 + k * 3.5, tw - 2, 0.5, 'rgba(50,25,8,.3)');
  for (let k = 0; k < 3; k++) {
    const x = tx + 6 + k * (tw / 3);
    for (const y of [47, 55]) {
      K.dot(x, R.y + y, 1.8, '#eef0ec');
      K.dot(x, R.y + y, 1.1, o.mess ? '#a59a86' : '#f8f4e6');
    }
    K.dot(x + tw / 6, R.y + 51, 2.7, '#e8e3d6');
    K.dot(x + tw / 6, R.y + 51, 1.9, ['#6f9a45', '#c4552f', '#c9a04a'][k]);
  }
  // 公布欄
  K.box(R.x + 14, R.y + 11.5, 17, 6, '#8a6238', 0.6);
  ['#fef3c7', '#bfdbfe', '#fecaca', '#dcfce7'].forEach((c, k) =>
    K.flat(R.x + 15.4 + k * 3.9, R.y + 12.9 + (k % 2) * 0.6, 2.9, 3, c),
  );
  // 飲水機、分類垃圾桶、微波爐架
  K.put('water', R.x + 3, R.y + 12.5, 7, 7);
  ['#2f6fa8', '#3f8a52', '#767f86'].forEach((c, k) => {
    K.box(R.x + 5 + k * 8, bot - 9.5, 6.6, 6.6, c, 1.4);
    K.flat(R.x + 6.4 + k * 8, bot - 7, 3.8, 1.4, '#1b1f22');
  });
  const mx = R.x + R.w * 0.5;
  K.box(mx, bot - 10, 22, 7.4, K.wood, 0.6);
  K.box(mx + 1.5, bot - 9, 9, 5.4, '#2a2f34', 0.6);
  K.flat(mx + 2.5, bot - 8, 5, 3.4, '#4a5860');
  K.box(mx + 12.5, bot - 8.8, 7.6, 4.8, '#c9473d', 0.8);
};

/** 辦公室：靠牆三張電腦桌、分隊長的辦公桌、檔案櫃與影印機 */
STN_STILL.office = (K, R) => {
  const bot = R.y + R.h;
  for (let k = 0; k < 3; k++) {
    const dx = R.x + 4 + k * 20;
    if (dx + 16 > R.x + R.w - 12) break;
    K.box(dx - 0.5, R.y + 10.5, 18, 8, '#b09a78', 0.4);
    K.flat(dx - 0.5, R.y + 10.5, 18, 1, '#6a7f8c');
    K.box(dx + 4, R.y + 11.5, 9, 3, '#14181c', 0.4);
    K.flat(dx + 4.5, R.y + 15.4, 8, 1.7, '#d3d7d9');
    K.dot(dx + 14.2, R.y + 16.2, 0.8, '#d3d7d9');
    if (hsh(K.si + k, 661) < 0.6) K.dot(dx + 1.6, R.y + 13.4, 1.1, ['#c9564a', '#e8e3d6', '#4f8fb5'][k]);
    K.chair(dx + 8.5, R.y + 22, -Math.PI / 2, '#39424b', 0.58);
  }
  K.put('file', R.x + R.w - 10.5, R.y + 12, 8, 17, { rot: 1 });
  K.put('copier', R.x + R.w - 12, bot - 12, 10, 9, { rot: 1 });
  K.put('book', R.x + 4, bot - 7.5, 26, 5.5, { rot: 2 });
  const w = R.w - 50;
  if (w > 26) {
    const dx = R.x + 36;
    K.box(dx, bot - 17, 24, 8, K.wood, 0.8);
    K.box(dx + 3, bot - 15.6, 7, 4.6, '#e8e3d6', 0);
    K.box(dx + 14, bot - 15.8, 7, 2.4, '#14181c', 0.3);
    K.chair(dx + 12, bot - 5, -Math.PI / 2, '#5a3f2c', 0.6);
  }
  fnPlant(K.P, 3.8, R.x + R.w - 17, R.y + 35);
};

/** 廁所與澡堂：隔間、洗手台與鏡子、淋浴區 */
STN_STILL.bath = (K, R) => {
  const bot = R.y + R.h,
    n = Math.max(2, Math.min(4, Math.floor((R.w - 30) / 12)));
  for (let k = 0; k < n; k++) {
    const x = R.x + 3 + k * 12;
    K.put('toilet', x + 2.5, bot - 14, 7, 11, { rot: 2, flat: 1 });
    for (const q of [x, x + 12]) K.box(q - 0.6, bot - 18, 1.2, 16, '#c3cdd0', 0);
    K.box(x + 1, bot - 18.6, 6.4, 1.2, '#7fa0ad', 0); // 半開的門
  }
  // 洗手台與鏡子：避開門口與房間名稱
  const bx = R.x + 46,
    bw = R.w - 46 - 15;
  if (bw > 12) K.put('basin', bx, R.y + 3, bw, 8.5, { n: Math.max(1, Math.round(bw / 12)) });
  else K.put('basin', R.x + R.w - 21, R.y + 13, 15, 7.5);
  // 小便斗靠左牆
  for (let k = 0; k < 2; k++) {
    K.box(R.x + 2.6, R.y + 14 + k * 8, 4, 5.4, '#e9ecec', 1.4);
    K.dot(R.x + 4.6, R.y + 16.7 + k * 8, 1.1, '#a9bac0');
  }
  // 淋浴區：馬賽克磚、排水孔、玻璃隔板
  const sx = R.x + R.w - 23,
    sy = bot - 23;
  K.flat(sx, sy, 21, 21, '#7c97a3');
  for (let k = 1; k < 7; k++) {
    K.flat(sx + k * 3, sy, 0.5, 21, 'rgba(230,242,246,.3)');
    K.flat(sx, sy + k * 3, 21, 0.5, 'rgba(230,242,246,.3)');
  }
  K.dot(sx + 10.5, sy + 10.5, 1.4, '#3b474d');
  K.flat(sx - 1, sy, 1.2, 21, '#cfe8f0');
  K.flat(sx, sy - 1, 9, 1.2, '#cfe8f0');
  for (const q of [5, 15]) {
    K.dot(sx + q, sy + 19.4, 1.7, '#e6ebed');
    K.dot(sx + q, sy + 19.4, 0.8, '#97a3a8');
  }
};

/** 空壓機室：機身底座、儲氣鋼瓶、灌氣防護籠、牆上的管線 */
STN_STILL.comp = (K, R) => {
  const bx = R.x + 4,
    by = R.y + 12,
    bot = R.y + R.h,
    g = K.g;
  // 黃黑警示框
  g.save();
  g.strokeStyle = '#e0b32e';
  g.lineWidth = 1.2;
  g.setLineDash([3, 2]);
  g.strokeRect(bx - 1.6, by - 2, 22, 18.5);
  g.restore();
  K.box(bx, by, 18, 14, '#3f6f8f', 1.6);
  K.flat(bx + 1, by + 1, 16, 1.4, 'rgba(255,255,255,.2)');
  K.dot(bx + 9, by + 7, 5.6, '#232a30');
  K.box(bx + 14.4, by + 1.4, 3, 5, '#d8dcdc', 0.3);
  K.line('#b8473c', 1.5, [[bx + 18, by + 11], [R.x + R.w - 4, by + 11], [R.x + R.w - 4, bot - 8], [bx + 15, bot - 8]]); // prettier-ignore
  for (let k = 0; k < 4; k++) {
    const cx = R.x + R.w - 7 - (k % 2) * 6.4,
      cy = R.y + 13 + Math.floor(k / 2) * 6.4;
    if (cx < bx + 25) continue;
    K.shade(cx - 2.8, cy - 2.8, 5.6, 5.6, 1);
    K.dot(cx, cy, 2.9, '#98a4aa');
    K.dot(cx - 0.7, cy - 0.7, 1.4, '#c9d2d6');
    K.dot(cx, cy, 0.9, '#3c464c');
  }
  // 防護籠裡的氣瓶
  K.box(bx, bot - 13, 16, 10, '#4a5157', 0.6);
  for (let k = 0; k < 2; k++) {
    K.dot(bx + 4.4 + k * 7, bot - 8, 2.7, '#d8a72a');
    K.dot(bx + 4.4 + k * 7, bot - 8, 1, '#2a2f33');
  }
  for (let k = 0; k < 6; k++) K.flat(bx + 1 + k * 2.8, bot - 13, 0.6, 10, 'rgba(234,196,70,.75)');
  K.box(R.x + R.w - 17, bot - 6.5, 9, 4, '#7f6a4c', 0.4);
};

/** 裝備庫房：水帶架、備用氣瓶架、破壞器材掛板、三角錐 */
STN_STILL.store = (K, R, o) => {
  const hx = R.x + 3,
    hy = R.y + 11,
    bot = R.y + R.h,
    n = Math.floor((R.h - 16) / 6.4);
  K.box(hx, hy, 10, R.h - 14, '#566069', 0.5);
  for (let k = 0; k < n; k++) {
    const y = hy + 3.8 + k * 6.4,
      c = ['#d5cfbe', '#b3473a', '#d5cfbe', '#c9a63a'][(k + K.si) % 4];
    K.dot(hx + 5, y, 2.9, c);
    K.dot(hx + 5, y, 1.9, 'rgba(0,0,0,.22)');
    K.dot(hx + 5, y, 1.2, c);
    K.dot(hx + 5, y, 0.6, '#2a2f33');
  }
  // 備用氣瓶：躺在架上
  const bx = hx + 13,
    bn = Math.min(5, Math.floor((R.x + R.w - 12 - bx) / 5));
  K.box(bx - 1, R.y + 10.6, bn * 5 + 1, 11, '#4a545c', 0.5);
  for (let k = 0; k < bn; k++) {
    K.box(bx + k * 5, R.y + 13, 3.8, 8, '#e0ae2c', 1.8);
    K.flat(bx + 1.2 + k * 5, R.y + 11.3, 1.4, 1.8, '#23282c');
    K.flat(bx + 0.4 + k * 5, R.y + 16.6, 3, 0.9, '#f3ecd6');
  }
  // 破壞器材：洞洞板上掛油壓剪、斧頭、鐵撬
  const tx = hx + 13,
    tw = Math.min(30, R.x + R.w - 5 - tx);
  if (tw > 14) {
    K.box(tx, R.y + 25, tw, 10, '#5d6d78', 0.5);
    K.box(tx + 1.5, R.y + 26.6, 9, 4, '#d9661f', 0.8);
    K.flat(tx + 10.5, R.y + 27.4, 3, 0.9, '#d5dadd');
    K.flat(tx + 10.5, R.y + 29.2, 3, 0.9, '#d5dadd');
    K.flat(tx + 2, R.y + 32.3, 11, 1, '#a07a4c');
    K.flat(tx + 11, R.y + 31.4, 2.4, 2.8, '#c5352c');
    if (tw > 24) {
      K.line('#aab3b8', 1, [[tx + 17, R.y + 27], [tx + 17, R.y + 33], [tx + 19, R.y + 34]]); // prettier-ignore
      K.dot(tx + 23, R.y + 30, 2.6, '#e0ae2c'); // 圓盤切割器
      K.dot(tx + 23, R.y + 30, 1.2, '#39424b');
    }
  }
  for (let k = 0; k < 2; k++) {
    const cx = R.x + R.w - 7 - k * 7,
      cy = bot - 7;
    K.box(cx - 2.8, cy - 2.8, 5.6, 5.6, '#c9571f', 0.5);
    K.dot(cx, cy, 1.8, '#f2f2ee');
    K.dot(cx, cy, 0.9, '#e2661f');
  }
  if (o.vol) {
    // 義消裝備箱
    K.box(tx, bot - 9, Math.min(14, R.w - 30), 6, '#d9661f', 0.6);
    K.flat(tx + 1, bot - 6.6, Math.min(12, R.w - 32), 0.9, '#e8f58a');
  }
};
