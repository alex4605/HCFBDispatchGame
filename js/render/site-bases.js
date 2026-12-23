// 軍事基地俯視圖共用畫法（軍車擺放、方隊、營區道路、跑道、障礙場），以及陸軍官校、兵工廠；海軍、空軍基地在 site-navy.js、site-airbase.js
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
/** 五百公尺障礙場：起跑牌、壕溝、獨木橋、鐵絲網、矮牆；n 道，每道間隔 d */
function milObstacles(s, x, y0, n, d) {
  for (let i = 0; i < n; i++) {
    const y = y0 + i * d;
    s.R(x, y, 0.05, 0.08, '#c9b98f');
    s.R(x + 0.22, y, 0.11, 0.08, '#2c2417');
    s.R(x + 0.48, y + 0.03, 0.22, 0.02, '#a88b58');
    for (let q = 0; q < 5; q++) s.R(x + 0.82 + q * 0.045, y, 0.008, 0.08, '#d8d6cc');
    s.R(x + 1.16, y, 0.03, 0.08, '#8a4a3a');
  }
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
  s.R(2.5, 1.74, 1.36, 0.52, '#6b5a3f');
  milObstacles(s, 2.56, 1.79, 4, 0.115);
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
/** 各基地的整張畫法 @type {Record<string, (s: any, W: number, H: number, m: any, g: any) => void>} */
const SITE_BASE = { navy: navyArt, afb: airbaseArt, army: armyArt, arms: arsenalArt };
