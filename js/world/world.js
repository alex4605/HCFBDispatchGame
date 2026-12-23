// 全域狀態、地圖生成、路徑搜尋、車輛與開局
'use strict';
const RD = new Uint8Array(N * N),
  TR = new Uint8Array(N * N),
  SH = new Float32Array(N * N),
  RUN = new Uint8Array(N * N);
// 鄉間地貌細節（只影響繪製）：CROP 作物／設施種類、CANAL 灌溉水圳
const CROP = new Uint8Array(N * N),
  CANAL = new Uint8Array(N * N);
// 山坡郊區：市區與東北山區交界的過渡帶（燕坪、澄碧湖、遊樂園、長青一帶），值為離平地的距離（1～7）
const HILL = new Uint8Array(N * N);
// 道路分層與分級
// HWL：此格有「高速公路層」從地面道路／水面上方（高架）或下方（地下道）交錯通過，兩層不互通
// HG：此格高速公路的等級（RGK.HWE 高架國道、RGK.HWG 平面國道、RGK.EXP 快速道路），RG：地面道路等級，RGF：生成時指定的等級
const HWL = new Uint8Array(N * N),
  HG = new Uint8Array(N * N),
  RG = new Uint8Array(N * N),
  RGF = new Uint8Array(N * N);
const RGK = {
  HWE: 1,
  HWG: 2,
  RAMP: 3,
  EXP: 4,
  UND: 5,
  PROV: 6,
  CNTY: 7,
  CITY: 8,
  TWN: 9,
  IND: 10,
  PATH: 11,
  AIRS: 12,
  TWY: 13,
};
const RGN = [
  '',
  '高速公路（高架）',
  '高速公路（平面）',
  '高速公路匝道',
  '快速道路',
  '地下道',
  '省道',
  '縣道',
  '市道',
  '鄉道',
  '產業道路',
  '小徑',
  '機場聯絡道',
  '滑行道',
];
let ROUTES = []; // 有編號的路線：{n:'台3', g, cells}
// 郊區：市區外圍（含機場一帶）與鄉間緊鄰市區的一圈，街廓較大、混有農地與工廠
const SUBX = 74,
  SUBY = 86;
// 北側（岡原、橋尾以北）的郊區帶較寬，約 12 格才過渡到鄉間
const isSub = (x, y) =>
  (x >= 0 && y >= 0 && x < N && y < N && HILL[K(x, y)] > 0) ||
  (inCity(x, y)
    ? x - OX >= SUBX || y - OY >= SUBY
    : Math.max(OX - x, (x - OX - CITY + 1) * 0.8, (OY - y) * 0.75, (y - OY - CITY + 1) * 0.8) <= 9);
const K = (x, y) => x * N + y;
const RC = [],
  RR = [];
/** @type {Station[]} */
let SPOT = [];
let FX = 0,
  FY = 0,
  FYE = 0;
/** @type {any[]} */
let HOSP = [];
/** @type {{ x0: number, y0: number, x1: number, y1: number, [key: string]: any } | null} */
let AP = null; // AP：機場範圍
/** @type {GameState} */
let S;
let cw = 900,
  ch = 700,
  base = 14,
  zoom = 2,
  cam = { x: 0, y: 0 },
  uid = 1;
/** @type {number | null} */
let sel = null;
/** @type {number | null} */
let selU = null;
let paused = false,
  last = 0,
  uiT = 0,
  msg = '',
  mt = 0,
  shopSt = 0,
  rosterOn = false,
  rsh = '',
  dpr = 1;
const cell = () => base * zoom;
const pick = (a) => a[Math.floor(rng() * a.length)];
const wpick = (o) => {
  const r = rng();
  let s = 0;
  for (const k in o) {
    s += o[k];
    if (r < s) return k;
  }
  return Object.keys(o)[0];
};
const cls = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? RD[K(x, y)] : 0);
const ter = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? TR[K(x, y)] : 0);
const linkOK = (a, b) => (!a || !b ? false : (a === 4) !== (b === 4) ? a === 7 || b === 7 : true);
const modeOf = (code) => (BOAT[code] ? 2 : BIG[code] ? 1 : 0);
const kcls = (k, mode) => RD[k] || (mode === 2 && TR[k] === 1 ? 8 : 0);
const canEnter = (c, mode) => (!c ? false : c === 8 ? mode === 2 : !(mode === 1 && (c === 1 || c === 5)));
const isBig = (c) => !!BIG[c];
const isBoat = (c) => !!BOAT[c];
const DIR = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function comps() {
  const lab = new Int32Array(N * N).fill(-1);
  let n = 0,
    sizes = [];
  for (let k = 0; k < N * N; k++) {
    if ((!RD[k] && !HWL[k]) || lab[k] >= 0) continue;
    const q = [k];
    lab[k] = n;
    let sz = 0;
    while (q.length) {
      const c = q.pop();
      sz++;
      const x = (c / N) | 0,
        y = c % N;
      for (let i = 0; i < 4; i++) {
        const nx = x + DIR[i][0],
          ny = y + DIR[i][1];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = K(nx, ny);
        if ((!RD[nk] && !HWL[nk]) || lab[nk] >= 0) continue;
        if (!HWL[c] && !HWL[nk] && !linkOK(RD[c], RD[nk])) continue; // 有分層的格子在連通檢查時視為兩層都可通
        lab[nk] = n;
        q.push(nk);
      }
    }
    sizes.push(sz);
    n++;
  }
  return { lab, sizes };
}
function oneComponent() {
  const c = comps();
  return c.sizes.length <= 1;
}
function pruneIslands() {
  const { lab, sizes } = comps();
  if (!sizes.length) return;
  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
  for (let k = 0; k < N * N; k++)
    if ((RD[k] || HWL[k]) && lab[k] !== best) {
      RD[k] = 0;
      HWL[k] = 0;
      HG[k] = 0;
    }
}
/** 最近的道路格（找不到回傳 null） @returns {[number,number]|null} */
function nbRoad(x, y) {
  for (let i = 0; i < 4; i++) {
    const c = cls(x + DIR[i][0], y + DIR[i][1]);
    if (c && c !== 4) return [x + DIR[i][0], y + DIR[i][1]];
  }
  const d2 = [
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  for (let i = 0; i < 4; i++) {
    const c = cls(x + d2[i][0], y + d2[i][1]);
    if (c && c !== 4) return [x + d2[i][0], y + d2[i][1]];
  }
  return null;
}
function grid() {
  RC.length = 0;
  RR.length = 0;
  const sc = [3, 4, 3, 5, 4, 3, 5, 4],
    sr = [4, 3, 4, 3, 4, 5, 3, 4, 5, 3];
  for (let x = 0, i = 0; x < CITY; x += sc[i++ % sc.length]) RC.push(x);
  if (RC[RC.length - 1] !== CITY - 1) RC.push(CITY - 1);
  for (let y = 0, i = 0; y < CITY; y += sr[i++ % sr.length]) RR.push(y);
  if (RR[RR.length - 1] !== CITY - 1) RR.push(CITY - 1);
}
const inCity = (x, y) => x >= OX && y >= OY && x < OX + CITY && y < OY + CITY;
function inFacility(x, y) {
  for (let i = 0; i < SPOT.length; i++) if (SPOT[i].p && SPOT[i].p[0] === x && SPOT[i].p[1] === y) return true;
  for (const h of HOSP) for (const q of h.cells || [h.p]) if (q[0] === x && q[1] === y) return true;
  if (SCHOOL && SCHOOL.set && SCHOOL.set.has(K(x, y))) return true;
  if (POL_TC && POL_TC.set && POL_TC.set.has(K(x, y))) return true;
  if (MTN_TC && MTN_TC.set && MTN_TC.set.has(K(x, y))) return true;
  if (LMKC.has(K(x, y))) return true;
  return false;
}
// 山坡郊區過渡帶：東北山區靠市區的一側約 7 格改為坡地住宅區（市區棋盤幹道延伸進來、次要道路稀疏）
// HILL 值代表坡度高低：市區側約 6 格為 1～4（山腳的低密度住宅，港都長青、澄碧湖在這一帶），原本山林的一側 5～11（坡地住宅、果園與樹林）
function hillBelt() {
  HILL.fill(0);
  const bfs = (seed, into, D) => {
    const dist = new Int16Array(N * N).fill(-1),
      q = [];
    for (let x = 0; x < CITY; x++)
      for (let y = 0; y < CITY; y++) {
        const k = K(x, y);
        if (seed(k)) {
          dist[k] = 0;
          q.push(k);
        }
      }
    for (let i = 0; i < q.length; i++) {
      const k = q[i],
        x = (k / N) | 0,
        y = k % N;
      if (dist[k] >= D) continue;
      for (const d of DIR) {
        const nx = x + d[0],
          ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= CITY || ny >= CITY) continue;
        const nk = K(nx, ny);
        if (dist[nk] >= 0 || !into(nk)) continue;
        dist[nk] = dist[k] + 1;
        q.push(nk);
      }
    }
    return dist;
  };
  const land = (k) => TR[k] !== 2 && TR[k] !== 1 && TR[k] !== 4;
  const din = bfs(
      (k) => land(k),
      (k) => TR[k] === 2,
      7,
    ),
    dout = bfs(
      (k) => TR[k] === 2,
      (k) => land(k),
      6,
    );
  for (let k = 0; k < N * N; k++) {
    if (din[k] > 0) {
      HILL[k] = 4 + din[k];
      TR[k] = 0;
    } else if (dout[k] > 0) HILL[k] = Math.max(1, 5 - dout[k]);
  }
}
// 鋪完道路後：坡地上沒有道路的地方，越往山上越多樹林與果園（成片），其餘為低密度住宅
function hillCover() {
  for (let x = 0; x < CITY; x++)
    for (let y = 0; y < CITY; y++) {
      const k = K(x, y),
        d = HILL[k];
      if (!d || RD[k]) continue;
      const b = Math.abs((Math.sin(((x / 3) | 0) * 12.9898 + ((y / 3) | 0) * 78.233) * 43758.5453) % 1);
      if (d <= 4) {
        if (b < 0.04 * d) TR[k] = 5;
        continue;
      } // 山腳：偶有菜園果園
      const e = d - 4;
      if (b < 0.12 + 0.07 * e) TR[k] = 2;
      else if (b < 0.3 + 0.05 * e) TR[k] = 5;
    }
}
/** 西南海岸線：這一列從最西邊到第幾格是海（位移前的座標；港區以北沒有） @param {number} y */
function swCoast(y) {
  const y0 = 53 * MF,
    y1 = 70 * MF,
    wob = Math.sin(y / 3.4) + 0.6 * Math.sin(y / 1.9);
  if (y < y0) return 0;
  if (y < y1) return 1.5 * MF + 15.5 * MF * Math.pow((y - y0) / (y1 - y0), 0.85) + wob * Math.min(1, (y - y0) / 4);
  return 17 * MF + (y - y1) * 0.18 + 2 * Math.sin((y - y1) / 7) + wob;
}
function build() {
  OX = 0;
  OY = 0;
  RTOWN.forEach((t, i) => (t.c = RTOWN0[i].slice()));
  // 清掉上一局的設施位置：道路鋪設會避開設施格（inFacility），沿用舊位置會讓同一種子建出不同地圖
  SPOT = [];
  HOSP = [];
  AP = null;
  SCHOOL = null;
  POL_TC = null;
  MTN_TC = null;
  LMK = [];
  LMKC.clear();
  grid();
  RD.fill(0);
  TR.fill(0);
  SH.fill(0);
  RUN.fill(0);
  CROP.fill(0);
  CANAL.fill(0);
  HILL.fill(0);
  HWL.fill(0);
  HG.fill(0);
  RG.fill(0);
  RGF.fill(0);
  ROUTES = [];
  // 水域：蜿蜒河道 + 西南港灣
  for (let y = 0; y < CITY; y++) {
    const c = (9 + 4.5 * Math.sin(y / 7.5 / MF) + 1.5 * Math.sin(y / 3.1 / MF)) * MF;
    for (let x = 0; x < CITY; x++) if (Math.abs(x - c) < 1.8) TR[K(x, y)] = 1;
  }
  // 西南海面：海岸線從港區西緣斜斜往東南收，出了市區再緩緩往南延伸（略有起伏）
  for (let y = 0; y < N; y++) for (let x = 0; x < swCoast(y); x++) TR[K(x, y)] = 1;
  // 市中心運河（戀河型）：由河道向東南蜿蜒
  for (let x = Math.round(14 * MF); x < Math.round(40 * MF); x++) {
    const cy = Math.round(34 * MF + 3 * Math.sin(x / 5));
    for (let d = -1; d <= 0; d++) if (cy + d > 0 && cy + d < N) TR[K(x, cy + d)] = 1;
  }
  // 西側海岸線
  for (let y = 0; y < 53 * MF; y++)
    for (let x = 0; x < 2 + Math.round(1.5 * Math.sin(y / 6) + 1.5); x++) TR[K(x, y)] = 1;
  // 山林：東北大片
  for (let x = Math.round(44 * MF); x < CITY; x++)
    for (let y = 0; y < CITY; y++) if (x - 44 * MF + y < 26 * MF) TR[K(x, y)] = 2;
  for (let x = Math.round(53 * MF); x < CITY; x++) for (let y = 0; y < Math.round(28 * MF); y++) TR[K(x, y)] = 2;
  ruralTerrain();
  hillBelt();
  // 南側丘陵
  for (let x = Math.round(20 * MF); x < Math.round(32 * MF); x++)
    for (let y = Math.round(58 * MF); y < CITY - 1; y++) if (rng() < 0.9) TR[K(x, y)] = 2;
  // 港區：南側舊港與河岸貨櫃場
  for (let x = Math.round(3 * MF); x < Math.round(18 * MF); x++)
    for (let y = Math.round(50 * MF); y < Math.round(55 * MF); y++) if (TR[K(x, y)] !== 1) TR[K(x, y)] = 3;
  // 碼頭順著斜向海岸往東南延伸
  for (let y = Math.round(55 * MF); y < CITY; y++)
    for (let x = Math.ceil(swCoast(y)); x < swCoast(y) + 3; x++) if (TR[K(x, y)] !== 1) TR[K(x, y)] = 3;
  for (let x = Math.round(13 * MF); x < Math.round(19 * MF); x++)
    for (let y = Math.round(28 * MF); y < Math.round(33 * MF); y++) if (TR[K(x, y)] !== 1) TR[K(x, y)] = 3;
  // 機場：東南跑道與停機坪（東西向長方形）
  for (let x = Math.round(45 * MF); x < Math.round(60 * MF); x++)
    for (let y = Math.round(45 * MF); y < Math.round(55 * MF); y++) TR[K(x, y)] = 4;
  // 郊區：市區外圍零星農地（以 4×4 區塊決定，成片）
  for (let x = 0; x < CITY; x++)
    for (let y = 0; y < CITY; y++) {
      const k = K(x, y);
      if (!isSub(x, y) || TR[k]) continue;
      const b = (Math.sin((x >> 2) * 12.9898 + (y >> 2) * 78.233) * 43758.5453) % 1;
      if (Math.abs(b) < 0.3) TR[k] = 5;
    }
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const k = K(x, y);
    if (TR[k] === 1) return; // 水域不鋪路
    RD[k] = TR[k] === 2 ? 5 : c;
  }; // 山林一律降為產業道路
  // 山林裡只保留少數棋盤道路（每 4 條留 1 條），其餘不鋪
  // 郊區街廓較大：次要道路只留每 4 條 1 條；山林裡不鋪棋盤道路（另以幾條蜿蜒道路進山）
  const keep = (i, x, y) => TR[K(x, y)] !== 2 && (!isSub(x, y) || i % 2 === 1 || i % 4 === 0);
  for (let i = 0; i < RC.length; i++)
    for (let y = 0; y < CITY; y++) if (keep(i, RC[i], y)) set(RC[i], y, i % 2 ? 3 : 2);
  for (let i = 0; i < RR.length; i++)
    for (let x = 0; x < CITY; x++) if (keep(i, x, RR[i])) set(x, RR[i], i % 2 ? 3 : 2);
  hillCover();
  // 機場：場內不鋪路，外圍一圈環場道路，西側航廈有連外道路
  {
    const ax0 = Math.round(45 * MF),
      ax1 = Math.round(60 * MF) - 1,
      ay0 = Math.round(45 * MF),
      ay1 = Math.round(55 * MF) - 1;
    AP = { x0: ax0, x1: ax1, y0: ay0, y1: ay1 };
    for (let x = ax0; x <= ax1; x++) for (let y = ay0; y <= ay1; y++) RD[K(x, y)] = 0;
    for (let x = ax0 - 1; x <= ax1 + 1; x++)
      for (const y of [ay0 - 1, ay1 + 1]) if (TR[K(x, y)] !== 1) RD[K(x, y)] = RD[K(x, y)] || 2;
    for (let y = ay0 - 1; y <= ay1 + 1; y++)
      for (const x of [ax0 - 1, ax1 + 1]) if (x < CITY && TR[K(x, y)] !== 1) RD[K(x, y)] = RD[K(x, y)] || 2;
    airportLayout();
  }
  // 橋樑：部分幹道跨河；只跨窄水道（連續水面 5 格以內、兩岸都是陸地），不往海裡鋪
  const bridge = (cells) => {
    let i = 0;
    while (i < cells.length) {
      if (TR[cells[i]] !== 1) {
        i++;
        continue;
      }
      let j = i;
      while (j < cells.length && TR[cells[j]] === 1) j++;
      if (i > 0 && j < cells.length && j - i <= 5) for (let q = i; q < j; q++) RD[cells[q]] = 6;
      i = j;
    }
  };
  for (let i2 = 1; i2 < RR.length; i2 += 2) {
    const y = RR[i2],
      a = [];
    for (let x = 0; x < CITY; x++) a.push(K(x, y));
    bridge(a);
  }
  for (let i2 = 2; i2 < RC.length; i2 += 3) {
    const x = RC[i2],
      a = [];
    for (let y = 0; y < CITY; y++) a.push(K(x, y));
    bridge(a);
  }
  // 國道：南北 + 東西，交會處互通
  FX = Math.round(41 * MF);
  FY = RR[Math.round(9 * MF)] + 2;
  // 國道一號止於市區南緣；國道十號向東延伸到旗峰。市區內高架（地面道路從橋下通過），郊區與鄉間為平面（交叉道路走地下道）
  const c1 = [],
    c10 = [];
  for (let y = 0; y < CITY; y++) {
    layHW(FX, y, RGK.HWE);
    c1.push([FX, y]);
  }
  FYE = RTOWN[0].c[0] - 3;
  for (let x = 0; x <= FYE; x++) {
    if (x === FX) continue;
    layHW(x, FY, inCity(x, FY) && !isSub(x, FY) ? RGK.HWE : RGK.HWG);
    c10.push([x, FY]);
  }
  RD[K(FYE, FY)] = 7;
  HWL[K(FYE, FY)] = 0;
  ROUTES.push({ n: '國1', g: RGK.HWE, cells: c1 }, { n: '國10', g: RGK.HWE, cells: c10 });
  const rampY = [1, 4, 7, 12, 15, 18].map((i) => RR[Math.min(RR.length - 2, Math.round(i * MF))]),
    rampX = [2, 5, 9, 13, 16].map((i) => RC[Math.min(RC.length - 2, Math.round(i * MF))]);
  const ramp = (x, y) => {
    const k = K(x, y);
    RD[k] = 7;
    HWL[k] = 0;
  };
  for (const y of rampY) {
    ramp(FX, y);
    if (!RD[K(FX - 1, y)]) RD[K(FX - 1, y)] = 2;
    if (!RD[K(FX + 1, y)]) RD[K(FX + 1, y)] = 2;
  }
  for (const x of rampX) {
    if (TR[K(x, FY)] === 1) continue;
    ramp(x, FY);
    if (!RD[K(x, FY - 1)]) RD[K(x, FY - 1)] = 2;
    if (!RD[K(x, FY + 1)]) RD[K(x, FY + 1)] = 2;
  }
  ramp(FX, FY); // 國一與國十系統交流道
  // 山區道路改在 ruralRoads() 以成本路徑鋪設（少數幾條，連到聚落或幹道，不留死路）
  // 巷弄
  for (let i = 0; i < 150; i++) {
    const hz = rng() < 0.5,
      a = (hz ? RC : RR)[Math.floor(rng() * (hz ? RC : RR).length)],
      b = 1 + Math.floor(rng() * (CITY - 2)),
      d = rng() < 0.5 ? 1 : -1,
      len = 2 + Math.floor(rng() * 4);
    for (let k = 1; k <= len; k++) {
      const v = a + d * k;
      if (v < 1 || v > CITY - 2) break;
      const x = hz ? v : b,
        y = hz ? b : v,
        kk = K(x, y);
      if (TR[kk] === 1 || RD[kk] === 4 || RD[kk] === 7 || HG[kk] || (isSub(x, y) && rng() < 0.75)) break;
      if (!RD[kk]) RD[kk] = TR[kk] === 2 ? 5 : 1;
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.round((18 + rng() * 16) * MF),
      y = Math.round((34 + rng() * 14) * MF);
    if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
    const hz = rng() < 0.5,
      len = 1 + Math.floor(rng() * 3);
    for (let k2 = 0; k2 < len; k2++) {
      const xx = hz ? x + k2 : x,
        yy = hz ? y : y + k2;
      if (xx > N - 2 || yy > N - 2) break;
      const kk = K(xx, yy);
      if (TR[kk] === 1 || RD[kk] === 4 || RD[kk] === 7 || HG[kk]) break;
      if (!RD[kk]) RD[kk] = 1;
    }
  }
  // 工業區：拆掉部分巷道形成大街廓
  for (let x = Math.round(30 * MF); x < Math.round(42 * MF); x++)
    for (let y = Math.round(50 * MF); y < Math.round(58 * MF); y++) {
      const kk = K(x, y);
      if (RD[kk] === 1 || (RD[kk] === 2 && rng() < 0.35)) RD[kk] = 0;
    }
  ruralRoads();
  pruneIslands();
  // 分隊與醫院
  SPOT = SNAME.map((n, i) => ({
    n,
    kind: ST_KIND[n] || '',
    tp: STP[i],
    p: SABSN[n]
      ? null
      : n === '機場' && AP
        ? [AP.x0 + AL.arff[0], AP.y0 + AL.arff[1]]
        : PORT_ABS[n]
          ? PORT_ABS[n].slice()
          : SABS[n]
            ? SABS[n].slice()
            : [RC[SIDX[i][0]] + 1, RR[SIDX[i][1]] + 1],
  }));
  HOSP = HNAME.map((n, i) => {
    // 醫院量體夾在兩條棋盤道路之間，不壓到下一條路
    const ci = Math.min(RC.length - 2, HIDX[i][0]),
      ri = Math.min(RR.length - 2, HIDX[i][1]),
      px = RC[ci] + 1,
      py = RR[ri] + 1,
      w = Math.max(1, Math.min(HSIZE[i][0], RC[ci + 1] - px)),
      h2 = Math.max(1, Math.min(HSIZE[i][1], RR[ri + 1] - py)),
      cells = [];
    for (let a = 0; a < w; a++)
      for (let b = 0; b < h2; b++) if (px + a < N - 1 && py + b < N - 1) cells.push([px + a, py + b]);
    return { n, p: [px, py], w, h: h2, cells };
  });
  spreadStations();
  // 成德分隊（局本部）：廳舍較大，佔 2 格（分隊車庫＋局本部辦公大樓），第二格取相鄰、非道路的陸地
  {
    const hq = SPOT.find((s) => s.kind === 'hq');
    if (hq && hq.p)
      for (const d of DIR) {
        const x = hq.p[0] + d[0],
          y = hq.p[1] + d[1];
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const k = K(x, y);
        if (
          RD[k] ||
          HG[k] ||
          TR[k] === 1 ||
          SPOT.some((s) => s !== hq && s.p && s.p[0] === x && s.p[1] === y) ||
          HOSP.some((H) => H.cells.some((q) => q[0] === x && q[1] === y))
        )
          continue;
        hq.cells = [hq.p.slice(), [x, y]];
        break;
      }
  }
  const places = SPOT.filter((s) => s.p).concat(HOSP);
  const prot = new Uint8Array(N * N);
  for (const s of places) {
    if (!s.cells && TR[K(s.p[0], s.p[1])] === 1) s.p[0] += 2;
    const list = s.cells || [s.p];
    for (const q of list) {
      const k = K(q[0], q[1]);
      TR[k] = 0;
      RD[k] = 0;
    }
    for (const q of list)
      for (let i = 0; i < 4; i++) {
        const x = q[0] + DIR[i][0],
          y = q[1] + DIR[i][1];
        if (list.some((z) => z[0] === x && z[1] === y)) continue;
        if (cls(x, y)) prot[K(x, y)] = 1;
      }
  }
  // 隨機拆除路段製造繞路，保持全網連通
  for (let i = 0; i < Math.round(260 * MF * MF); i++) {
    const x = 1 + Math.floor(rng() * (CITY - 2)),
      y = 1 + Math.floor(rng() * (CITY - 2)),
      k = K(x, y),
      c = RD[k];
    if (!c || c >= 3 || prot[k] || HG[k] || TR[k] === 4) continue; // 只拆巷弄與一般道路：幹道（3）不拆，大條馬路不會被截斷；機場內的滑行道與聯絡道不拆
    RD[k] = 0;
    if (!oneComponent()) RD[k] = c;
  }
  for (let k = 0; k < N * N; k++) SH[k] = rng();
  for (const s of places) {
    let e = null;
    for (const q of s.cells || [s.p]) {
      e = nbRoad(q[0], q[1]);
      if (e) break;
    }
    if (!e) {
      // 保底：往東開一條連絡道
      for (let d = 1; d < 6 && !e; d++) {
        const x = s.p[0] + d,
          y = s.p[1];
        if (x >= N) break;
        if (TR[K(x, y)] !== 1 && !RD[K(x, y)]) RD[K(x, y)] = 2;
        e = nbRoad(s.p[0], s.p[1]);
      }
    }
    s.x = e || s.p;
  }
  pruneIslands();
  // 整體位移，補上北側郊區鄉間與西側海面，再設置北側分隊
  shiftWorld(SHX, SHY);
  extendNorth();
  pruneIslands();
  for (const s of SPOT)
    if (!s.x || !RD[K(s.x[0], s.x[1])]) {
      const e = nbRoad(s.p[0], s.p[1]);
      s.x = e || s.p;
    } // 接線點被清掉時重找
  for (const h of HOSP)
    if (!h.x || !RD[K(h.x[0], h.x[1])]) {
      let e = null;
      for (const q of h.cells) {
        e = nbRoad(q[0], q[1]);
        if (e) break;
      }
      h.x = e || h.p;
    }
  roadGrades();
  indexLayers();
  ruralDetail();
  placeSchool();
  placeLandmarks();
  spawnCands();
  buildMedians();
}
