// 地形輪廓：海岸線、旗洲與中島、戀河、高速公路走向、工業區與大型設施保留地、坡地郊區，以及市區往外擴的道路
// 座標多以 MF（1/63 個市區寬）為單位，市區左上角為原點；由 world-build.js 的 buildSteps() 呼叫
'use strict';
/** 折線內插：pts 為 [y, x]（單位 MF） */
const coLerp = (pts, y) => {
  const v = y / MF;
  if (v <= pts[0][0]) return pts[0][1] * MF;
  for (let i = 1; i < pts.length; i++)
    if (v <= pts[i][0]) {
      const [a, b] = pts[i - 1],
        [c, d] = pts[i];
      return (b + ((d - b) * (v - a)) / (c - a)) * MF;
    }
  return pts[pts.length - 1][1] * MF;
};
// 本島西岸：左屯外海 → 港區內港岸 → 南側海岸
const CO_MAIN = [
  [0, 1.2],
  [28, 1.2],
  [33, 2.5],
  [36, 5],
  [40, 6],
  [44, 7.8],
  [46, 10.8],
  [48, 12.4],
  [52, 14],
  [57.4, 14.8],
  [58.2, 9.6],
  [66, 11.5],
  [73, 12.6],
  [80, 12.8],
  [90, 13],
  [118, 16],
];
// 旗洲：南北狹長的島（北端渡輪、南端過港隧道）；中島：港區大碼頭，南端和本島相連
const CO_ISL = [
  [35.5, 1.6],
  [42, 1.9],
  [47, 2.9],
  [52, 4.2],
  [58, 5.6],
  [64, 7.2],
  [70, 8.6],
  [74.5, 9.6],
];
const CO_MID = [
  [47.8, 8.4],
  [52, 9.4],
  [57, 10.7],
  [60, 11.2],
];
const strip = (pts, half, x, y) => {
  const v = y / MF,
    a = pts[0][0],
    b = pts[pts.length - 1][0];
  if (v < a || v > b) return false;
  const w = half * MF * Math.min(1, Math.sqrt(Math.min(v - a, b - v) / 2.2) + 0.15);
  return Math.abs(x - coLerp(pts, y) - 0.5 * Math.sin(y / 3.7)) <= w;
};
const inIsle = (x, y) => strip(CO_ISL, 1.55, x, y);
const inMid = (x, y) => strip(CO_MID, 1.9, x, y);
const swCoast = (y) => coLerp(CO_MAIN, y) + 0.9 * Math.sin(y / 5.3) + 0.5 * Math.sin(y / 2.3);
// 戀河：源頭在東北山區，往西南流進市區，像 C 字繞過市中心後往西出內港
const RIV = [
  [84, -15],
  [78, -9.5],
  [73, -9],
  [69.5, -4.5],
  [64.5, -4],
  [61.5, 0.5],
  [56, 3],
  [50, 8],
  [43, 11],
  [36, 12.5],
  [29, 14.5],
  [23.5, 18],
  [20.5, 23],
  [19.8, 28],
  [21, 33],
  [22, 37],
  [20, 41],
  [15, 44],
  [6.5, 44.5],
];
/** 國道與快速道路的走向（單位 MF），取前後平均讓轉折平順 */
const bend = (pts, v) => {
  let t = 0;
  for (let d = -6; d <= 6; d += 2) t += coLerp(pts, v + d);
  return Math.round(t / 7);
};
/** 工業區與科學園區：[名稱, x0, y0, x1, y1（MF）, 類型]；用地為 TR 7，街廓較大 */
const ZONE = /** @type {[string, number, number, number, number, string][]} */ ([
  ['楠林加工區', 17.5, 4, 25, 9, 'ind'], // 消防訓練中心旁
  ['燕坪工業區', 42.5, 1.5, 50.5, 7.5, 'ind'], // 空軍基地以東、山腳
  ['路田科學園區', 28.5, -28.5, 37.5, -22, 'sci'], // 靠近府城界
]);
/** @returns {number} 第幾個工業區，-1 為都不是（座標為位移前） */
const zoneAt = (x, y) => ZONE.findIndex((z) => x >= z[1] * MF && x < z[3] * MF && y >= z[2] * MF && y < z[4] * MF);
// 保留給大型設施的整塊地：道路與巷弄不穿過；第 5 項為 1 時外圍鋪一圈路。[x0, y0, 寬, 高, 環路]（格，市區座標）
const HOLD = /** @type {Record<string, [number, number, number, number, number]>} */ ({
  navy: [-3, 34, 18, 11, 1], // 左屯海軍基地（含陸戰隊基地、海軍醫院）；左邊幾欄是港池
  cheng: [Math.round(52 * MF), Math.round(17.6 * MF), 10, 8, 1], // 澄碧湖
  silver: [59, 12, 2, 1, 0], // 銀獅湖
  lotus: [11, 19, 4, 4, 1], // 荷池潭
  hsr: [16, 19, 2, 4, 0], // 高鐵左屯站
  stad: [20, 19, 5, 4, 1], // 港都主場館
  dome: [11, 31, 3, 2, 0], // 港都碩卵
  univ: [59, 15, 4, 3, 1], // 大學
  tra: [66, 62, 4, 2, 0], // 港都車站
  power: [Math.round(15.2 * MF), Math.round(80.8 * MF), 7, 5, 1], // 臨海發電廠
  afb: [42, -20, 26, 9, 1], // 岡原空軍基地與空軍官校
  army: [98, 62, 8, 6, 1], // 陸軍官校
  arts: [87, 62, 6, 6, 1], // 偉武營藝文中心與都會公園：國道東側、鳳岡與苓和交界
  fghill: [106, 57, 6, 11, 0], // 鳳岡山：緊鄰官校右邊，中間沒有路
});
// 鳳岡山的山腳輪廓與稜線（以 HOLD.fghill 左上角為原點，格）：南北狹長，稜線偏西，東側是一道道支稜與凹谷
const FG_FOOT = [
  [2.6, 0.3], [3.9, 0.15], [4.6, 0.9], [4.1, 1.8], [5.2, 2.6], [5.85, 3.6], [4.8, 4.6], [5.3, 5.6], [5.95, 6.7],
  [5.1, 7.6], [4.4, 8.3], [5.1, 9.3], [4.4, 10.4], [3.2, 10.85], [2.4, 10.0], [1.4, 10.7], [0.3, 9.9], [0.03, 8.6],
  [0.03, 7.2], [0.05, 5.6], [0.9, 4.7], [0.35, 3.6], [1.4, 2.9], [1.0, 1.8], [1.9, 1.3],
]; // prettier-ignore
const FG_RIDGE = [[3.1, 1.2], [2.6, 2.6], [2.1, 4.0], [2.5, 5.4], [2.0, 6.8], [2.6, 8.2], [3.0, 9.5]]; // prettier-ignore
/** 這一格是不是鳳岡山：格子裡有一部分落在山腳輪廓內就算（i、j 為第幾欄、第幾列） */
const fgHillAt = (i, j) => {
  const inside = (x, y) => {
    let r = false;
    FG_FOOT.forEach(([ax, ay], q) => {
      const [bx, by] = FG_FOOT[(q + 1) % FG_FOOT.length];
      if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) r = !r;
    });
    return r;
  };
  return [0.2, 0.5, 0.8].some((a) => [0.2, 0.5, 0.8].some((b) => inside(i + a, j + b)));
};
const HOLDS = Object.values(HOLD);
const inHold = (x, y) => HOLDS.some((h) => x >= h[0] && y >= h[1] && x < h[0] + h[2] && y < h[1] + h[3]);
/** 同上，座標為目前的地圖座標（位移前後都適用） */
const held = (x, y) => inHold(x - OX, y - OY);
/** 外港碼頭：由本島西南岸往海裡伸出的貨櫃碼頭 */
const inPier = (x, y) => x > 8.8 * MF && x < 16 * MF && y > 77 * MF && y < 80.2 * MF;
/** 本島西南角：海岸與南側海岸以大圓弧相接，不留尖角（角落的海在圓弧外側） */
const swRound = (x, y) => {
  const R = 18,
    dx = swCoast(y) + R - x,
    dy = y - (seaEdge(x) - R);
  return dx > 0 && dy > 0 && Math.hypot(dx, dy) > R + 0.8 * Math.sin(x / 4);
};
const HW1 = [
  [-32, 42],
  [-22, 39.5],
  [-11, 35.3],
  [1, 35.3],
  [12, 38],
  [22, 41],
  [33, 41],
  [41, 39],
  [47, 36.5],
  [52, 36],
  [60, 36],
];
const HW10 = [
  [9, 14],
  [17, 14.3],
  [24, 16],
  [32, 18.5],
  [40, 20],
  [50, 23.5],
  [58, 27.5],
  [64, 32],
  [71, 36],
];
const HW88 = [
  [39, 33.5],
  [48, 35.5],
  [56, 40],
  [64, 43],
  [74, 44.5],
  [86, 43],
  [98, 46.5],
  [110, 45],
];
/** 依走向鋪高速公路；vert：沿 y 前進（回傳依序經過的格） */
function layBend(pts, a, b, vert, g) {
  const out = [];
  let p = null;
  for (let v = a; v <= b; v++) {
    const c = bend(pts, v);
    for (let u = p === null ? c : p; ; u += Math.sign(c - u)) {
      const q = vert ? [u, v] : [v, u];
      layHW(q[0], q[1], typeof g === 'function' ? g(q[0], q[1]) : g);
      out.push(q);
      if (u === c) break;
    }
    p = c;
  }
  return out;
}
/** 前後都沒有轉折的一格（匝道只設在直線段） */
const bendFlat = (pts, v) => bend(pts, v - 1) === bend(pts, v) && bend(pts, v + 1) === bend(pts, v);
/** 過港隧道的格子；TUNS 為同一組格子的集合（位移後） */
let TUN = /** @type {number[][]} */ ([]),
  TUNS = new Set(),
  RESV = null;
function rivCells() {
  const P = RIV,
    out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)],
      p1 = P[i],
      p2 = P[i + 1],
      p3 = P[Math.min(P.length - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.02) {
      const f = (a) =>
        0.5 *
        (2 * p1[a] +
          (p2[a] - p0[a]) * t +
          (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t +
          (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t);
      out.push([f(0) * MF, f(1) * MF, (i < 2 ? 0.75 : 1) + 0.75 * Math.max(0, (i - 7) / 11)]);
    }
  }
  return out;
}
// 機場：東西向扁長方形，靠近南側港灣
const APX = Math.round(26.5 * MF),
  APY = Math.round(55.3 * MF),
  APW = 39,
  APH = 12;
/** 戀河的水面格（位移後的座標） */
const RIVS = new Set();
function rivCut(dx, dy) {
  for (const [a, b, r] of rivCells())
    for (let x = Math.floor(a + dx - r); x <= a + dx + r; x++)
      for (let y = Math.floor(b + dy - r); y <= b + dy + r; y++) {
        if (x < 0 || y < 0 || x >= N || y >= N || (dy && y >= dy)) continue;
        if (Math.hypot(x - a - dx, y - b - dy) <= r) {
          TR[K(x, y)] = 1;
          RIVS.add(K(x + SHX - dx, y + SHY - dy)); // 記位移後的座標
        }
      }
}
/** 市區往南、往東自然外擴：棋盤道路長短不一地延伸，房子越往外越疏 */
function sprawl() {
  const wob = (v, q) => Math.sin(v / 7 + q) + 0.6 * Math.sin(v / 3.1 + q * 2);
  for (const south of [true, false]) {
    const at = (v, d) => (south ? [v, CITY - 1 + d] : [CITY - 1 + d, v]),
      free = (x, y) =>
        !inHold(x, y) &&
        x > 0 &&
        y > 0 &&
        x < N - 1 &&
        y < N - 1 &&
        (TR[K(x, y)] === 0 || TR[K(x, y)] === 5 || TR[K(x, y)] === 3);
    const L = south ? RC : RR,
      cols = [];
    for (let i = 0; i < L.length; i++) {
      const v = L[i],
        q = at(v, 0);
      if (TR[K(q[0], q[1])] === 1 || TR[K(q[0], q[1])] === 2 || TR[K(q[0], q[1])] === 4) continue;
      const len = Math.round(17 + 6 * wob(v, south ? 0 : 2) + (i % 2 ? 5 : 0) + rng() * 4);
      let n = 0;
      for (let d = 0; d <= len; d++) {
        const [x, y] = at(v, d);
        if (!free(x, y)) break;
        if (!RD[K(x, y)]) RD[K(x, y)] = i % 2 ? 3 : 2;
        n = d;
      }
      cols.push([v, n]);
    }
    for (let d = 4, s = 0; d < 32; d += 3 + (s++ % 3))
      for (let i = 0; i + 1 < cols.length; i++) {
        const [a, la] = cols[i],
          [b, lb] = cols[i + 1];
        if (la < d || lb < d || b - a > 12 || rng() < d * 0.012) continue;
        for (let v = a + 1; v < b; v++) {
          const [x, y] = at(v, d);
          if (!free(x, y)) break;
          if (!RD[K(x, y)]) RD[K(x, y)] = 2;
        }
      }
    for (let v = 1; v < CITY + 18; v++)
      for (let d = 0; d < 34; d++) {
        const [x, y] = at(v, d);
        if (!free(x, y) || TR[K(x, y)] !== 5 || RD[K(x, y)]) continue;
        let near = 0;
        for (let a = -2; a <= 2; a++)
          for (let b = -2; b <= 2; b++)
            if (x + a < N && y + b < N && RD[K(x + a, y + b)])
              near = Math.max(near, 3 - Math.max(Math.abs(a), Math.abs(b)));
        if (near && rng() < (near === 2 ? 1.05 : 0.75) - d * 0.026) TR[K(x, y)] = 0;
      }
  }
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
