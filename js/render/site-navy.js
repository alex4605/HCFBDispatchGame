// 左屯海軍基地俯視圖：左側軍港（突堤、巡防艦、登陸艦、潛艦、快艇），右上修船廠、指揮部與海軍醫院，下半部是陸戰隊基地
// 佔地由 world-shape.js 的 HOLD.navy 決定，左邊 m.fill 欄是港池
'use strict';

/** 潛艦：水滴形艦身、帆罩與十字舵 */
function milSub(g, len) {
  const hull = /** @type {Array<[number, number]>} */ ([
    [0.5, 0],
    [0.46, 0.04],
    [0.36, 0.058],
    [-0.2, 0.056],
    [-0.42, 0.02],
    [-0.5, 0],
  ]);
  craftShadow(g, hull, len, len * 0.02);
  craftHull(g, hull, len, '#2c3338', 'rgba(10,14,18,.8)');
  g.fillStyle = '#3b444a';
  g.fillRect(-len * 0.3, -len * 0.014, len * 0.7, len * 0.028);
  g.fillStyle = '#1c2125';
  g.beginPath();
  g.ellipse(len * 0.12, 0, len * 0.075, len * 0.022, 0, 0, TAU);
  g.fill();
  g.fillRect(len * 0.13, -len * 0.06, len * 0.028, len * 0.12);
  g.fillRect(-len * 0.45, -len * 0.065, len * 0.04, len * 0.13);
}
/** 港勤拖船 */
function milTug(g, len) {
  const hull = /** @type {Array<[number, number]>} */ ([
    [0.5, 0],
    [0.4, 0.14],
    [0.1, 0.19],
    [-0.45, 0.17],
    [-0.5, 0.1],
  ]);
  craftShadow(g, hull, len, len * 0.04);
  craftHull(g, hull, len, '#2a2d30', '#c98a2b');
  g.fillStyle = '#e8e4d8';
  g.fillRect(-len * 0.02, -len * 0.1, len * 0.26, len * 0.2);
  g.fillStyle = '#c8332c';
  g.fillRect(-len * 0.18, -len * 0.06, len * 0.12, len * 0.12);
}

/** 防波堤：消波塊與堤頂路，把港池圍起來，西側留出入港口 */
function navyMole(s, H, e) {
  const put = (x, y, w, h) => {
    s.R(x - 0.06, y - 0.06, w + 0.12, h + 0.12, 'rgba(180,215,230,.16)');
    const n = Math.round(Math.max(w, h) / 0.12);
    for (let i = 0; i < n; i++)
      for (const q of [0.04, 0.96]) {
        const f = (i + 0.5) / n,
          a = hsh(i, Math.round(q * 10 + x * 7 + y * 3));
        if (w > h) s.O(x + w * f, y + h * q, 0.05 + a * 0.03, 0.05, a > 0.5 ? '#77756c' : '#66645c');
        else s.O(x + w * q, y + h * f, 0.05, 0.05 + a * 0.03, a > 0.5 ? '#77756c' : '#66645c');
      }
    if (w > h) s.R(x, y + h * 0.28, w, h * 0.44, '#9b978a');
    else s.R(x + w * 0.28, y, w * 0.44, h, '#9b978a');
  };
  put(0.14, 0.1, e - 0.14, 0.26);
  put(0.14, 0.2, 0.26, 4.0);
  put(0.14, 6.9, 0.26, H - 7.1);
  put(0.14, H - 0.36, e - 0.14, 0.26);
  // 入港口兩側的燈塔：右紅左綠
  for (const [y, col] of /** @type {[number, string][]} */ ([
    [4.16, '#2f9a5a'],
    [6.94, '#c8332c'],
  ])) {
    s.O(0.27, y, 0.16, 0.16, '#b9b5a8');
    s.O(0.27, y, 0.09, 0.09, col);
    s.O(0.27, y, 0.04, 0.04, '#f4f2ea');
  }
}
/** 軍港：岸壁、三座突堤與停靠的艦艇 */
function navyHarbour(s, H, g, e) {
  navyMole(s, H, e);
  s.R(e, 0.06, 0.62, H - 0.12, '#77756c');
  s.R(e - 0.05, 0.06, 0.08, H - 0.12, '#a09d91');
  s.R(e + 0.07, 0.06, 0.014, H - 0.12, '#d6b23a');
  for (const x of [0.2, 0.46]) s.R(e + x, 1.8, 0.012, H - 3.2, '#3a3a36'); // 吊車軌道
  for (let y = 0.4; y < H - 0.3; y += 0.35) s.O(e - 0.01, y, 0.02, 0.02, '#23262a');
  /** @type {[number, number][]} */
  const piers = [
    [1.0, 2.35],
    [2.3, 5.5],
    [1.0, 8.6],
  ];
  for (const [x, y] of piers) {
    s.R(x + 0.05, y - 0.1, e - x, 0.32, 'rgba(0,0,0,.3)');
    s.R(x, y - 0.16, e - x + 0.02, 0.32, '#8d8a80');
    for (const q of [-0.16, 0.13]) s.R(x, y + q, e - x, 0.03, '#b5b1a4');
    s.R(x, y - 0.006, e - x, 0.012, 'rgba(214,178,58,.7)');
    for (let q = x + 0.3; q < e - 0.2; q += 0.8) {
      s.R(q, y - 0.1, 0.09, 0.05, '#4d6a7a'); // 岸電箱
      s.O(q + 0.4, y + 0.14, 0.02, 0.02, '#23262a');
      s.O(q + 0.4, y - 0.14, 0.02, 0.02, '#23262a');
    }
  }
  // 艦艏朝外；舷梯搭在突堤上
  const ship = (x, y, len, kind) => milV(g, x, y, Math.PI, len, 0, (q, P) => milShip(q, P, kind));
  const plank = (x, y, h) => s.R(x, y, 0.045, h, '#e4e1d6');
  ship(3.4, 1.8, 4.6, 'frigate');
  ship(3.4, 2.9, 4.6, 'frigate');
  plank(3.1, 2.08, 0.16);
  plank(3.7, 2.48, 0.16);
  milV(g, 3.95, 5.1, Math.PI, 2.7, 0, (q, P) => milSub(q, P));
  for (const x of [3.3, 5.1]) ship(x, 5.92, 1.7, 'missile');
  plank(4.1, 5.2, 0.15);
  ship(3.5, 7.95, 4.3, 'land');
  plank(4.4, 8.32, 0.14);
  ship(3.4, 9.16, 4.6, 'frigate');
  plank(3.2, 8.72, 0.16);
  milV(g, 1.5, 4.2, 0.5, 0.75, 0, (q, P) => milTug(q, P));
  milV(g, 5.45, 3.95, -1.5, 0.75, 0, (q, P) => milTug(q, P));
  // 岸壁門式吊車與補給卡車
  for (const y of [3.3, 6.9]) {
    s.R(e - 0.62, y - 0.035, 1.2, 0.07, '#e0a23a');
    s.R(e + 0.17, y - 0.16, 0.32, 0.32, '#c98a2b');
    s.R(e + 0.23, y - 0.1, 0.2, 0.2, '#7a5518');
  }
  artTruck(g, 5.2, 2.35, 0, 'box', 41);
  artTruck(g, 5.3, 8.6, Math.PI, 'fuel', 42);
  artTruck(g, e + 0.33, 4.5, Math.PI / 2, 'canvas', 43);
}
/** 修船廠、補給倉庫、艦隊指揮部與直升機坪 */
function navyYard(s, g, e) {
  // 乾船塢：通海的長槽，塢門關著，潛艦架在塢墩上
  s.R(e - 0.06, 0.34, 3.7, 1.24, '#a09d91');
  s.R(e + 0.06, 0.44, 3.48, 1.04, '#6f6d64');
  s.R(e + 0.12, 0.54, 3.34, 0.84, '#4c4b45');
  s.R(e - 0.06, 0.42, 0.12, 1.08, '#3f5a6a');
  for (let i = 0; i < 9; i++) s.R(e + 0.5 + i * 0.32, 0.7, 0.07, 0.52, '#2e2d29');
  milV(g, e + 1.85, 0.96, 0, 2.7, 0, (q, P) => milSub(q, P));
  for (const y of [0.72, 1.16])
    for (let i = 0; i < 7; i++) s.R(e + 0.9 + i * 0.28, y, 0.2, 0.03, 'rgba(224,162,58,.8)'); // 鷹架
  s.R(e + 2.3, 0.3, 0.09, 1.32, '#e0a23a');
  s.R(e + 2.52, 0.3, 0.09, 1.32, '#e0a23a');
  s.R(e + 2.26, 0.62, 0.4, 0.2, '#7a5518');
  siteHall(s, e + 3.85, 0.3, 1.5, 1.24, '#66727d');
  siteHall(s, e + 5.5, 0.3, 1.5, 1.24, '#5f6b76');
  milRoad(s, e + 0.66, 1.7, 6.5, 0.17);
  milRoad(s, e + 0.68, 1.86, 0.17, 3.34);
  // 倉庫與貨櫃場
  siteHall(s, e + 1.0, 2.0, 1.7, 0.72, '#5d6b63');
  siteHall(s, e + 2.86, 2.0, 1.3, 0.72, '#6b6f5a');
  s.R(e + 1.0, 2.86, 1.7, 0.78, '#54534b');
  for (let i = 0; i < 18; i++)
    s.B(
      e + 1.07 + (i % 6) * 0.27,
      2.92 + Math.floor(i / 6) * 0.23,
      0.24,
      0.12,
      ['#8a4a3a', '#3f6b7a', '#a08a4a', '#59653a'][Math.floor(hsh(i, 9) * 4)],
    );
  // 油槽區：防溢堤
  s.R(e + 2.86, 2.86, 1.3, 0.78, '#6b685c');
  s.R(e + 2.9, 2.9, 1.22, 0.7, '#4a4b44');
  for (const x of [3.22, 3.8]) {
    s.O(e + x + 0.04, 3.3, 0.25, 0.25, 'rgba(0,0,0,.35)');
    s.O(e + x, 3.25, 0.25, 0.25, '#d6d3c7');
    s.O(e + x, 3.25, 0.17, 0.17, '#ebe9df');
  }
  // 直升機坪與棚廠
  s.R(e + 1.0, 3.8, 3.2, 1.28, '#454a4c');
  for (const x of [1.55, 2.6]) {
    siteHelipad(s, e + x, 4.44, 0.44);
    milV(g, e + x, 4.44, -0.7, 0.8, 0, (q, P) => milHeli(q, P, 0.4 + x, '#8b98a3'));
  }
  siteHall(s, e + 3.2, 3.96, 0.86, 0.96, '#66727d');
  // 艦隊指揮部：L 形大樓、雷達罩、旗桿廣場
  siteBlock(s, e + 4.46, 2.04, 2.54, 0.56, '#8d97a0', 71);
  siteBlock(s, e + 4.46, 2.04, 0.6, 1.6, '#808b95', 72);
  siteText(g, e + 5.9, 2.34, 0, '艦隊指揮部', 0.17, 'rgba(30,38,46,.75)');
  s.R(e + 5.2, 2.76, 1.8, 0.86, '#69675c');
  milFlag(s, e + 5.9, 3.2);
  for (const [x, y, r] of [
    [6.62, 3.0, 0.2],
    [6.72, 3.4, 0.13],
  ]) {
    s.O(e + x + 0.04, y + 0.05, r, r, 'rgba(0,0,0,.3)');
    s.O(e + x, y, r, r, '#d7dce0');
    s.O(e + x - r * 0.2, y - r * 0.2, r * 0.5, r * 0.5, '#f4f6f7');
  }
  for (let i = 0; i < 5; i++) siteHut(s, e + 4.46, 3.86 + i * 0.25, 1.0, 0.18, '#6e7a63');
  siteLot(s, e + 5.62, 3.84, 1.38, 0.42, 7, '#4a4a44', (x, y, i) => artCiv(g, x, y, Math.PI / 2, i % 3 ? 'sedan' : 'suv', 60 + i)); // prettier-ignore
  siteLot(s, e + 5.62, 4.6, 1.38, 0.42, 7, '#4a4a44', (x, y, i) => artHmv(g, x, y, -Math.PI / 2, 11 + i, i % 2 ? 'hardtop' : 'turret')); // prettier-ignore
}
/** 海軍醫院：工字形病房大樓、樓頂停機坪、急診雨遮與救護車、庭園 */
function navyHospital(s, W, g) {
  const x = W - 4.72;
  s.R(x, 0.1, 4.62, 5.02, '#3b4a37');
  s.R(x, 0.1, 0.05, 5.02, '#52663f'); // 樹籬
  s.R(x + 0.2, 3.02, 4.42, 0.22, MIL_ROAD);
  s.R(x + 0.2, 2.6, 4.2, 0.42, '#4a4c50');
  siteBlock(s, x + 0.45, 0.35, 0.72, 2.2, '#d3d9d8', 73);
  siteBlock(s, x + 3.3, 0.35, 0.72, 2.2, '#d3d9d8', 74);
  siteBlock(s, x + 0.45, 1.08, 3.57, 0.78, '#c4cccc', 75);
  s.B(x + 1.62, 0.86, 1.24, 1.24, '#dfe4e3');
  siteHelipad(s, x + 2.24, 1.48, 0.5);
  siteText(g, x + 2.24, 0.62, 0, '海軍醫院', 0.27, 'rgba(236,242,240,.92)');
  for (const q of [x + 0.81, x + 3.66]) {
    s.O(q, 0.72, 0.17, 0.17, '#f4f6f5');
    s.R(q - 0.11, 0.69, 0.22, 0.06, '#c8332c');
    s.R(q - 0.03, 0.61, 0.06, 0.22, '#c8332c');
  }
  // 急診：紅色雨遮，救護車倒車進來
  s.R(x + 1.5, 2.1, 1.5, 0.44, '#e9ecea');
  s.R(x + 1.5, 2.46, 1.5, 0.08, '#c8332c');
  siteText(g, x + 2.24, 2.32, 0, '急診', 0.2, '#c8332c');
  for (const [q, v] of [
    [1.75, 0],
    [2.1, 0],
    [2.75, 1],
  ]) {
    g.save();
    g.translate(x + q, 2.78);
    g.rotate(Math.PI / 2);
    g.scale(v ? 0.048 : 0.05, 0.05);
    hospDocCarTop(g, '', false, 0);
    g.restore();
  }
  // 停車場、庭園與水池
  siteLot(s, x + 0.25, 3.4, 2.5, 0.4, 12, '#4a4c50', (px, py, i) => i % 5 !== 3 && artCiv(g, px, py, i % 2 ? Math.PI / 2 : -Math.PI / 2, i % 4 ? 'sedan' : 'van', 80 + i)); // prettier-ignore
  siteLot(s, x + 0.25, 4.0, 2.5, 0.4, 12, '#4a4c50', (px, py, i) => i % 4 !== 1 && artCiv(g, px, py, i % 3 ? -Math.PI / 2 : Math.PI / 2, i % 3 ? 'suv' : 'sedan', 95 + i)); // prettier-ignore
  for (const [a, b] of [
    [0.95, 0.62],
    [0.8, 0.5],
  ])
    s.O(x + 3.72, 4.15, a * 0.8, b, a > 0.9 ? '#8f8a78' : '#4b6a3d');
  s.O(x + 3.72, 4.15, 0.26, 0.2, '#b9b5a8');
  s.O(x + 3.72, 4.15, 0.21, 0.15, '#2f6f8c');
  s.R(x + 0.25, 4.62, 2.5, 0.05, '#8f8a78');
}
/** 陸戰隊基地：操場、兩棲車與戰車車場、下水坡道、營舍、田徑場與障礙場 */
function navyMarines(s, W, H, g, e) {
  s.R(e + 0.62, 5.5, W - e - 0.7, 0.03, '#a9a698');
  milRoad(s, e + 0.68, 5.42, 0.17, H - 5.6);
  milRoad(s, e + 4.72, 5.42, 0.17, H - 5.6);
  // 閱兵場與四個方隊
  s.R(e + 1.0, 5.66, 3.56, 1.5, '#5b5a50');
  s.L([[e + 1.06, 5.72], [e + 4.5, 5.72], [e + 4.5, 7.1], [e + 1.06, 7.1], [e + 1.06, 5.72]], 'rgba(235,232,215,.35)', 0.012); // prettier-ignore
  s.B(e + 2.2, 5.68, 1.16, 0.16, '#b5b0a2');
  s.R(e + 2.2, 5.68, 1.16, 0.06, '#8a2f2a');
  for (let i = 0; i < 4; i++) artSquad(g, e + 1.25 + i * 0.82, 6.4, 5, 6, 'marine', -Math.PI / 2);
  // 車棚與兩棲突擊車、戰車、裝甲車車場
  siteHall(s, e + 1.0, 7.34, 1.7, 0.7, '#5d6b63');
  siteHall(s, e + 2.86, 7.34, 1.7, 0.7, '#5d6b63');
  siteLot(s, e + 1.0, 8.2, 3.56, 0.52, 11, '#4a4a44', (x, y, i) => artAmph(g, x, y, -Math.PI / 2, 31 + i));
  siteLot(s, e + 1.0, 8.9, 3.56, 0.52, 11, '#4a4a44', (x, y, i) =>
    i < 6 ? artTank(g, x, y, -Math.PI / 2, 45 + i, 0) : artApc(g, x, y, -Math.PI / 2, 45 + i, 0),
  );
  // 下水坡道：兩棲突擊車一輛在坡上、一輛已經下水
  s.R(e - 0.5, 9.66, 1.3, 0.8, '#8d8a80');
  for (let i = 0; i < 7; i++)
    s.R(e - 0.5 + i * 0.12, 9.66, 0.06, 0.8, i < 3 ? 'rgba(20,60,80,.55)' : 'rgba(0,0,0,.16)');
  s.R(e + 0.8, 9.94, 0.5, 0.24, MIL_ROAD);
  artAmph(g, e + 0.3, 10.06, Math.PI, 61);
  for (const [x, y] of [
    [e - 1.1, 10.02],
    [e - 1.9, 9.98],
  ]) {
    s.P([[x + 0.2, y - 0.07], [x + 0.75, y - 0.2], [x + 0.62, y], [x + 0.75, y + 0.2], [x + 0.2, y + 0.07]], 'rgba(220,238,245,.3)'); // prettier-ignore
    artAmph(g, x, y, Math.PI, 62);
  }
  siteHall(s, e + 1.4, 9.66, 1.4, 0.86, '#6b6f5a');
  siteLot(s, e + 3.0, 9.66, 1.56, 0.86, 5, '#4a4a44', (x, y, i) => artTruck(g, x, y, -Math.PI / 2, i % 2 ? 'bench' : 'canvas', 63 + i)); // prettier-ignore
  // 營舍、餐廳與旅部
  for (let i = 0; i < 12; i++)
    siteHut(s, e + 5.08 + (i % 2) * 1.2, 5.72 + Math.floor(i / 2) * 0.4, 1.06, 0.26, '#6e7a63');
  siteBlock(s, e + 9.9, 5.66, 1.9, 0.5, '#8a8f7c', 76);
  s.R(e + 7.7, 6.0, 1.9, 0.44, '#69675c');
  milFlag(s, e + 8.6, 6.22);
  siteHall(s, e + 9.9, 6.36, 1.9, 0.56, '#7a6f5a');
  siteTrack(s, e + 9.75, 8.12, 2.02, 1.02);
  siteText(g, e + 9.75, 8.12, 0, 'ROCMC', 0.4, 'rgba(255,255,255,.28)');
  // 五百公尺障礙場、突擊吊橋塔與游泳池
  s.R(e + 5.08, 8.24, 2.26, 1.06, '#6b5a3f');
  milObstacles(s, e + 5.16, 8.32, 5, 0.19);
  s.R(e + 5.08, 9.5, 1.5, 0.86, '#a9a698');
  s.R(e + 5.16, 9.58, 1.34, 0.7, '#2f86a8');
  for (let i = 1; i < 6; i++) s.R(e + 5.16, 9.58 + i * 0.117, 1.34, 0.01, 'rgba(255,255,255,.55)');
  s.B(e + 6.86, 9.56, 0.34, 0.34, '#8a6a3c');
  s.L([[e + 7.03, 9.73], [e + 7.03, 10.5]], '#c9b98f', 0.02); // prettier-ignore
  siteLot(s, e + 7.7, 9.4, 4.1, 0.46, 12, '#4a4a44', (x, y, i) => artTruck(g, x, y, -Math.PI / 2, i % 5 === 4 ? 'fuel' : i % 2 ? 'bench' : 'canvas', 51 + i)); // prettier-ignore
  siteLot(s, e + 7.7, 10.1, 4.1, 0.44, 13, '#4a4a44', (x, y, i) => artHmv(g, x, y, Math.PI / 2, 71 + i, i % 3 ? 'hardtop' : 'turret')); // prettier-ignore
}
function navyArt(s, W, H, m, g) {
  const e = m.fill,
    p = sitePlan(s);
  s.R(e, 0, W - e + 0.1, H + 0.1, '#363f36');
  navyHarbour(p, H, g, e);
  milRoad(p, e + 0.6, 5.2, W - e - 0.6, 0.22);
  navyYard(p, g, e);
  navyMarines(p, W, H, g, e);
  const lawn = sitePlan(s); // 醫院有自己的草坪，樹種得密一點
  navyHospital(lawn, W, g);
  lawn.plant(W - 4.6, 0.2, 4.4, 4.8, 0.34, 0.085);
  p.used.push([W - 4.75, 0, 4.75, 5.15]);
  p.plant(e + 0.7, 0.1, W - e - 0.8, H - 0.2, 0.5, 0.085);
  siteFence(s, W, H, 'l', e + 0.02);
  s.R(W - 0.07, 5.18, 0.1, 0.26, MIL_ROAD);
  siteGate(s, g, W - 0.15, 5.36, 0);
  for (const y of [5.12, 5.5]) artMan(g, W - 0.28, y, 0, 'marine', { gun: 'rifle' });
  s.R(W - 0.07, 3.0, 0.1, 0.26, MIL_ROAD); // 醫院自己的出入口，民眾看診不必經過營門
}
