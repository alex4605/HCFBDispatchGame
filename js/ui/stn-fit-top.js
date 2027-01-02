// 分隊平面圖：四樓不會動的傢俱與設備：特搜、機場、港務、成德的特色空間，以及大型分隊可選的設施（底圖由 stn-shell.js 存成一張圖）
// 會動的畫面與房間裡的人在 stn-kind.js、stn-drill.js、stn-top-floor.js、stn-facilities-draw.js
'use strict';

/** 四樓各種房間的地板 @type {Record<string, string>} */
const STN_TOP_FLOOR = {
  rope: 'rubber',
  watch: 'carpet',
  cctv: 'carpet',
  bridge: 'greytile',
  spare: 'conc',
  work: 'conc',
  brig: 'carpetb',
  hall: 'carpetb',
  vol: 'conc',
  psy: 'ash',
  edu: 'vinyl',
  emsed: 'vinyl',
};

/** 四樓現在是哪一種房間 @param {number} si @returns {string} */
function stnTopKey(si) {
  const k = { usar: 'rope', air: 'watch', port: 'cctv', hq: 'bridge' }[stnKind(si)],
    r = stnRec(si);
  return k || (r && r.w ? 'work' : stnFac(si) || 'spare');
}

/** 一排靠背椅往右或往左看的長桌 @param {StnKit} K @param {number} x @param {number} y @param {number} w @param {number} n 張數 */
function stnMeetTable(K, x, y, w, n) {
  for (let k = 0; k < n; k++)
    for (const e of [-1, 1]) K.chair(x + (w * (k + 0.5)) / n, y + 6.5 + e * 11, (-e * Math.PI) / 2, '#39424b', 0.58);
  K.box(x, y, w, 13, K.wood, 3);
  for (let k = 0; k < n; k++) K.flat(x + (w * (k + 0.5)) / n - 2, y + 3 + (k % 2) * 5, 4, 2.6, '#eeeadd');
}

/** 特搜：繩索訓練場。鋼構架、確保點、地墊、繩袋牆 */
STN_STILL.rope = (K, R) => {
  const bot = R.y + R.h,
    x0 = R.x + R.w * 0.22,
    x1 = R.x + R.w * 0.72;
  // 地墊三塊
  for (let k = 0; k < 3; k++) {
    K.box(R.x + R.w * (0.27 + k * 0.14), bot - 23, R.w * 0.135, 16, k % 2 ? '#3f5f8f' : '#35527d', 1);
    K.flat(R.x + R.w * (0.28 + k * 0.14), bot - 15.4, R.w * 0.115, 0.7, 'rgba(255,255,255,.2)');
  }
  // 鋼構：兩支柱子、橫樑、斜撐
  K.shade(x0, R.y + 12, x1 - x0, 5);
  K.box(x0, R.y + 11.5, x1 - x0, 5, '#7b8790', 0.3);
  for (let x = x0 + 4; x < x1 - 6; x += 8) K.line('#4d5860', 0.8, [[x, R.y + 16], [x + 4, R.y + 12], [x + 8, R.y + 16]]); // prettier-ignore
  for (const x of [x0 - 2, x1 - 2]) {
    K.box(x, R.y + 11, 4, R.h - 16, '#66727c', 0.3);
    K.box(x - 1.5, bot - 8, 7, 5, '#4a545c', 0.3);
  }
  for (const f of [0.38, 0.55]) K.dot(R.x + R.w * f, R.y + 14, 1.8, '#e0a63a');
  // 左牆：繩袋與下降器
  for (let k = 0; k < 4; k++) {
    const y = R.y + 13 + k * 10.5;
    K.box(R.x + 4, y, 10, 8, ['#c5352c', '#2f6fa8', '#3f8a52', '#d9a63a'][k], 2);
    K.dot(R.x + 9, y + 4, 2.3, 'rgba(0,0,0,.35)');
    K.dot(R.x + 9, y + 4, 1.4, '#eeeadd');
  }
  for (let k = 0; k < 3; k++) {
    K.dot(R.x + 20, R.y + 17 + k * 12, 2.6, ['#d8d2c0', '#d9661f', '#2f6fa8'][k]);
    K.dot(R.x + 20, R.y + 17 + k * 12, 1.4, '#30363d');
  }
  // 右牆：頭盔架與 SKED 捲式擔架
  K.box(R.x + R.w - 15, R.y + 11, 10, 27, '#59646c', 0.4);
  for (let k = 0; k < 4; k++) K.dot(R.x + R.w - 10, R.y + 15 + k * 6.3, 2.5, k % 2 ? '#eef1f0' : '#d9661f');
  K.box(R.x + R.w - 16, bot - 15, 11, 9, '#d9661f', 3);
  K.dot(R.x + R.w - 10.5, bot - 10.5, 2, '#8f3f12');
};

/** 特搜：器材倉儲。集結貨櫃、支撐木材、棧板上的器材箱 */
STN_STILL.cache = (K, R) => {
  const cw = (R.w - 16) / 2;
  for (let k = 0; k < 2; k++) {
    const x = R.x + 6 + k * (cw + 4);
    K.box(x, R.y + 12, cw, 17, k ? '#2f5f9c' : '#c9571f', 0.3);
    for (let j = 1; j < 9; j++)
      K.flat(x + (j * cw) / 9, R.y + 13, 0.9, 15, j % 2 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.14)');
    K.flat(x + cw / 2 - 6, R.y + 17.5, 12, 5, '#eef1f0');
  }
  for (let j = 0; j < 5; j++) {
    K.box(R.x + 6, R.y + 34 + j * 3.6, R.w * 0.42, 2.8, j % 2 ? '#c49a62' : '#b0854e', 0.2);
    K.flat(R.x + 8 + j * 3, R.y + 35.2 + j * 3.6, R.w * 0.2, 0.4, 'rgba(70,40,15,.4)');
  }
  const px = R.x + R.w * 0.53,
    pw = R.w * 0.47 - 6,
    bw = (pw - 5) / 2;
  K.box(px, R.y + 33, pw, 20, '#a07a4c', 0.3);
  for (let j = 0; j < 4; j++) {
    const x = px + 1.6 + (j % 2) * (bw + 1.8),
      y = R.y + 34.4 + Math.floor(j / 2) * 9;
    K.box(x, y, bw, 7.8, j % 3 ? '#3f8a52' : '#d9661f', 0.8);
    K.flat(x + bw / 2 - 2, y + 0.8, 4, 1.2, '#eeeadd');
  }
};

/** 機場：瞭望室。整面落地窗、控制台、塔台熱線、望遠鏡 */
STN_STILL.watch = (K, R) => {
  const bot = R.y + R.h;
  K.box(R.x + 4, R.y + 11, R.w - 8, 15, '#d5dbdf', 0.4);
  K.flat(R.x + 5.5, R.y + 12.5, R.w - 11, 12, '#6f8a5f'); // 草地
  K.flat(R.x + 5.5, R.y + 16, R.w - 11, 5.4, '#3a4046');
  for (let x = R.x + 10; x < R.x + R.w - 10; x += 9) K.flat(x, R.y + 18.4, 4.4, 0.7, '#eef1f0');
  // 控制台
  K.box(R.x + 8, R.y + 29, R.w * 0.55, 9, '#4a545c', 1);
  K.flat(R.x + 8, R.y + 29, R.w * 0.55, 1.2, '#7d8a93');
  const n = Math.floor((R.w * 0.55 - 6) / 24);
  for (let k = 0; k < n; k++) {
    K.box(R.x + 12 + k * 24, R.y + 30.6, 16, 4, '#14181c', 0.4);
    K.flat(R.x + 13 + k * 24, R.y + 31.4, 14, 2.2, k % 2 ? '#4fb08a' : '#4f9fd0');
    K.chair(R.x + 20 + k * 24, R.y + 44, -Math.PI / 2, '#39424b', 0.62);
  }
  // 熱線電話的小桌、望遠鏡三腳架
  K.box(R.x + R.w * 0.55 + 11, R.y + 29.6, 10, 8, K.wood, 0.6);
  const tx = R.x + R.w - 17,
    ty = R.y + 36;
  K.line('#39424b', 1.2, [[tx - 5, ty + 6], [tx, ty], [tx + 5, ty + 6]]); // prettier-ignore
  K.line('#39424b', 1.2, [[tx, ty], [tx, ty - 5]]); // prettier-ignore
  K.line('#d5dadd', 2.6, [[tx - 1, ty + 3], [tx + 2, ty - 6]]); // prettier-ignore
  K.dot(tx + 2.2, ty - 6.4, 1.7, '#4f9fd0');
  // 後排：航圖桌、飛機模型櫃、沙發
  const bx = R.x + R.w * 0.72;
  K.put('sofa', R.x + 22, bot - 13, 30, 10, { rot: 2, col: K.sofa });
  K.box(bx, bot - 13, R.w * 0.2, 9, K.wood, 0.6);
  K.flat(bx + 2, bot - 11.6, R.w * 0.2 - 4, 6.2, '#dfe8ec');
  K.line('#5f8fb0', 0.7, [[bx + 4, bot - 7], [bx + R.w * 0.16, bot - 10]]); // prettier-ignore
  fnPlant(K.P, 4, R.x + 12, bot - 8);
};

/** 港務：監控室。監視牆的框、值班台、海圖桌 */
STN_STILL.cctv = (K, R) => {
  const bot = R.y + R.h,
    cols = Math.max(3, Math.floor((R.w - 10) / 16));
  K.box(R.x + 3.5, R.y + 10.5, cols * 16 + 1, 22.5, '#4a545c', 0.5);
  const dw = R.w * 0.5,
    n = Math.max(2, Math.floor(dw / 26));
  K.box(R.x + 6, bot - 19, dw, 9, '#5d6a74', 1.2);
  for (let k = 0; k < n; k++) {
    const x = R.x + 6 + (dw * (k + 0.5)) / n;
    K.box(x - 6, bot - 18, 12, 3.4, '#14181c', 0.4);
    K.flat(x - 5, bot - 17.3, 10, 1.9, '#4f9fd0');
    K.flat(x - 4, bot - 13.4, 8, 1.8, '#d3d7d9');
    K.chair(x, bot - 6, -Math.PI / 2, '#39424b', 0.62);
  }
  const mx = R.x + R.w * 0.58,
    mw = R.w * 0.3;
  K.box(mx - 2, bot - 21, mw + 4, 16, K.wood, 0.6);
  K.flat(mx, bot - 19.4, mw, 12.8, '#cfe3ea');
  K.flat(mx, bot - 11, mw * 0.46, 4.4, '#d9cf9f');
  K.g.strokeStyle = '#3f7fa8';
  K.g.lineWidth = 0.6;
  for (let j = 0; j < 3; j++) {
    K.g.beginPath();
    K.g.moveTo(mx + 2, bot - 12 - j * 2.4);
    K.g.quadraticCurveTo(mx + mw * 0.5, bot - 17 - j * 1.2, mx + mw - 2, bot - 9 - j * 3);
    K.g.stroke();
  }
  K.dot(mx + mw * 0.7, bot - 10, 1.3, '#d9382e');
  fnPlant(K.P, 4, R.x + R.w - 9, bot - 9);
};

/** 成德：通往局本部的空橋。兩側玻璃、地毯、展示櫃 */
STN_STILL.bridge = (K, R) => {
  const cy = R.y + R.h / 2;
  K.box(R.x + 3, cy - 10, R.w - 6, 20, '#aab7be', 0.3);
  K.flat(R.x + 3, cy - 8, R.w - 6, 16, '#4b5a68');
  K.flat(R.x + 3, cy - 5, R.w - 6, 10, '#6d3a38');
  K.flat(R.x + 3, cy - 4.4, R.w - 6, 0.6, '#d0a95a');
  K.flat(R.x + 3, cy + 3.8, R.w - 6, 0.6, '#d0a95a');
  for (let x = R.x + 6; x < R.x + R.w - 8; x += 14) {
    for (const y of [cy - 10, cy + 8]) {
      K.flat(x, y, 11.6, 2, '#bfe2ee');
      K.flat(x + 2, y + 0.3, 3, 1.3, '#eef8fb');
    }
  }
  // 上下兩側：歷任局長照片與老照片展示、長椅
  for (let k = 0; k < 7; k++) {
    const x = R.x + 76 + k * ((R.w - 96) / 7);
    K.box(x, R.y + 6, 9, 7, '#8a6238', 0.2);
    K.flat(x + 1.2, R.y + 7.2, 6.6, 4.6, ['#c9b98f', '#a9b8c0', '#c0a58f'][k % 3]);
  }
  K.put('seats', R.x + 12, R.y + R.h - 11, 42, 7, { rot: 2 });
  K.put('seats', R.x + R.w - 58, R.y + R.h - 11, 42, 7, { rot: 2 });
  for (const x of [0.28, 0.5, 0.72]) fnPlant(K.P, 4, R.x + R.w * x, R.y + R.h - 8);
};

/** 還沒選設施的四樓：室內半場、曬衣場、健身角落與雜物 */
STN_STILL.spare = (K, R) => {
  const cw = R.w * 0.4,
    g = K.g,
    bot = R.y + R.h,
    cy = R.y + 12 + (R.h - 15) / 2;
  K.floor(R.x + 4, R.y + 11, cw, R.h - 14, STN_FLOOR.court);
  K.flat(R.x + 6, cy - 8, 24, 16, 'rgba(155,60,45,.5)');
  g.strokeStyle = 'rgba(248,246,236,.85)';
  g.lineWidth = 0.9;
  g.strokeRect(R.x + 6, R.y + 13, cw - 4, R.h - 18);
  g.strokeRect(R.x + 6, cy - 8, 24, 16);
  g.beginPath();
  g.arc(R.x + 30, cy, 8, -Math.PI / 2, Math.PI / 2);
  g.stroke();
  g.save();
  g.beginPath();
  g.rect(R.x + 6, R.y + 13, cw - 4, R.h - 18);
  g.clip();
  g.beginPath();
  g.arc(R.x + 9, cy, cw * 0.55, -1.05, 1.05);
  g.stroke();
  g.restore();
  K.box(R.x + 6, cy - 6, 1.6, 12, '#eef1f0', 0.2);
  g.strokeStyle = '#e2661f';
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(R.x + 11, cy, 2.8, 0, TAU);
  g.stroke();
  // 曬衣場：人工草皮、桿座（衣服會晃，由 stnRmSpare 畫）
  const x1 = R.x + cw + 12,
    x2 = R.x + R.w * 0.72;
  K.flat(x1 - 5, R.y + 12, x2 - x1 + 10, R.h - 15, '#4a6a4e');
  for (let k = 0; k < 90; k++) K.flat(x1 - 5 + hsh(k, 671) * (x2 - x1 + 9), R.y + 12 + hsh(k, 672) * (R.h - 17), 0.8, 1.4, k % 2 ? 'rgba(130,170,110,.35)' : 'rgba(20,40,24,.3)'); // prettier-ignore
  for (let r = 0; r < 2; r++) {
    const y = R.y + 18 + r * 22;
    K.flat(x1 + 3, y + 13, x2 - x1 - 8, 3, 'rgba(0,0,0,.2)');
    for (const x of [x1, x2]) {
      K.box(x - 2.4, y - 2.4, 4.8, 4.8, '#8d979c', 1);
      K.dot(x, y, 1, '#39424b');
    }
  }
  // 健身角落與雜物
  const gx = R.x + R.w * 0.76;
  K.box(gx, R.y + 13, 8, 18, '#39424a', 2);
  K.dot(gx + 4, R.y + 17, 3.4, '#66727c');
  K.flat(gx - 1, R.y + 21, 10, 1.1, '#c9d0d3');
  K.box(gx + 12, R.y + 13, 9, 20, '#7d6a9c', 0.8);
  for (let j = 0; j < 3; j++) {
    K.dot(gx + 27 + j * 6.4, R.y + 18, 2.5, '#22272b');
    K.dot(gx + 27 + j * 6.4, R.y + 15.4, 1.3, '#59646c');
  }
  /** @type {[number, number, number, number, string][]} */ ([
    [0, 0, 11, 9, '#b08a5a'],
    [12, 1, 9, 8, '#a37c4e'],
    [2, -8, 9, 7.4, '#bf9b6c'],
    [22, -2, 8, 11, '#2f5f9c'],
    [31, -1, 7, 10, '#a8342c'],
  ]).forEach(([a, b, w, h, c], i) => {
    if (gx + a + w > R.x + R.w - 3) return;
    K.box(gx + a, bot - 13 + b, w, h, c, i > 2 ? 1.6 : 0.2);
    if (i < 3) K.flat(gx + a, bot - 13 + b + h / 2 - 0.7, w, 1.4, '#d8c296');
    else K.flat(gx + a + 2, bot - 12 + b, w - 4, 1, '#22272b');
  });
  K.put('bike', gx + 24, R.y + 25, 8, 20, { rot: 1, flat: 1 });
};

/** 四樓施工：地面防護布、合板、梯子、油漆桶、圍籬 */
STN_STILL.work = (K, R) => {
  const bot = R.y + R.h;
  K.flat(R.x + R.w * 0.46, R.y + 12, R.w * 0.46, R.h - 22, 'rgba(200,205,205,.28)');
  for (let x = R.x + 4, j = 0; x < R.x + R.w - 6; x += 10, j++)
    K.flat(x, bot - 7, Math.min(10, R.x + R.w - 4 - x), 3.4, j % 2 ? '#1d2023' : '#e0b32e');
  for (let k = 0; k < 5; k++)
    K.box(R.x + 14 + k * 0.8, R.y + 15 + k * 5.4, R.w * 0.28, 4.4, k % 2 ? '#c49a62' : '#b0854e', 0.2);
  const lx = R.x + R.w * 0.52;
  K.shade(lx, R.y + 14, 8, R.h - 27);
  for (const d of [0, 7]) K.line('#d9a63a', 1.6, [[lx + d, R.y + 14], [lx + d, bot - 13]]); // prettier-ignore
  for (let y = R.y + 18; y < bot - 13; y += 5) K.line('#d9a63a', 1.1, [[lx, y], [lx + 7, y]]); // prettier-ignore
  ['#eeeadd', '#4f9fd0', '#eeeadd'].forEach((c, k) => {
    const x = R.x + R.w * 0.78 + k * 9;
    K.shade(x - 3.4, bot - 19.4, 6.8, 6.8, 1);
    K.dot(x, bot - 16, 3.6, '#8d979c');
    K.dot(x, bot - 16, 2.8, c);
  });
  K.put('bench', R.x + R.w * 0.76, R.y + 14, 34, 9);
};

/** 大隊部：大隊長辦公桌、轄區圖台、無線電台、會議桌 */
STN_STILL.brig = (K, R) => {
  const mx = R.x + R.w * 0.3,
    mw = R.w * 0.3,
    rx = R.x + R.w * 0.65;
  K.put('rug', R.x + 7, R.y + 18, 40, 30, { flat: 1, col: '#5a3a3a' });
  K.box(R.x + 8, R.y + 21, 34, 12, '#6f4c30', 1);
  K.box(R.x + 13, R.y + 23, 11, 3, '#14181c', 0.3);
  K.flat(R.x + 14, R.y + 27.4, 9, 2, '#d3d7d9');
  K.box(R.x + 29, R.y + 23, 7, 5.4, '#eeeadd', 0);
  K.chair(R.x + 25, R.y + 39, -Math.PI / 2, '#4a2f20', 0.72);
  const bw = Math.min(22, mx - 5 - (R.x + 52));
  if (bw > 10) K.put('book', R.x + 52, R.y + 12, bw, 6);
  // 圖台
  K.box(mx - 2, R.y + 12, mw + 4, 34, '#59646c', 1.4);
  K.flat(mx, R.y + 14, mw, 30, '#1c3340');
  K.flat(mx, R.y + 32, mw * 0.3, 12, '#1a4a63');
  for (const [a, b, c, d] of [
    [0.05, 0.3, 0.95, 0.45],
    [0.3, 0.05, 0.45, 0.95],
    [0.72, 0.05, 0.6, 0.95],
    [0.1, 0.75, 0.9, 0.68],
  ])
    K.line('rgba(150,190,200,.45)', 0.8, [[mx + mw * a, R.y + 14 + 30 * b], [mx + mw * c, R.y + 14 + 30 * d]]); // prettier-ignore
  // 無線電台
  for (let k = 0; k < 3; k++) {
    K.box(rx + k * 12, R.y + 12, 10.4, 8, '#3a434b', 0.5);
    K.dot(rx + 8.4 + k * 12, R.y + 17.6, 1, '#c9d0d3');
  }
  stnMeetTable(K, rx + 4, R.y + 32, R.w * 0.27, 4);
  fnPlant(K.P, 4, R.x + R.w - 9, R.y + 16);
};

/** 禮堂複合教室：木地板舞台、布幕、講台、成排座椅 */
STN_STILL.hall = (K, R) => {
  const bot = R.y + R.h;
  K.shade(R.x + 5, R.y + 11, 46, R.h - 14);
  K.floor(R.x + 5, R.y + 11, 46, R.h - 14, STN_FLOOR.court);
  K.flat(R.x + 50, R.y + 11, 1.6, R.h - 14, '#4d3522');
  for (const y of [R.y + 11, bot - 7]) {
    K.flat(R.x + 5, y, 45, 4, '#8f2a26');
    for (let x = R.x + 7; x < R.x + 49; x += 4) K.flat(x, y, 1.4, 4, 'rgba(0,0,0,.25)');
  }
  K.box(R.x + 36, R.y + 24, 8, 11, '#8a6238', 0.6);
  K.flat(R.x + 38, R.y + 27, 4, 5, '#eeeadd');
  fnPlant(K.P, 4, R.x + 12, R.y + 20);
  fnPlant(K.P, 4, R.x + 12, bot - 12);
  const n = Math.floor((R.w - 70) / 13);
  K.flat(R.x + 56, R.y + 12 + 23.2, R.w - 62, 3, 'rgba(160,60,50,.35)'); // 走道
  for (let k = 0; k < n; k++)
    for (let r = 0; r < 4; r++) {
      const x = R.x + 60 + k * 13,
        y = R.y + 13 + r * 12;
      K.box(x, y, 7, 8, '#9a3b38', 1.4);
      K.box(x + 5.2, y, 2, 8, '#6f2624', 0.8);
    }
};

/** 民力戰術訓練基地：義消裝備架、佈線道、破門架、搬運假人 */
STN_STILL.vol = (K, R) => {
  for (let k = 0; k < 5; k++) {
    const x = R.x + 7 + k * 11;
    K.box(x, R.y + 12, 10, 14, '#66727c', 0.5);
    K.flat(x + 1, R.y + 13, 8, 12, '#1d242a');
    K.box(x + 1.8, R.y + 18, 6.4, 6, '#d9661f', 1);
    K.flat(x + 1.8, R.y + 21, 6.4, 0.9, '#e8f58a');
    K.dot(x + 5, R.y + 15.6, 1.9, '#e8762e');
  }
  for (let k = 0; k < 2; k++) {
    const y = R.y + 36 + k * 13;
    K.flat(R.x + 8, y - 5.5, R.w * 0.58, 11, k ? 'rgba(90,110,130,.3)' : 'rgba(130,90,80,.3)');
    for (let x = R.x + 10; x < R.x + R.w * 0.6; x += 8) K.flat(x, y + 5, 4.6, 0.8, '#e0b32e');
  }
  const dx = R.x + R.w * 0.7;
  K.box(dx - 4, R.y + 12, 12, 32, '#59646c', 0.4);
  K.box(dx, R.y + 15, 4, 26, '#8a4a2c', 0.3);
  K.dot(dx + 2, R.y + 29, 0.9, '#d9b04a');
  for (let k = 0; k < 2; k++) {
    const x = dx + 22 + k * 20;
    K.box(x - 2, R.y + 13, 11, 30, '#4a6f94', 1);
    K.box(x, R.y + 21, 7, 18, '#c9a02e', 2.6);
    K.flat(x + 1, R.y + 27, 5, 1, '#8a6a18');
    K.dot(x + 3.5, R.y + 18.4, 3, '#d9b23a');
  }
};

/** 心理諮商室：等候區、兩間諮商室、團體減壓的圍圈椅 */
STN_STILL.psy = (K, R) => {
  const bot = R.y + R.h;
  K.put('sofa', R.x + 6, R.y + 13, 28, 12, { col: '#4f7f78' });
  K.put('coffee', R.x + 13, R.y + 30, 14, 8, { sd: 3 });
  fnPlant(K.P, 5, R.x + 12, bot - 11);
  for (let k = 0; k < 2; k++) {
    const x = R.x + R.w * (0.2 + k * 0.23),
      w = R.w * 0.21;
    K.floor(x, R.y + 11, w, R.h - 14, FN_FLOOR[k ? 'carpet' : 'carpetb']);
    for (const q of [x, x + w - 1.4]) K.box(q, R.y + 11, 1.4, R.h - 14, '#c9c3b4', 0);
    K.put('rug', x + 8, R.y + 22, w - 18, 20, { flat: 1, sd: 5 + k });
    K.put('sofa', x + 4, R.y + 21, 11, 21, { rot: 3, col: k ? '#5f6f84' : '#9a6070' });
    K.put('sofa', x + w - 16, R.y + 25, 11, 13, { rot: 1, col: '#6d7480' });
    K.shade(x + w / 2 - 3.6, R.y + 27, 7.6, 7.6, 1);
    K.dot(x + w / 2, R.y + 31, 4, K.wood);
    K.flat(x + w / 2 - 1.5, R.y + 29.8, 3, 2.2, '#eef1f0'); // 面紙盒
    fnPlant(K.P, 2.8, x + w - 7, R.y + 17);
  }
  const cx = R.x + R.w * 0.83,
    cy = R.y + 33;
  K.g.fillStyle = '#8a7350';
  K.g.beginPath();
  K.g.ellipse(cx, cy, 25, 20, 0, 0, TAU);
  K.g.fill();
  K.g.strokeStyle = 'rgba(240,225,195,.45)';
  K.g.lineWidth = 1;
  K.g.beginPath();
  K.g.ellipse(cx, cy, 22.5, 17.5, 0, 0, TAU);
  K.g.stroke();
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    K.chair(cx + Math.cos(a) * 18, cy + Math.sin(a) * 14, a + Math.PI, '#5f8f8a', 0.58);
  }
};

/** 防災教育館：濃煙走道、地震平台、住警器與滅火器展示、報案電話 */
STN_STILL.edu = (K, R) => {
  const w = R.w * 0.3,
    sx = R.x + R.w * 0.62;
  K.box(R.x + 6, R.y + 13, w, 34, '#59646c', 1);
  K.flat(R.x + 8, R.y + 15, w - 4, 30, '#242a30');
  // 走道裡的隔牆與逃生方向燈
  for (let k = 1; k < 4; k++) K.flat(R.x + 8 + (k * (w - 4)) / 4, R.y + (k % 2 ? 15 : 27), 1.6, 18, '#7d8a93');
  for (let k = 0; k < 4; k++) K.flat(R.x + 12 + (k * (w - 8)) / 4, R.y + 43.4, 4, 1.2, '#3fb56a');
  K.flat(R.x + 6 + w - 3, R.y + 25, 3, 10, '#3fb56a');
  // 展示牆
  K.box(sx, R.y + 12, 54, 10, '#c9c3b4', 0.4);
  for (let k = 0; k < 4; k++) {
    K.box(sx + 3 + k * 9, R.y + 28, 5.4, 12, '#c5352c', 2);
    K.flat(sx + 4.6 + k * 9, R.y + 26.4, 2.2, 2, '#22272b');
    K.flat(sx + 3.6 + k * 9, R.y + 33, 4.2, 3, '#eeeadd');
  }
  for (let k = 0; k < 2; k++) {
    K.box(sx + 46 + k * 14, R.y + 26, 12, 12, K.wood, 0.5);
    K.box(sx + 48 + k * 14, R.y + 28, 8, 7, '#b83c34', 1);
    K.flat(sx + 49 + k * 14, R.y + 29, 6, 1.8, '#22272b');
  }
};

/** 救護訓練教室：病床與監視器、模擬救護車廂、插管練習台 */
STN_STILL.emsed = (K, R) => {
  for (let k = 0; k < 2; k++) {
    const x = R.x + 8 + k * 42;
    K.put('hbed', x, R.y + 17, 30, 13, { rot: 3, sd: k });
    K.dot(x + 5, R.y + 23.5, 3, '#d9b094');
    K.flat(x + 4, R.y + 21.4, 0.9, 0.9, '#39424b');
    K.flat(x + 4, R.y + 24.8, 0.9, 0.9, '#39424b');
    K.box(x + 32, R.y + 13, 8, 7.4, '#3a434b', 0.6);
    K.put('cart', x + 32, R.y + 24, 7, 9);
  }
  const vx = R.x + R.w * 0.38,
    vw = R.w * 0.32,
    y = R.y + 13;
  K.box(vx, y, vw, 34, '#e3e7e8', 3);
  K.flat(vx, y + 30, vw, 2.4, '#c5352c');
  K.flat(vx + 3, y + 3, vw - 6, 26, '#6f7c84');
  K.flat(vx + 3, y + 3, vw - 6, 5, '#c9d0d3'); // 藥櫃
  for (let j = 0; j < 5; j++)
    K.flat(vx + 6 + j * 9, y + 4, 7, 3, ['#8fc4d6', '#d9a84e', '#8fc4d6', '#d9665a', '#8fc4d6'][j]);
  K.put('hbed', vx + 9, y + 11, vw * 0.48, 11, { rot: 3, sd: 3, col: '#d9a63a' });
  K.box(vx + vw * 0.7, y + 10, 9, 9, '#39424b', 2);
  K.box(vx + vw - 15, y + 4, 9, 24, '#59646c', 1);
  K.flat(vx + vw - 6, y + 6, 3, 20, '#a9d4ee');
  const tx = R.x + R.w * 0.75;
  K.box(tx, R.y + 21, R.w * 0.21, 12, K.wood, 0.6);
  for (let k = 0; k < 4; k++) {
    K.dot(tx + 8 + k * 14, R.y + 26, 3.1, '#d9b094');
    K.dot(tx + 8 + k * 14, R.y + 27.4, 0.9, '#6f2624');
    K.flat(tx + 4 + k * 14, R.y + 30.2, 6, 0.9, '#c9d0d3');
  }
  K.put('shelf', tx, R.y + 12, R.w * 0.2, 6, { cols: ['#eef1ee', '#8fc4d6', '#d9665a', '#e8e3d6'], st: 0.3 });
};
