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
const SUBX = 100,
  SUBY = 108;
// 北側（岡原、橋尾以北）的郊區帶較寬，約 12 格才過渡到鄉間
const isSub = (x, y) =>
  (x >= 0 && y >= 0 && x < N && y < N && HILL[K(x, y)] > 0) ||
  (inCity(x, y)
    ? x - OX + 5 * Math.sin((y - OY) / 8) >= SUBX || y - OY + 4 * Math.sin((x - OX) / 9) >= SUBY
    : Math.max(OX - x, (x - OX - CITY + 1) * 0.8, (OY - y) * 0.75, (y - OY - CITY + 1) * 0.8) <= 9);
const K = (x, y) => x * N + y;
const RC = [],
  RR = [];
/** @type {Station[]} */
let SPOT = [];
/** 分隊門口接的那格路；還沒找到路時用廳舍本身那一格 @param {number} si @returns {[number, number]} */
const stnGate = (si) => SPOT[si].x || SPOT[si].p;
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

/** 相鄰兩格路是否相通；有分層的格子在連通檢查時視為兩層都可通 @param {number} a @param {number} b */
const cellsLinked = (a, b) => (HWL[a] || HWL[b] ? !!((RD[a] || HWL[a]) && (RD[b] || HWL[b])) : linkOK(RD[a], RD[b]));
function comps() {
  const lab = new Int32Array(N * N).fill(-1),
    stack = new Int32Array(N * N);
  let n = 0,
    sizes = [];
  for (let k = 0; k < N * N; k++) {
    if ((!RD[k] && !HWL[k]) || lab[k] >= 0) continue;
    let sz = 0,
      top = 1;
    stack[0] = k;
    lab[k] = n;
    while (top) {
      const c = stack[--top];
      sz++;
      const x = (c / N) | 0,
        y = c % N;
      for (let i = 0; i < 4; i++) {
        const nx = x + DIR[i][0],
          ny = y + DIR[i][1];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = K(nx, ny);
        if (lab[nk] >= 0 || !cellsLinked(c, nk)) continue;
        lab[nk] = n;
        stack[top++] = nk;
      }
    }
    sizes.push(sz);
    n++;
  }
  return { lab, sizes };
}
/**
 * 全網原本相通時，拆掉第 k 格的路後是否仍然相通：只要它的鄰居彼此還走得到就是。
 * 由近往遠找，通常繞一個街廓就有答案，不必重掃全圖
 * @param {number} k @param {number} was 拆除前的道路等級
 */
function linkedWithout(k, was) {
  const x = (k / N) | 0,
    y = k % N,
    ends = [];
  for (const [dx, dy] of DIR) {
    const nx = x + dx,
      ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
    const nk = K(nx, ny);
    if (HWL[nk] || linkOK(was, RD[nk])) ends.push(nk);
  }
  if (ends.length < 2) return true;
  const seen = new Set([ends[0]]),
    q = [ends[0]];
  let left = ends.length - 1;
  for (let i = 0; i < q.length; i++) {
    const c = q[i],
      cx = (c / N) | 0,
      cy = c % N;
    for (const [dx, dy] of DIR) {
      const nx = cx + dx,
        ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = K(nx, ny);
      if (seen.has(nk) || !cellsLinked(c, nk)) continue;
      if (ends.includes(nk) && !--left) return true;
      seen.add(nk);
      q.push(nk);
    }
  }
  return false;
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
/** 最近的道路格，山裡的隧道不算（找不到回傳 null） @returns {[number,number]|null} */
function nbRoad(x, y) {
  for (let i = 0; i < 4; i++) {
    const c = cls(x + DIR[i][0], y + DIR[i][1]);
    if (c && c !== 4 && !MTNS.has(K(x + DIR[i][0], y + DIR[i][1]))) return [x + DIR[i][0], y + DIR[i][1]];
  }
  const d2 = [
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  for (let i = 0; i < 4; i++) {
    const c = cls(x + d2[i][0], y + d2[i][1]);
    if (c && c !== 4 && !MTNS.has(K(x + d2[i][0], y + d2[i][1]))) return [x + d2[i][0], y + d2[i][1]];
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
/** 此刻所有設施佔用的格子；要連續查很多格時用這個，與 inFacility 同一套規則 @returns {Set<number>} */
function facilityCells() {
  /** @type {Set<number>} */
  const set = new Set(LMKC.keys());
  for (const s of SPOT) if (s.p) set.add(K(s.p[0], s.p[1]));
  for (const h of HOSP) for (const q of h.cells || [h.p]) set.add(K(q[0], q[1]));
  for (const c of [SCHOOL, POL_TC, MTN_TC]) if (c && c.set) for (const k of c.set) set.add(k);
  return set;
}
/**
 * 在目標點附近放一家醫院：整塊空地、左邊緊鄰一般道路（急診車道的入口在左邊）
 * @param {typeof HNEAR[number]} d @param {number} [idx] 插在名單的第幾個（預設最後）
 */
function hospPlace(d, idx = HOSP.length) {
  const add = (/** @type {number[]} */ p) => {
    const cells = [];
    for (let i = 0; i < d.w; i++) for (let j = 0; j < d.h; j++) cells.push([p[0] + i, p[1] + j]);
    HOSP.splice(idx, 0, { n: d.n, p, w: d.w, h: d.h, cells, ...(d.annex && { annex: 1 }) });
  };
  if (d.below) {
    const o = HOSP.find((h) => h.n === d.below);
    return add([o.p[0], o.p[1] + o.h]);
  }
  if (d.site) {
    // 蓋在保留給基地的地上：左邊一欄鋪成對外車道，接到基地外圍的路
    const [k, i, j] = d.site,
      p = [HOLD[k][0] + i, HOLD[k][1] + j];
    for (let y = p[1]; y < p[1] + d.h; y++) RD[K(p[0] - 1, y)] = 2;
    return add(p);
  }
  const [ax, ay] = d.at || rtown(d.town || '').c,
    tx = d.at ? ax + OX : ax,
    ty = d.at ? ay + OY : ay,
    far = d.hill ? 5 : 3, // 山坡上的可以臨山路（等級 5）
    ok = (x, y) => {
      const k = K(x, y);
      return (
        !RD[k] &&
        !HWL[k] &&
        !HG[k] &&
        (TR[k] === 0 || TR[k] === 5 || (d.hill && TR[k] === 2)) &&
        !held(x, y) &&
        !inFacility(x, y)
      );
    };
  let best = null,
    bd = 1e9;
  for (let x = Math.max(2, tx - 14); x <= Math.min(N - 4, tx + 14); x++)
    for (let y = Math.max(2, ty - 14); y <= Math.min(N - 4, ty + 14); y++) {
      const dd = Math.hypot(x - tx, y - ty),
        r = cls(x - 1, y);
      if (dd >= bd || r < 1 || r > far || r === 4 || cls(x, y + d.h)) continue;
      let free = true;
      for (let i = 0; i < d.w && free; i++) for (let j = 0; j < d.h && free; j++) free = !!ok(x + i, y + j);
      if (!free) continue;
      bd = dd;
      best = [x, y];
    }
  if (best) add(best);
}
