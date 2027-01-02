// 分隊平面圖：二、三樓各房間不會動的傢俱，以及寢室的床（底圖由 stn-shell.js 存成一張圖）
// 位置要和 stn-layout.js 的座位、床位對得上；跑步機跑帶、洗衣機滾筒、白板內容在 stn-rooms-upper.js
'use strict';

/** 幹部寢室：地毯、衣櫃、床頭櫃、書桌（床由 stnPaintDorm 畫） */
STN_STILL.boss = (K, R) => {
  const bot = R.y + R.h;
  K.put('rug', R.x + 7, R.y + 30, 34, 20, { flat: 1, sd: 1 });
  K.put('robe', R.x + R.w - 11, R.y + 14, 8.5, 28, { rot: 1, sd: 2 });
  if (R.w > 74) {
    K.put('night', R.x + 35, R.y + 13, 7, 7);
    K.put('sofa', R.x + 46, R.y + 32, 13, 12, { rot: 2, col: K.sofa });
  }
  K.box(R.x + 4, bot - 13, R.w - 8, 9, K.wood, 0.6);
  K.box(R.x + 8, bot - 11.6, 6, 4.4, '#e8e3d6', 0);
  K.box(R.x + 20, bot - 7.4, 10, 2.2, '#14181c', 0.3);
  K.flat(R.x + 21, bot - 11, 8, 1.8, '#d3d7d9');
  fnRow(K.P, R.x + 36, R.x + R.w - 17, bot - 8.6, 3.6, ['#a8493f', '#3f6b94', '#d8c48c', '#4f7d5a'], 0.14);
  K.dot(R.x + R.w - 10, bot - 8.5, 2.4, '#8a6a3a');
  K.chair(R.x + 25, bot - 17, Math.PI / 2, '#39424b', 0.58);
};

/** 隊員寢室：走道地墊、置物櫃、小桌與書架（床由 stnPaintDorm 畫） */
STN_STILL.crew = (K, R) => {
  const cx = R.x + R.w - 42,
    n = Math.max(2, Math.floor((R.h - 24) / 8));
  K.flat(R.x + 5, R.y + R.h * 0.5 - 2, R.w - 20, 7, 'rgba(30,36,42,.28)'); // 中間走道
  for (let k = 0; k < n; k++) {
    const y = R.y + 14 + k * 8;
    K.box(R.x + R.w - 12, y, 9, 7.6, '#7d929b', 0.3);
    K.flat(R.x + R.w - 12, y + 1, 1.5, 5.6, '#5a6c74');
    K.flat(R.x + R.w - 9, y + 2, 4, 2.4, ['#c9a86a', '#8fa3ad', '#b85c4a', '#8fa3ad'][(k + K.si) % 4]);
  }
  if (R.w <= 150) return;
  K.put('rug', cx - 2, R.y + R.h * 0.34, 23, 23, { flat: 1, sd: 1 });
  K.put('coffee', cx + 3, R.y + R.h * 0.34 + 7, 13, 9, { rd: 0 });
  for (const e of [0, 1]) {
    const y = R.y + R.h * 0.34 + 2.5 + e * 18;
    K.shade(cx + 6.4, y - 3, 6.4, 6.4, 1);
    K.dot(cx + 9.5, y, 3.3, e ? '#8a5a4a' : '#4f6f86'); // 懶骨頭
    K.dot(cx + 9, y - 0.6, 1.8, 'rgba(255,255,255,.12)');
  }
  K.put('book', cx + 2, R.y + R.h - 9, 24, 6, { rot: 2 });
};

/** 洗衣間：洗衣機、防火衣專用洗衣機的機身、燙衣板、晾衣架 */
STN_STILL.wash = (K, R, o) => {
  const n = o.extractor ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const x = R.x + 4 + k * 13;
    K.box(x, R.y + 12, 11.4, 11.4, '#dfe4e5', 1.4);
    K.flat(x + 1, R.y + 12.8, 9.4, 1.5, '#5a656b');
    K.dot(x + 5.5, R.y + 18, 4.2, '#aebcc2');
    K.dot(x + 5.5, R.y + 18, 3.3, '#2f4450');
  }
  if (o.extractor) {
    K.box(R.x + 17, R.y + 11, 15, 15, '#a5b0b5', 1.6);
    K.flat(R.x + 18, R.y + 11.8, 13, 1.7, '#d9661f');
    K.dot(R.x + 24, R.y + 18.6, 5.4, '#dfe4e5');
    K.dot(R.x + 24, R.y + 18.6, 4.4, '#1f2a31');
  }
  // 洗劑架、燙衣板、洗衣籃
  const y = R.y + R.h * 0.45;
  if (R.w > 52) K.put('shelf', R.x + R.w - 21, R.y + 12, 13, 6, { cols: ['#3f7fb5', '#e8e4d8', '#d9664a'], st: 0.26 });
  K.box(R.x + R.w - 27, y, 21, 6.4, '#b9c6cc', 3);
  K.box(R.x + R.w - 14, y + 1.2, 6, 4, '#3f8fc0', 1.6);
  K.box(R.x + 6, y, 10, 9, '#a98a5e', 1.6);
  K.dot(R.x + 9.6, y + 4.4, 2.6, '#e5e2d8');
  K.dot(R.x + 12.6, y + 5, 2.3, '#4f6f96');
  // 晾衣架：上面的防火衣由 stnRmWash 畫
  const ry = R.y + R.h - 14.5;
  K.flat(R.x + 4, R.y + R.h - 6.4, R.w - 8, 3, 'rgba(0,0,0,.22)');
  K.line('#c3cacd', 1.3, [[R.x + 4, ry], [R.x + R.w - 4, ry]]); // prettier-ignore
  for (const x of [R.x + 4, R.x + R.w - 4]) K.dot(x, ry, 1.5, '#59636a');
};

/** 健身房：跑步機、臥推架、啞鈴架、划船機、飛輪、沙包、地墊 */
STN_STILL.gym = (K, R) => {
  const bot = R.y + R.h,
    rx = R.x + R.w - 14,
    ry = R.y + 15;
  // 鏡牆
  K.flat(R.x + 34, R.y + 10.6, R.w - 52, 2.4, '#a9cbd8');
  K.flat(R.x + 34, R.y + 10.6, R.w - 52, 0.8, '#e2f0f5');
  for (let x = R.x + 54; x < rx - 8; x += 20) K.flat(x, R.y + 10.6, 0.6, 2.4, '#5f7a86');
  for (let k = 0; k < 2; k++) {
    const x = R.x + 5 + k * 13,
      y = R.y + 16;
    K.box(x, y, 10.6, 23, '#59646c', 1.4);
    K.flat(x + 2, y + 6, 6.6, 16, '#1b2024');
    K.box(x + 0.6, y + 0.6, 9.4, 4, '#2a3137', 1);
    K.flat(x, y + 4, 1.4, 9, '#aab3b8');
    K.flat(x + 9.2, y + 4, 1.4, 9, '#aab3b8');
  }
  // 臥推架
  const bx = R.x + 36,
    by = R.y + 20;
  K.box(bx, by, 7, 19, '#9a3b34', 1.4);
  K.flat(bx - 1.6, by - 2, 1.4, 6, '#aab3b8');
  K.flat(bx + 7.2, by - 2, 1.4, 6, '#aab3b8');
  K.line('#c9d0d3', 1.3, [[bx - 9, by + 2.6], [bx + 16, by + 2.6]]); // prettier-ignore
  for (const e of [bx - 9, bx + 13]) {
    K.box(e, by - 1, 1.5, 7.4, '#22272b', 0.3);
    K.box(e + 1.8, by + 0.2, 1.4, 5, '#b83c34', 0.3);
  }
  // 啞鈴架
  K.box(rx, ry, 11, R.h - 21, '#59646c', 0.5);
  for (let k = 0; k < Math.floor((R.h - 25) / 5.4); k++) {
    const y = ry + 3.6 + k * 5.4;
    K.flat(rx + 3, y - 0.5, 5, 1, '#c9d0d3');
    K.dot(rx + 2.8, y, 1.7, '#14181b');
    K.dot(rx + 8.2, y, 1.7, '#14181b');
  }
  // 地墊
  const mx = R.x + 50,
    right = rx - 4;
  if (mx + 30 < right) {
    K.box(mx, bot - 17, 14, 13, '#3f7f63', 1);
    K.box(mx + 15, bot - 17, 14, 13, '#4a6f94', 1);
  }
  // 單槓架、划船機、飛輪、沙包：房間夠寬才放
  const fx = R.x + 62;
  if (fx + 22 < right) {
    K.flat(fx, R.y + 17, 1.8, 6, '#59646c');
    K.flat(fx + 20, R.y + 17, 1.8, 6, '#59646c');
    K.line('#d5dadd', 1.5, [[fx, R.y + 20], [fx + 21, R.y + 20]]); // prettier-ignore
  }
  if (fx + 62 < right) {
    const y = R.y + 21;
    K.box(fx + 32, y, 29, 3.4, '#8f989d', 0.6);
    K.dot(fx + 34, y + 1.7, 4.2, '#2a3137');
    K.dot(fx + 34, y + 1.7, 2, '#59646c');
    K.box(fx + 48, y - 0.8, 4.4, 5, '#22272b', 1);
    for (let k = 0; k < 2; k++) {
      const x = fx + 34 + k * 12;
      K.box(x, bot - 21, 5, 15, '#39424a', 1.6);
      K.dot(x + 2.5, bot - 18, 3.1, '#59646c');
      K.flat(x - 1.6, bot - 15, 8.2, 1.1, '#c9d0d3');
      K.box(x + 1, bot - 10.4, 3, 4, '#14181b', 1.2);
    }
    K.shade(fx + 58, bot - 20, 9, 9, 1);
    K.dot(fx + 62.5, bot - 15.5, 4.6, '#9a3b34');
    K.dot(fx + 61.6, bot - 16.4, 2.4, '#b95a50');
    K.dot(fx + 62.5, bot - 15.5, 0.9, '#d5dadd');
  }
};

/** 勤教室：白板、投影幕、附桌板的椅子、講桌、轄區圖、資料櫃 */
STN_STILL.brief = (K, R) => {
  const wx = R.x + R.w * 0.3,
    ww = R.w * 0.55,
    rx = R.x + R.w,
    bot = R.y + R.h;
  K.box(wx - 1, R.y + 10.2, ww + 2, 8.4, '#aab3b8', 0.5);
  K.flat(wx, R.y + 11, ww, 7, '#e9edec');
  const n = Math.max(3, Math.min(5, Math.floor((R.w - 16) / 12)));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) {
      const x = R.x + 13.5 + k * 12,
        y = R.y + 32 + r * 15;
      K.chair(x, y, -Math.PI / 2, ['#4f7f9c', '#5c8f78', '#8a6a55'][K.si % 3], 0.6);
      K.box(x - 3.4, y - 7.6, 6.8, 3, '#b08a5c', 0.3);
      if (hsh(K.si * 9 + r * 5 + k, 663) < 0.4) K.flat(x - 1.6, y - 7, 2.8, 1.9, '#eeeadd');
    }
  if (R.w <= 100) return;
  K.box(rx - 33, R.y + 23, 13, 8, K.wood, 0.6);
  K.flat(rx - 30, R.y + 24.6, 6, 4, '#eeeadd');
  // 國旗與局旗
  for (const [x, c] of /** @type {[number, string][]} */ ([
    [rx - 12, '#b3342c'],
    [rx - 7, '#2f5f9c'],
  ])) {
    K.dot(x, R.y + 14, 1, '#d9b04a');
    K.box(x - 1.8, R.y + 14.6, 3.8, 6, c, 0.6);
  }
  // 轄區圖
  const mx = rx - 29,
    my = bot - 33;
  K.box(mx, my, 24, 18, '#8a6238', 0.3);
  K.flat(mx + 1, my + 1, 22, 16, '#dfe8dc');
  K.flat(mx + 1, my + 11, 9, 6, '#bcd6a8');
  K.line('#5fa8cc', 1.7, [[mx + 4, my + 2], [mx + 12, my + 9], [mx + 15, my + 16]]); // prettier-ignore
  K.line('#e0a63a', 1, [[mx + 2, my + 12], [mx + 10, my + 5], [mx + 21, my + 10]]); // prettier-ignore
  K.line('#8d979c', 0.6, [[mx + 17, my + 2], [mx + 19, my + 16]]); // prettier-ignore
  K.dot(mx + 11, my + 8, 1.4, '#d9382e');
  K.put('file', rx - 52, bot - 10.5, 22, 7, { rot: 2 });
  fnPlant(K.P, 3.6, rx - 7.5, bot - 8);
};

/** 二樓寢室的床：出缺床位捲起床墊；被子顏色每個分隊一套；有人睡的床由 stnSleeper 疊上去 */
function stnPaintDorm(g, L, beds, isVac, sleepIdx, si) {
  const K = new StnKit(g, si);
  beds.forEach((/** @type {any} */ bd, /** @type {number} */ k) => {
    const [bx, by, bW, bH, top, rm, fem] = bd,
      boss = rm === 'boss',
      vac = isVac(k);
    K.box(bx, by, bW, bH, boss ? K.wood : '#5f6c77', 0.8);
    K.flat(bx + 1, by + 1, bW - 2, bH - 2, vac ? '#6a5a48' : '#cfcabb');
    if (!boss) {
      // 上下舖：四支床柱與側邊爬梯
      for (const x of [bx - 0.4, bx + bW - 1.6])
        for (const y of [by - 0.4, by + bH - 1.6]) K.flat(x, y, 2, 2, '#2f3840');
      for (let j = 0; j < 3; j++) K.flat(bx + bW - 0.4, by + bH * 0.34 + j * 3, 1.8, 0.9, '#aab5bd');
    }
    if (vac) {
      for (let j = 1; j < 6; j++) K.flat(bx + 1, by + (bH * j) / 6, bW - 2, 0.6, 'rgba(30,20,10,.5)');
      K.box(bx + 1.5, top ? by + 1.5 : by + bH - 7, bW - 3, 5.5, '#a59478', 2.4);
      g.fillStyle = '#fbbf24';
      g.font = '700 7px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      stnTxt(g, '缺', bx + bW / 2, by + bH / 2 + (top ? 2 : -2));
      return;
    }
    K.box(bx + 2, top ? by + 1.8 : by + bH - 6.3, bW - 4, 4.5, '#eeebe0', 1.4);
    if (sleepIdx.includes(k)) return stnSleeper(g, bx, by, bW, bH, top, k + 20, fem, K.quilt);
    // 沒人睡：被子摺成方塊放在床尾，或攤平
    const q = fem ? '#a86f84' : K.quilt;
    if (hsh(si * 11 + k, 665) < 0.55) {
      const y = top ? by + bH - 8 : by + 2;
      K.box(bx + 2, y, bW - 4, 6, q, 1);
      K.flat(bx + 2.6, y + 2.8, bW - 5.2, 0.6, 'rgba(0,0,0,.22)');
    } else {
      const y = top ? by + 8 : by + 2,
        h = bH - 10;
      K.P.box(bx + 1.4, y, bW - 2.8, h, q, 0.06);
      K.flat(bx + 1.8, top ? y : y + h - 2, bW - 3.6, 2, '#ddd8ca');
      K.line('rgba(0,0,0,.16)', 0.6, [[bx + 3, y + 3], [bx + bW * 0.6, y + h - 3]]); // prettier-ignore
    }
  });
  // 女寢拉簾
  const fb = beds.find((/** @type {any} */ b) => b[6]);
  if (!fb) return;
  const cx = fb[0] - 1.8,
    y0 = L.crew.y + 11,
    y1 = L.crew.y + L.crew.h - 3;
  /** @type {number[][]} */
  const pts = [];
  for (let y = y0, j = 0; y <= y1; y += 2, j++) pts.push([cx + (j % 2 ? 0.9 : -0.9), y]);
  K.line(
    'rgba(0,0,0,.3)',
    2.2,
    pts.map(([x, y]) => [x + 0.9, y]),
  );
  K.line('#c98aa4', 1.8, pts);
  g.fillStyle = '#f7b6cf';
  g.font = '600 6.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stnTxt(g, '女寢', fb[0] + fb[2] / 2, L.crew.y + L.crew.h / 2 + 1);
}
