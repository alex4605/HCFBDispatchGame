// 小澳國際機場俯視圖：跑道與滑行道標線、航廈與空橋、停機坪、塔台、貨運站、棚廠、油庫（配置見 world/airport.js 的 AL）
// 夜間的跑道燈、進場燈與 PAPI 在 site-lights.js
'use strict';
const CIV_JET = /** @type {Array<[number, number]>} */ ([
  [0.5, 0],
  [0.485, 0.026],
  [0.44, 0.048],
  [0.36, 0.055],
  [0.12, 0.055],
  [-0.14, 0.45],
  [-0.21, 0.46],
  [-0.1, 0.055],
  [-0.3, 0.05],
  [-0.39, 0.03],
  [-0.47, 0.17],
  [-0.51, 0.17],
  [-0.48, 0.012],
]);
/** 民航機：機翼、發動機、窗列、垂直尾翼塗裝；cargo 為沒有客艙窗的貨機 */
function civJet(g, len, col, cargo) {
  craftShadow(g, CIV_JET, len, len * 0.035);
  // 發動機在機翼下方，只露出前緣
  g.fillStyle = '#7d868e';
  for (const s of [-1, 1])
    (scRR(g, len * 0.03, s * len * 0.155 - len * 0.026, len * 0.11, len * 0.052, len * 0.02), g.fill());
  craftHull(g, CIV_JET, len, '#e4e8eb', 'rgba(70,80,90,.6)');
  g.fillStyle = 'rgba(120,132,142,.35)';
  g.fillRect(-len * 0.08, -len * 0.056, len * 0.2, len * 0.112); // 翼根
  g.strokeStyle = 'rgba(90,100,110,.5)';
  g.lineWidth = len * 0.005;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(-len * 0.075, s * len * 0.09);
    g.lineTo(-len * 0.17, s * len * 0.4);
    g.stroke();
  }
  g.fillStyle = '#f6f8f9';
  g.fillRect(-len * 0.32, -len * 0.024, len * 0.76, len * 0.048);
  if (!cargo) {
    g.fillStyle = 'rgba(50,64,78,.7)';
    for (const s of [-1, 1])
      for (let x = -0.24; x < 0.4; x += 0.024)
        g.fillRect(x * len, s * len * 0.045 - len * 0.003, len * 0.009, len * 0.006);
  }
  g.fillStyle = '#23303c';
  g.fillRect(len * 0.452, -len * 0.026, len * 0.016, len * 0.052);
  g.fillStyle = col;
  g.fillRect(-len * 0.49, -len * 0.01, len * 0.17, len * 0.02); // 垂直尾翼
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(-len * 0.13, s * len * 0.44);
    g.lineTo(-len * 0.215, s * len * 0.455);
    g.lineTo(-len * 0.205, s * len * 0.42);
    g.closePath();
    g.fill();
  }
}
const AIR_LIV = ['#1f7a5a', '#6a3fa0', '#c8332c', '#1d4ed8', '#e08a2c', '#0e7490'];
/** 登機門的 x（機場座標）：第三個門目前沒有飛機 */
const AIR_GATES = [7.6, 9.9, 12.2, 14.5, 16.8, 18.9];
const AIR_EMPTY = 2;
/** 停機坪滑行線的 y（機場座標） */
const AIR_LANE_Y = 6.55;
/** 停機坪滑行線的起訖 x：航廈前、貨運與棚廠前 */
const AIR_LANE_X = [
  [6.6, 19.9],
  [23.2, 33.4],
];

/** 民用機場的範圍；這局沒有機場時是空框，呼叫的地方本來就只在有機場時畫 */
const apBox = () => AP || { x0: 0, x1: -1, y0: 0, y1: -1 };
/** 整座機場（單位為格，AP 左上角為原點） */
function airportArt(s, g) {
  const ap = apBox();
  const W = ap.x1 - ap.x0 + 1,
    H = ap.y1 - ap.y0 + 1,
    [r0, r1] = AL.rx,
    ry = AL.runways[0],
    ty = AL.twys[0];
  s.R(0, 0, W, H, '#33422c');
  for (let i = 0; i < 26; i++) s.R(0, 7.9 + i * 0.16, W, 0.08, 'rgba(255,255,255,.012)'); // 割草紋
  // 鋪面：航廈與停機坪、貨運坪、棚廠坪
  s.R(4, 2, 16.6, ty - 1.88, '#4b4f53');
  s.R(22, 2, W - 22.15, ty - 1.88, '#4b4f53');
  for (let x = 4.5; x < W - 0.3; x += 0.5) s.R(x, 4, 0.01, ty - 3.88, 'rgba(0,0,0,.13)');
  for (let y = 4.5; y < ty; y += 0.5) s.R(4, y, W - 4.2, 0.01, 'rgba(0,0,0,.13)');
  // 停車場
  s.R(4, 0.08, 13.7, 0.84, '#3e4144');
  for (let i = 0; i <= 52; i++) s.R(4.05 + i * 0.26, 0.12, 0.01, 0.76, 'rgba(235,232,215,.28)');
  s.R(4, 0.46, 13.7, 0.08, '#4a6a3c');
  for (let i = 0; i < 52; i++)
    for (const b of [0, 1])
      if (hsh(i, 31 + b) > 0.42)
        artCiv(
          g,
          4.18 + i * 0.26,
          b ? 0.72 : 0.28,
          b ? -Math.PI / 2 : Math.PI / 2,
          hsh(i, 33) > 0.6 ? 'suv' : 'sedan',
          i * 2 + b,
        );
  airportTerminal(s, g);
  airportAprons(s, g, ty);
  // 跑道；滑行道在道路之後才畫（site-taxiway.js）
  const w = r1 - r0 + 1;
  s.R(r0 - 1.3, ry + 0.02, w + 2.6, 0.96, '#3a3d40'); // 跑道端安全區
  for (const f of [-1, 1])
    for (let i = 0; i < 3; i++) {
      // 黃色人字紋：尖端朝跑道，這段不能起降也不能滑行
      const x = (f < 0 ? r0 : r1 + 1) + f * (0.16 + i * 0.36);
      s.L([[x + f * 0.34, ry + 0.1], [x, ry + 0.5], [x + f * 0.34, ry + 0.9]], 'rgba(214,184,58,.6)', 0.05); // prettier-ignore
    }
  runwayArt(s, r0, ry + 0.06, w, 0.88, 8);
  siteText(g, r0 + 0.98, ry + 0.5, Math.PI / 2, '09', 0.42);
  siteText(g, r1 + 1 - 0.98, ry + 0.5, -Math.PI / 2, '27', 0.42);
  // PAPI 燈箱、風向袋、進場雷達、左右定位台
  airfieldPapiArt(s, AIR_CIV);
  s.O(20.5, 8.4, 0.2, 0.2, '#e8e4d8', 0.03);
  s.P(
    [
      [20.5, 8.36],
      [20.86, 8.28],
      [20.86, 8.36],
      [20.5, 8.44],
    ],
    '#e8742c',
  );
  s.O(29.6, 10.8, 0.24, 0.24, '#8d9198');
  s.B(29.44, 10.68, 0.32, 0.24, '#c9742c');
  s.R(29.34, 10.77, 0.52, 0.06, '#f1f1ec');
  for (let i = 0; i < 7; i++) s.R(r0 - 1.62, ry + 0.2 + i * 0.09, 0.05, 0.05, '#d8743a');
  // 圍界道路與圍牆
  s.R(0.1, H - 0.36, W - 0.2, 0.16, '#45463f');
  siteFence(s, W, H, '');
}
/** 航廈：波浪屋頂、天窗、車道雨庇、空橋與客機 */
function airportTerminal(s, g) {
  s.R(6.2, 1.98, 13.4, 0.3, '#6a6d70'); // 出境車道
  s.B(6.6, 2.16, 12.6, 0.16, '#d3dade');
  s.B(6.3, 2.36, 13.2, 1.0, '#a9b6bf');
  for (let i = 0; i < 33; i++) s.R(6.3 + i * 0.4, 2.36, 0.2, 1.0, 'rgba(255,255,255,.1)');
  s.R(6.3, 2.36, 13.2, 0.06, 'rgba(255,255,255,.4)');
  for (let i = 0; i < 6; i++) s.R(6.8 + i * 2.15, 2.6, 1.5, 0.2, 'rgba(80,150,190,.75)');
  roofKit(s, 6.5, 2.92, 12.8, 0.34, 121);
  roofKit(s, 6.5, 2.92, 6, 0.34, 122);
  s.B(6.9, 3.32, 12, 0.24, '#8d9aa4'); // 登機長廊
  s.R(6.9, 3.48, 12, 0.05, '#4a7f9c');
  for (let i = 0; i < 9; i++) artCiv(g, 7.2 + i * 1.35, 2.08, 0, i % 3 ? 'sedan' : i % 2 ? 'bus' : 'van', 130 + i);
  AIR_GATES.forEach((x, i) => {
    // 停機導引線、空橋（旋轉平台與伸縮段）
    s.R(x - 0.01, 3.7, 0.02, AIR_LANE_Y - 3.7, '#d8b84a');
    s.R(x - 0.12, 3.86, 0.24, 0.02, '#d8b84a');
    s.O(x - 0.55, 3.62, 0.12, 0.12, '#707b84');
    if (i === AIR_EMPTY) {
      s.R(x - 0.62, 3.6, 0.14, 0.62, '#c9d1d7');
      s.R(x - 0.66, 4.16, 0.22, 0.14, '#5b666f');
      return;
    }
    s.L(
      [
        [x - 0.55, 3.62],
        [x - 0.13, 4.22],
      ],
      'rgba(0,0,0,.3)',
      0.17,
    );
    milV(g, x, 4.62, -Math.PI / 2, i === 5 ? 1.7 : 1.92, 0, (q, P) => civJet(q, P, AIR_LIV[i], false));
    s.L(
      [
        [x - 0.57, 3.58],
        [x - 0.15, 4.18],
      ],
      '#c9d1d7',
      0.14,
    );
    s.R(x - 0.2, 4.1, 0.13, 0.14, '#5b666f');
    // 地勤：行李拖車、加油車、推車頭
    artAt(g, x + 0.63, 5.33, Math.PI, 0.5, (q, P) => airTug(q, P, 3, false));
    artCiv(g, x + 0.62, 4.3, 0.3, 'truck', 140 + i);
    s.B(x - 0.05, 3.72, 0.1, 0.13, '#e0c040');
    for (const [a, b] of [
      [-0.2, 4.95],
      [0.24, 5.05],
      [0.3, 4.05],
    ])
      s.O(x + a, b, 0.018, 0.014, '#e8f04a');
  });
}
/** 塔台、貨運站、修護棚廠、油庫與遠端機坪 */
function airportAprons(s, g, ty) {
  // 塔台：矮樓＋高塔＋玻璃管制室
  const [tx, tz] = AL.tower;
  s.R(tx, tz, 1, 1, '#4b4f53');
  s.B(tx + 0.1, tz + 0.12, 0.8, 0.34, '#8d9aa4');
  s.O(tx + 0.62, tz + 0.76, 0.24, 0.24, 'rgba(0,0,0,.4)');
  s.O(tx + 0.5, tz + 0.64, 0.24, 0.24, '#d3dade');
  s.O(tx + 0.5, tz + 0.64, 0.19, 0.19, '#24465a');
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    s.L(
      [
        [tx + 0.5 + Math.cos(a) * 0.09, tz + 0.64 + Math.sin(a) * 0.09],
        [tx + 0.5 + Math.cos(a) * 0.2, tz + 0.64 + Math.sin(a) * 0.2],
      ],
      '#d3dade',
      0.012,
    );
  }
  s.O(tx + 0.5, tz + 0.64, 0.09, 0.09, '#eef2f4');
  s.O(tx + 0.5, tz + 0.64, 0.03, 0.03, '#c8332c');
  // 貨運站：月台貨車、盤櫃、貨機
  const [c0, c1] = AL.cargo;
  siteHall(s, c0 + 0.1, 2.36, c1 - c0 + 0.8, 1.0, '#6f7f8a');
  for (let i = 0; i < 9; i++) artCiv(g, c0 + 0.4 + i * 0.53, 2.18, Math.PI / 2, 'truck', 150 + i);
  for (let i = 0; i < 16; i++)
    s.B(c0 + 0.2 + i * 0.28, 3.5 + (i % 3) * 0.17, 0.15, 0.12, ['#c9d1d7', '#d8d2b8', '#8aa0b0'][i % 3]);
  milV(g, 24.3, 5.15, -Math.PI / 2, 2.3, 0, (q, P) => civJet(q, P, '#c8332c', true));
  milV(g, 27.1, 5.2, -Math.PI / 2, 2.0, 0, (q, P) => civJet(q, P, '#e0b04a', true));
  // 修護棚廠：機尾露在門外
  const [h0, h1] = AL.hangar;
  milV(g, 30.4, 3.9, Math.PI / 2, 1.9, 0, (q, P) => civJet(q, P, AIR_LIV[1], false));
  siteHall(s, h0 + 0.05, 2.12, 2.4, 1.5, '#7d8790');
  siteHall(s, h1 - 0.45, 2.12, 1.4, 1.5, '#74808a');
  s.R(h0 + 0.05, 3.6, 2.4, 0.05, '#23282c');
  milV(g, 32.6, 5.3, 0.4, 1.5, 0, (q, P) => civJet(q, P, AIR_LIV[5], false));
  // 油庫：防溢堤、油槽、加油車
  const [f0, f1] = AL.fuel;
  s.R(f0 + 0.05, 2.1, f1 - f0 + 0.85, 1.7, '#8a8372');
  s.R(f0 + 0.12, 2.17, f1 - f0 + 0.71, 1.56, '#5a564a');
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const x = f0 + 0.55 + i * 0.94,
        y = 2.55 + j * 0.8;
      s.O(x + 0.05, y + 0.06, 0.32, 0.32, 'rgba(0,0,0,.35)');
      s.O(x, y, 0.32, 0.32, '#d6d3c7');
      s.O(x, y, 0.26, 0.26, '#ebe9df');
      s.R(x - 0.3, y - 0.012, 0.6, 0.024, '#a5a195');
    }
  for (let i = 0; i < 3; i++)
    milV(g, f0 + 0.5 + i * 0.7, 4.4, 0, 0.42, 0, (q, P) =>
      tacRdCivCar(q, 'truck', P, P * 0.34, '#e4e8eb', { T: 0, h: 0.3 }),
    );
  // 遠端機坪：小型機
  for (let i = 0; i < 2; i++)
    milV(g, 36.2 + i * 1.2, 5.6, -Math.PI / 2, 0.8, 0, (q, P) => civJet(q, P, AIR_LIV[i + 2], false));
  // 機場消防隊前的待命坪
  s.R(4.1, 4.05, 1.8, 1.7, '#55585b');
  for (let i = 0; i < 3; i++) s.R(4.25 + i * 0.55, 4.15, 0.02, 1.5, '#e8c65a');
  // 機動區邊界紅線：滑行道與聯絡道路的開口斷開
  let a = 4;
  for (const [p, q] of [...airTaxiOpen().sort((m, n) => m[0] - n[0]), [38.8, 38.8]]) {
    if (p > a) s.R(a, ty - 0.05, p - a, 0.02, '#c8332c');
    a = Math.max(a, q);
  }
}
/** 地形之後呼叫；道路與滑行道之後才畫上去 */
function airportPass(c) {
  const ap = apBox();
  const g = ctx;
  g.save();
  g.translate(ap.x0 * c, ap.y0 * c);
  g.beginPath();
  g.rect(0, 0, (ap.x1 - ap.x0 + 1) * c + 0.6, (ap.y1 - ap.y0 + 1) * c + 0.6);
  g.clip();
  g.scale(c, c);
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  siteCullSet({ x0: ap.x0, y0: ap.y0 }, 0);
  airportArt(sightPen(g), g);
  siteCull = null;
  g.restore();
}
/** 設施名稱（字不隨夜色變暗） */
function airportNames(c, x0, x1, y0, y1) {
  const ap = apBox();
  if (!AP || ap.x0 > x1 || ap.x1 < x0 || ap.y0 > y1 || ap.y1 < y0) return;
  const lab = (t, x, y, col) => {
    ctx.fillStyle = col || '#e6e3d6';
    ctx.fillText(t, (ap.x0 + x) * c, (ap.y0 + y) * c);
  };
  ctx.save();
  ctx.font = '700 ' + Math.max(11, Math.min(17, c * 0.2)) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.85)';
  ctx.shadowBlur = 4;
  lab('小澳國際機場航廈', 12.9, 2.86);
  lab('塔台', AL.tower[0] + 0.5, AL.tower[1] + 0.3);
  lab('貨運站', (AL.cargo[0] + AL.cargo[1] + 1) / 2, 2.86);
  lab('修護棚廠', AL.hangar[0] + 1.25, 2.6);
  lab('油庫', (AL.fuel[0] + AL.fuel[1] + 1) / 2, 1.94);
  ctx.restore();
}
