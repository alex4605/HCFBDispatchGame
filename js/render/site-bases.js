// 軍事基地俯視圖：左屯海軍基地、岡原空軍基地、陸軍官校、兵工廠（佔地由 world/bases.js 決定，尺寸會隨地形變動）
// 悍馬車與官兵沿用戰術畫面的素材，軍卡、裝甲車、飛機、軍艦在 mil-veh.js、mil-craft.js
'use strict';

const milV = (g, x, y, a, len, ratio, fn) => artAt(g, x, y, a, len, (q, L) => fn(q, L, L * ratio));
/** 軍卡 @param {'canvas'|'bench'|'fuel'|'box'} kind */
const artTruck = (g, x, y, a, kind, id) => milV(g, x, y, a, 0.36, 0.36, (q, L, w) => milTruck(q, L, w, kind, id));
const artApc = (g, x, y, a, id, turn) => milV(g, x, y, a, 0.37, 0.4, (q, L, w) => milApc(q, L, w, id, turn));
const artTank = (g, x, y, a, id, turn) => milV(g, x, y, a, 0.4, 0.45, (q, L, w) => milTank(q, L, w, id, turn));
const artAmph = (g, x, y, a, id) => milV(g, x, y, a, 0.4, 0.42, (q, L, w) => milAmph(q, L, w, id));
/** 排好的方隊：rows 列、cols 行，帶隊官站在前面 */
function artSquad(g, x, y, rows, cols, tier, a) {
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) artMan(g, x + q * 0.085, y + r * 0.085, a, tier, { gun: 'rifle' });
  const cx = x + ((cols - 1) * 0.085) / 2,
    cy = y + ((rows - 1) * 0.085) / 2,
    d = (Math.abs(Math.cos(a)) * (cols - 1) + Math.abs(Math.sin(a)) * (rows - 1)) * 0.0425 + 0.13;
  artMan(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, a + Math.PI, tier, {});
}
const MIL_ROAD = '#45463f';
/** 營區道路 */
const milRoad = (s, x, y, w, h) => {
  s.R(x, y, w, h, MIL_ROAD);
  if (w > h)
    for (let q = x + 0.08; q < x + w - 0.1; q += 0.26) s.R(q, y + h / 2 - 0.004, 0.12, 0.008, 'rgba(235,225,170,.5)');
  else
    for (let q = y + 0.08; q < y + h - 0.1; q += 0.26) s.R(x + w / 2 - 0.004, q, 0.008, 0.12, 'rgba(235,225,170,.5)');
};
/** 國旗與旗桿 */
const milFlag = (s, x, y) => {
  s.O(x, y, 0.04, 0.04, '#b7b3a6');
  s.R(x - 0.006, y - 0.006, 0.14, 0.012, '#eceae0');
  s.R(x + 0.02, y - 0.05, 0.11, 0.07, '#c8332c');
  s.R(x + 0.02, y - 0.05, 0.05, 0.035, '#1d3f9a');
};

// ===== 海軍基地 =====
/** 海在哪一邊：轉到讓臨海那一側成為圖的左邊 */
function navyTurn(m) {
  const n = [0, 0, 0, 0]; // 左、上、右、下各有幾格水
  if (m.wet)
    for (const [x, y] of m.cells) {
      if (!m.wet.has(K(x, y))) continue;
      if (x === m.x0) n[0]++;
      if (y === m.y0) n[1]++;
      if (x === m.x0 + m.w - 1) n[2]++;
      if (y === m.y0 + m.h - 1) n[3]++;
    }
  const len = [m.h, m.w, m.h, m.w];
  let b = 0;
  for (let i = 1; i < 4; i++) if (n[i] / len[i] > n[b] / len[b]) b = i;
  return b;
}
/** 這個園區座標點是不是港池 */
function navyWet(m, turn, x, y) {
  const p = sitePt(m, 1, turn, x, y);
  return !!m.wet && m.wet.has(K(Math.floor(p[0]), Math.floor(p[1])));
}
function navyArt(s, W, H, m, g) {
  const t = navyTurn(m),
    wet = (x, y) => navyWet(m, t, x, y);
  // 港池不塗色（沿用地圖的海面），陸地鋪底，水陸交界是直立碼頭
  let e = 0;
  while (e < W && wet(e + 0.5, H / 2)) e++;
  for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) if (!wet(a + 0.5, b + 0.5)) s.R(a, b, 1.01, 1.01, '#363f36');
  for (let a = 0; a < W; a++)
    for (let b = 0; b < H; b++) {
      if (!wet(a + 0.5, b + 0.5)) continue;
      if (a + 1 < W && !wet(a + 1.5, b + 0.5)) {
        s.R(a + 1, b, 0.3, 1.01, '#77756c');
        s.R(a + 0.96, b, 0.06, 1.01, '#a09d91');
        s.R(a + 1.05, b, 0.012, 1.01, '#d6b23a');
        for (let q = 0; q < 4; q++) s.O(a + 0.99, b + 0.12 + q * 0.25, 0.018, 0.018, '#23262a');
      }
      if (b + 1 < H && !wet(a + 0.5, b + 1.5)) s.R(a, b + 0.96, 1.01, 0.06, '#a09d91');
      if (b > 0 && !wet(a + 0.5, b - 0.5)) s.R(a, b - 0.02, 1.01, 0.06, '#a09d91');
    }
  if (e) {
    // 碼頭：上下各靠一艘大船，中間突堤兩側是飛彈快艇
    const L = Math.min(1.72, H * 0.44);
    s.R(e - 0.86, H / 2 - 0.05, 0.9, 0.1, '#8d8a80');
    s.R(e - 0.86, H / 2 - 0.05, 0.9, 0.014, '#b5b1a4');
    milV(g, e - 0.19, H * 0.225, -Math.PI / 2, L, 0, (q, P) => milShip(q, P, 'frigate'));
    milV(g, e - 0.23, H * 0.775, Math.PI / 2, L, 0, (q, P) => milShip(q, P, 'land'));
    milV(g, e - 0.48, H / 2 - 0.14, Math.PI, 0.62, 0, (q, P) => milShip(q, P, 'missile'));
    milV(g, e - 0.48, H / 2 + 0.14, Math.PI, 0.62, 0, (q, P) => milShip(q, P, 'missile'));
    for (const y of [H * 0.2, H * 0.74]) {
      // 碼頭吊車
      s.R(e + 0.06, y - 0.1, 0.2, 0.2, '#c98a2b');
      s.R(e - 0.2, y - 0.02, 0.4, 0.04, '#e0a23a');
      s.O(e + 0.16, y, 0.05, 0.05, '#6d4a14');
    }
  }
  const x0 = e + 0.52,
    kx = (W - x0 - 0.16) / 3.3,
    ky = (H / 2 - 0.22) / 1.78,
    X = (v) => x0 + v * kx,
    U = (v) => 0.12 + v * ky,
    D = (v) => H / 2 + 0.12 + v * ky;
  milRoad(s, e + 0.32, 0.1, 0.16, H - 0.2);
  milRoad(s, e + 0.32, H / 2 - 0.09, W - e - 0.32, 0.18);
  // 上半：修船廠房、直升機坪、指揮部
  siteHall(s, X(0), U(0.04), 1.02 * kx, 0.62 * ky, '#66727d');
  siteHall(s, X(0), U(0.8), 1.02 * kx, 0.5 * ky, '#5d6b63');
  s.R(X(0), U(1.38), 1.02 * kx, 0.3 * ky, '#54534b'); // 物料場
  for (let i = 0; i < 6; i++)
    s.B(X(0.05 + i * 0.16), U(1.44), 0.12 * kx, 0.17 * ky, ['#8a4a3a', '#3f6b7a', '#a08a4a', '#59653a'][i % 4]);
  s.R(X(1.16), U(0.04), 0.96 * kx, 0.96 * ky, '#454a4c');
  siteHelipad(s, X(1.64), U(0.52), 0.42 * Math.min(kx, ky));
  milV(g, X(1.64), U(0.52), -0.7, 0.72, 0, (q, P) => milHeli(q, P, 0.4, '#8b98a3'));
  siteLot(s, X(1.16), U(1.14), 0.96 * kx, 0.5 * ky, 5, '#4a4a44', (x, y, i) =>
    artHmv(g, x, y, -Math.PI / 2, 11 + i, i % 2 ? 'hardtop' : 'turret'),
  );
  siteBlock(s, X(2.3), U(0.06), 0.96 * kx, 0.44 * ky, '#8d97a0', 71);
  siteBlock(s, X(2.3), U(0.06), 0.3 * kx, 1.0 * ky, '#808b95', 72);
  s.O(X(3.02), U(0.94), 0.17, 0.17, '#d7dce0'); // 雷達罩
  s.O(X(3.0), U(0.91), 0.09, 0.09, '#f4f6f7');
  milFlag(s, X(2.74), U(0.78));
  for (let i = 0; i < 3; i++) siteHut(s, X(2.3), U(1.18 + i * 0.2), 0.94 * kx, 0.14 * ky, '#6e7a63');
  // 下半：陸戰隊操場、兩棲突擊車場、營舍
  s.R(X(0), D(0.02), 1.46 * kx, 0.86 * ky, '#5b5a50');
  s.L(
    [
      [X(0.04), D(0.06)],
      [X(1.42), D(0.06)],
      [X(1.42), D(0.84)],
      [X(0.04), D(0.84)],
      [X(0.04), D(0.06)],
    ],
    'rgba(235,232,215,.35)',
    0.01,
  );
  for (let i = 0; i < 2; i++) artSquad(g, X(0.2 + i * 0.66), D(0.26), 4, 5, 'marine', -Math.PI / 2);
  siteLot(s, X(0), D(1.0), 1.46 * kx, 0.62 * ky, 6, '#4a4a44', (x, y, i) => artAmph(g, x, y, -Math.PI / 2, 31 + i));
  siteLot(s, X(1.62), D(0.02), 1.02 * kx, 0.5 * ky, 5, '#4a4a44', (x, y, i) =>
    artTruck(g, x, y, -Math.PI / 2, i === 4 ? 'fuel' : i % 2 ? 'bench' : 'canvas', 51 + i),
  );
  for (let i = 0; i < 4; i++) siteHut(s, X(1.62), D(0.66 + i * 0.25), 1.02 * kx, 0.17 * ky, '#6e7a63');
  siteHall(s, X(2.78), D(0.04), 0.46 * kx, 0.9 * ky, '#5d6b63');
  s.trees(W, H, 0.3, 0.07, (x, y) => x < X(2.8) || y < D(1.02) || y > H - 0.14 || x > W - 0.12);
  siteFence(s, W, H, 'l', e + 0.3);
  s.R(W - 0.06, H / 2 - 0.1, 0.07, 0.2, MIL_ROAD);
  siteGate(s, g, W - 0.14, H / 2 + 0.02, 0);
  artMan(g, W - 0.26, H / 2 - 0.14, 0, 'marine', { gun: 'rifle' });
  artMan(g, W - 0.26, H / 2 + 0.14, 0, 'marine', { gun: 'rifle' });
}

// ===== 空軍基地 =====
/** 跑道的標線與磨痕（空軍基地、國際機場共用） */
function runwayArt(s, x, y, w, h, bars) {
  s.R(x - 0.06, y - h * 0.12, w + 0.12, h * 1.24, '#33363a');
  s.R(x, y, w, h, '#45494e');
  s.R(x + 0.1, y + h * 0.06, w - 0.2, h * 0.88, 'rgba(0,0,0,.08)');
  for (const q of [0.05, 0.94]) s.R(x, y + h * q, w, h * 0.014, 'rgba(242,240,230,.7)');
  for (let q = x + 1.7; q < x + w - 2; q += 0.62) s.R(q, y + h * 0.488, 0.36, h * 0.03, 'rgba(242,240,230,.8)');
  for (const f of [0, 1]) {
    const at = (d, l) => (f ? x + w - d - l : x + d);
    for (let i = 0; i < bars; i++)
      if (i !== bars / 2 - 0.5)
        s.R(at(0.1, 0.42), y + h * (0.1 + (0.8 * (i + 0.18)) / bars), 0.42, (h * 0.5) / bars, 'rgba(242,240,230,.85)');
    for (const q of [0.24, 0.68]) s.R(at(1.95, 0.34), y + h * q, 0.34, h * 0.08, 'rgba(242,240,230,.8)'); // 瞄準點
    for (const [d, n] of [
      [1.45, 3],
      [2.55, 2],
      [3.1, 1],
    ])
      for (let i = 0; i < n; i++) {
        s.R(at(d, 0.2), y + h * (0.18 + i * 0.05), 0.2, h * 0.025, 'rgba(242,240,230,.7)');
        s.R(at(d, 0.2), y + h * (0.79 - i * 0.05), 0.2, h * 0.025, 'rgba(242,240,230,.7)');
      }
    // 輪胎磨痕
    for (let i = 0; i < 7; i++)
      s.R(at(1.5 + hsh(i, 71) * 0.7, 1.1), y + h * (0.36 + 0.045 * i), 1.1, h * 0.012, 'rgba(18,18,18,.3)');
  }
}
function airbaseArt(s, W, H, m, g) {
  s.R(0, 0, W + 0.1, H + 0.1, '#35432f');
  for (let i = 0; i < 9; i++) s.R(0, 0.06 + i * 0.12, W, 0.05, 'rgba(255,255,255,.012)');
  runwayArt(s, 0.12, 0.16, W - 0.24, 0.6, 7);
  siteText(g, 0.94, 0.46, Math.PI / 2, '09', 0.24);
  siteText(g, W - 0.94, 0.46, -Math.PI / 2, '27', 0.24);
  // 平行滑行道與聯絡道
  s.R(0.16, 1.0, W - 0.32, 0.2, '#404448');
  for (const x of [0.2, W * 0.36, W * 0.66, W - 0.42]) s.R(x, 0.74, 0.22, 0.3, '#404448');
  s.R(0.2, 1.095, W - 0.4, 0.012, '#d8b84a');
  for (const x of [0.2, W * 0.36, W * 0.66, W - 0.42]) s.R(x + 0.104, 0.74, 0.012, 0.36, '#d8b84a');
  // 停機線：戰機一字排開，末端一架運輸機；掛彈車、加油車
  const aw = W - 2.1;
  s.R(0.2, 1.24, aw + 0.1, 0.76, '#4f5356');
  for (let x = 0.7; x < aw; x += 0.5) s.R(x, 1.24, 0.006, 0.76, 'rgba(0,0,0,.2)');
  const nJet = Math.floor((aw - 1.2) / 0.52);
  for (let i = 0; i < nJet; i++) {
    const x = 0.5 + i * 0.52;
    s.R(x - 0.004, 1.24, 0.008, 0.6, 'rgba(216,184,74,.7)');
    milV(g, x, 1.6, -Math.PI / 2, 0.58, 0, (q, P) => milJet(q, P));
    if (i % 3 === 1) s.B(x + 0.2, 1.82, 0.1, 0.06, '#c9a23a');
  }
  milV(g, 0.42 + nJet * 0.52 + 0.36, 1.6, -Math.PI / 2, 0.78, 0, (q, P) => milCargo(q, P));
  artTruck(g, 0.76, 1.93, 0, 'fuel', 5);
  // 機堡：拱頂掩體，正面敞開處露出機頭
  const nb = Math.floor((aw + 0.1) / 0.72);
  for (let i = 0; i < nb; i++) {
    const x = 0.24 + i * 0.72;
    s.R(x + 0.05, 2.22, 0.58, 0.56, 'rgba(0,0,0,.32)');
    s.R(x, 2.16, 0.58, 0.56, '#5f6b52');
    for (let q = 0; q < 6; q++)
      s.R(x + q * 0.097, 2.16, 0.048, 0.56, 'rgba(255,255,255,' + (0.05 + 0.035 * Math.min(q, 5 - q)) + ')');
    s.R(x + 0.06, 2.12, 0.46, 0.07, '#1b1f1d');
    if (i % 3 !== 2)
      s.P(
        [
          [x + 0.25, 2.17],
          [x + 0.29, 2.02],
          [x + 0.33, 2.17],
        ],
        '#98a2ab',
      );
  }
  // 右側：塔台、基地消防班、油庫、警衛排
  const rx = W - 1.8;
  siteBlock(s, rx, 1.28, 0.62, 0.42, '#808b95', 81);
  s.O(rx + 0.84 + 0.03, 1.46 + 0.04, 0.16, 0.16, 'rgba(0,0,0,.35)');
  s.O(rx + 0.84, 1.46, 0.16, 0.16, '#cbd5dc');
  s.O(rx + 0.84, 1.46, 0.115, 0.115, '#2f5063');
  s.O(rx + 0.84, 1.46, 0.045, 0.045, '#e8ecef');
  for (let i = 0; i < 3; i++) {
    s.O(W - 0.33 + 0.02, 1.36 + i * 0.2 + 0.03, 0.085, 0.085, 'rgba(0,0,0,.35)');
    s.O(W - 0.33, 1.36 + i * 0.2, 0.085, 0.085, '#d6d3c7');
    s.O(W - 0.33, 1.36 + i * 0.2, 0.05, 0.05, '#ebe9df');
  }
  milRoad(s, rx - 0.06, 1.8, 1.32, 0.13);
  siteHall(s, rx, 2.02, 0.72, 0.3, '#7c4a42');
  for (let i = 0; i < 3; i++) s.B(rx + 0.06 + i * 0.22, 2.36, 0.12, 0.2, '#d0402f'); // 基地消防車
  siteLot(s, rx + 0.86, 2.02, 0.84, 0.36, 4, '#4a4a44', (x, y, i) =>
    i < 3 ? artHmv(g, x, y, -Math.PI / 2, 21 + i, i ? 'turret' : 'open') : artApc(g, x, y, -Math.PI / 2, 24, 0.2),
  );
  artSquad(g, rx + 0.95, 2.6, 2, 6, 'infantry', Math.PI / 2);
  siteFence(s, W, H, '');
  s.R(rx + 0.52, H - 0.07, 0.22, 0.08, MIL_ROAD);
  siteGate(s, g, rx + 0.62, H - 0.14, Math.PI / 2);
  artMan(g, rx + 0.46, H - 0.2, Math.PI / 2, 'infantry', { gun: 'rifle' });
}

// ===== 陸軍官校 =====
function armyArt(s, W, H, m, g) {
  s.R(0, 0, W + 0.1, H + 0.1, '#35452f');
  milRoad(s, 0.1, 1.46, W - 0.1, 0.17);
  milRoad(s, 2.2, 0.1, 0.17, H - 0.2);
  // 田徑場與閱兵方隊、司令臺
  siteTrack(s, 1.13, 0.74, 0.98, 0.6);
  for (let i = 0; i < 3; i++) artSquad(g, 0.62 + i * 0.37, 0.62, 4, 4, i === 1 ? 'reserve' : 'infantry', -Math.PI / 2);
  s.B(0.86, 0.08, 0.54, 0.12, '#b5b0a2');
  s.R(0.86, 0.08, 0.54, 0.05, '#8a2f2a');
  // 正門大樓（紅磚白飾）與教學樓
  siteBlock(s, 2.52, 0.12, 1.34, 0.32, '#9a5b49', 91);
  siteBlock(s, 3.02, 0.08, 0.34, 0.44, '#b0705b', 92);
  milFlag(s, 3.18, 0.68);
  s.R(2.52, 0.56, 1.34, 0.05, '#7c7768');
  for (let i = 0; i < 3; i++) siteHut(s, 2.52, 0.84 + i * 0.2, 1.34, 0.14, '#6e7a63');
  // 車場：戰車、裝甲車、軍卡、悍馬車
  siteLot(s, 0.14, 1.72, 1.96, 0.5, 8, '#4a4a42', (x, y, i) =>
    i < 4 ? artTank(g, x, y + 0.02, -Math.PI / 2, 61 + i, 0) : artApc(g, x, y, -Math.PI / 2, 61 + i, 0),
  );
  siteLot(s, 0.14, 2.38, 1.96, 0.46, 9, '#4a4a42', (x, y, i) =>
    i < 5
      ? artTruck(g, x, y, Math.PI / 2, i === 4 ? 'box' : i % 2 ? 'bench' : 'canvas', 71 + i)
      : artHmv(g, x, y, Math.PI / 2, 71 + i, i % 3 === 0 ? 'open' : i % 3 === 1 ? 'hardtop' : 'turret'),
  );
  // 五百公尺障礙場：壕溝、矮牆、獨木橋、鐵絲網
  s.R(2.5, 1.74, 1.36, 0.52, '#6b5a3f');
  for (let i = 0; i < 4; i++) {
    const y = 1.79 + i * 0.115;
    s.R(2.56, y, 0.05, 0.08, '#c9b98f');
    s.R(2.78, y, 0.11, 0.08, '#2c2417');
    s.R(3.04, y + 0.03, 0.22, 0.02, '#a88b58');
    for (let q = 0; q < 5; q++) s.R(3.38 + q * 0.045, y, 0.008, 0.08, '#d8d6cc');
    s.R(3.72, y, 0.03, 0.08, '#8a4a3a');
  }
  siteHall(s, 2.52, 2.42, 0.7, 0.42, '#6b7568');
  siteBlock(s, 3.36, 2.42, 0.44, 0.42, '#8f8a7c', 95);
  siteFence(s, W, H, '');
  s.R(W - 0.07, 1.45, 0.1, 0.19, MIL_ROAD);
  siteGate(s, g, W - 0.13, 1.56, 0);
  artMan(g, W - 0.24, 1.4, 0, 'infantry', { gun: 'rifle' });
  artMan(g, W - 0.24, 1.7, 0, 'infantry', { gun: 'rifle' });
}

// ===== 兵工廠 =====
function arsenalArt(s, W, H, m, g) {
  s.R(0, 0, W + 0.1, H + 0.1, '#453e30');
  milRoad(s, 0.1, 1.68, W - 0.1, 0.17);
  milRoad(s, 2.3, 0.12, 0.15, 1.6);
  // 覆土彈藥庫：三面土堤，庫門朝向道路，庫與庫之間留安全距離
  for (let r = 0; r < 2; r++)
    for (let q = 0; q < 3; q++) {
      const x = 0.42 + q * 0.7,
        y = 0.42 + r * 0.74;
      s.O(x + 0.04, y + 0.05, 0.31, 0.28, 'rgba(0,0,0,.3)');
      s.O(x, y, 0.31, 0.28, '#6a5c42');
      s.O(x, y - 0.02, 0.24, 0.2, '#54653c');
      s.O(x - 0.05, y - 0.07, 0.11, 0.08, '#657848');
      s.R(x - 0.1, y + 0.12, 0.2, 0.14, '#a19d90');
      s.R(x - 0.05, y + 0.15, 0.1, 0.11, '#3f4a50');
      s.R(x - 0.05, y + 0.24, 0.1, 0.02, '#e0a23a');
      s.O(x + 0.27, y - 0.24, 0.018, 0.018, '#f1efe6'); // 避雷針
    }
  // 裝配廠房與防爆牆
  siteHall(s, 0.16, 2.0, 0.9, 0.42, '#75695a');
  siteHall(s, 0.16, 2.5, 0.9, 0.34, '#6b6256');
  s.R(1.14, 2.0, 0.05, 0.84, '#a29e92');
  siteHall(s, 1.27, 2.0, 0.62, 0.84, '#6d7466');
  s.O(1.98, 2.1, 0.06, 0.06, '#8d8a80');
  s.O(1.98, 2.1, 0.03, 0.03, '#2b2723');
  // 裝載區：軍卡倒車靠庫、警衛裝甲車
  siteLot(s, 2.14, 2.0, 0.72, 0.46, 4, '#4a4a44', (x, y, i) =>
    artTruck(g, x, y, Math.PI / 2, i % 2 ? 'box' : 'canvas', 81 + i),
  );
  siteBlock(s, 2.54, 0.14, 0.34, 0.6, '#8a8577', 97);
  artApc(g, 2.7, 1.02, -Math.PI / 2, 86, 0.3);
  artHmv(g, 2.7, 1.4, -Math.PI / 2, 87, 'turret');
  s.O(2.7, 2.68, 0.13, 0.13, '#3d4a50'); // 消防水池
  s.O(2.7, 2.68, 0.1, 0.1, '#2f6f8c');
  siteFence(s, W, H, '');
  s.R(W - 0.07, 1.67, 0.1, 0.19, MIL_ROAD);
  siteGate(s, g, W - 0.13, 1.78, 0);
  artMan(g, W - 0.24, 1.62, 0, 'infantry', { gun: 'rifle' });
  artMan(g, W - 0.24, 1.92, 0, 'infantry', { gun: 'rifle' });
  // 四角哨塔
  for (const [x, y] of [
    [0.12, 0.12],
    [0.12, H - 0.12],
    [W - 0.12, H - 0.12],
  ]) {
    s.R(x - 0.05, y - 0.05, 0.1, 0.1, '#8d8a80');
    s.R(x - 0.03, y - 0.03, 0.06, 0.06, '#2f3b3f');
  }
}
const SITE_BASE = { navy: navyArt, afb: airbaseArt, army: armyArt, arms: arsenalArt };
