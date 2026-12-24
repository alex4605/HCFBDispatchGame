// 道路整理：鄉間與郊區的路是一條一條各自鋪的，常在會合處並排成塊、或只隔一格繞成小圈
// 這裡把多餘的格子收掉，只留下一條乾淨的路；連通不變、分隊與醫院門口的路不動、不用亂數
'use strict';

/** 市區棋盤道路是刻意規劃的街廓，不整理 */
const tidyZone = (x, y) => x > 0 && y > 0 && x < N - 1 && y < N - 1 && (!inCity(x, y) || isSub(x, y));

/** 可以收掉的路：平面道路，不是橋、交流道、國道或分層格 @param {number} k */
const tidyRoad = (k) => RD[k] > 0 && RD[k] !== 4 && RD[k] !== 6 && RD[k] !== 7 && !HWL[k] && !HG[k];

/** 門口的路要留著：分隊、醫院與它們四周 @returns {Uint8Array} */
function tidyKeep() {
  const P = new Uint8Array(N * N);
  const near = (x, y) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) if (x + a >= 0 && y + b >= 0 && x + a < N && y + b < N) P[K(x + a, y + b)] = 1;
  };
  for (const s of SPOT) {
    for (const q of s.cells || [s.p]) if (q) near(q[0], q[1]);
    if (s.x) P[K(s.x[0], s.x[1])] = 1;
  }
  for (const h of HOSP) {
    for (const q of h.cells) near(q[0], q[1]);
    if (h.x) P[K(h.x[0], h.x[1])] = 1;
  }
  return P;
}

const TIDY_RING = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];
/** 拿掉這一格，四周的路是否仍互相接得到（只看周圍八格） */
function tidySimple(x, y) {
  // 國道格不能從平面道路轉上去，不算接得到；接手不了等級的分層格在旁邊時也不收
  const ring = TIDY_RING.map(([a, b]) => cls(x + a, y + b));
  const on = ring.map((r) => r > 0 && r !== 4);
  if (
    tidyRank(cls(x, y)) >= 2 &&
    TIDY_RING.some(([a, b], i) => on[i] && tidyRank(ring[i]) < 2 && !tidyRoad(K(x + a, y + b)))
  )
    return false;
  let runs = 0,
    side = 0;
  for (let i = 0; i < 8; i++) {
    if (i % 2 && on[i]) side++;
    if (!on[i] || on[(i + 7) % 8]) continue;
    // 一段連續的路：至少要碰到一個上下左右的鄰格才算數
    let hit = false;
    for (let j = i; on[j % 8] && j < i + 8; j++) if (j % 2) hit = true;
    if (hit) runs++;
  }
  // 上下左右至少兩條路，收掉後還是同一段，才不會把路尾愈削愈短
  return side >= 2 && runs === 1;
}
/** 道路承載：巷弄與產業道路大型車過不去 */
const tidyRank = (r) => (r === 5 ? 1.5 : r);
/** 留下的路接手被收掉那條的等級，大型車原本過得去的地方不會斷掉 */
function tidyRaise(k, r, g) {
  if (!tidyRoad(k) || tidyRank(RD[k]) >= tidyRank(r)) return;
  RD[k] = r;
  if (g || r >= 2) RGF[k] = g;
}
const inBlock = (x, y) =>
  [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ].some(([a, b]) => cls(x + a, y) && cls(x, y + b) && cls(x + a, y + b));

/** 收掉並排成塊的路：先收低等級的 @param {Uint8Array} P @param {number[]} cut */
function tidyBlocks(P, cut) {
  for (const c of [1, 5, 2, 3])
    for (let pass = 0; pass < 4; pass++) {
      let n = 0;
      for (let x = 1; x < N - 1; x++)
        for (let y = 1; y < N - 1; y++) {
          const k = K(x, y);
          if (RD[k] !== c || P[k] || !tidyZone(x, y) || !tidyRoad(k) || !inBlock(x, y) || !tidySimple(x, y)) continue;
          for (const [a, b] of TIDY_RING) tidyRaise(K(x + a, y + b), c, RGF[k]);
          RD[k] = 0;
          cut.push(k);
          n++;
        }
      if (!n) break;
    }
}

/** 收掉只隔一格的小圈：圈內空地很小時，拆掉最低等級的那一段 @param {Uint8Array} P @param {number[]} cut */
function tidyLoops(P, cut) {
  const seen = new Uint8Array(N * N);
  for (let x0 = 1; x0 < N - 1; x0++)
    for (let y0 = 1; y0 < N - 1; y0++) {
      if (seen[K(x0, y0)] || RD[K(x0, y0)] || !tidyZone(x0, y0)) continue;
      // 找出這塊被路圍住的空地（最多看 13 格）
      const hole = [[x0, y0]];
      seen[K(x0, y0)] = 1;
      for (let i = 0; i < hole.length && hole.length <= 13; i++)
        for (const d of DIR) {
          const x = hole[i][0] + d[0],
            y = hole[i][1] + d[1];
          if (x < 0 || y < 0 || x >= N || y >= N || RD[K(x, y)] || seen[K(x, y)]) continue;
          seen[K(x, y)] = 1;
          hole.push([x, y]);
        }
      if (hole.length > 12) continue;
      const w = Math.max(...hole.map((q) => q[0])) - Math.min(...hole.map((q) => q[0])) + 1,
        h = Math.max(...hole.map((q) => q[1])) - Math.min(...hole.map((q) => q[1])) + 1;
      if (Math.min(w, h) > 1 || hole.some((q) => inFacility(q[0], q[1]) || TR[K(q[0], q[1])] === 1)) continue;
      tidyOpen(hole, P, cut);
    }
}
/** 拆掉這一段之後，兩端附近的路仍接得起來（空地只有斜角相接時看起來圍起來、其實是唯一的路）；大型車能走的，改道後也要能走 @param {number[]} run @param {Set<number>} rim */
function tidyLinked(run, rim) {
  const big = run.some((k) => tidyRank(RD[k]) >= 2);
  const gone = new Set(run),
    /** @type {number[]} */ ends = [];
  const ok = (/** @type {number} */ k) => !big || tidyRank(RD[k]) >= 2 || (rim.has(k) && tidyRoad(k));
  const step = (/** @type {number} */ k, /** @type {(q: number) => void} */ f) => {
    for (const d of DIR) {
      const x = ((k / N) | 0) + d[0],
        y = (k % N) + d[1];
      if (x >= 0 && y >= 0 && x < N && y < N && !gone.has(K(x, y)) && linkOK(RD[k], RD[K(x, y)]) && ok(K(x, y)))
        f(K(x, y));
    }
  };
  for (const k of run) step(k, (q) => ends.push(q));
  if (ends.length < 2) return false;
  const seen = new Set([ends[0]]),
    q = [ends[0]];
  for (let i = 0; i < q.length && i < 80; i++)
    step(q[i], (k) => {
      if (!seen.has(k)) {
        seen.add(k);
        q.push(k);
      }
    });
  return ends.every((k) => seen.has(k));
}
/** 拆掉圍住空地的其中一段：兩個路口之間、沒有其他岔路、等級最低的 @param {number[][]} hole @param {Uint8Array} P @param {number[]} cut */
function tidyOpen(hole, P, cut) {
  const rim = new Set();
  for (const q of hole)
    for (const d of TIDY_RING) if (cls(q[0] + d[0], q[1] + d[1])) rim.add(K(q[0] + d[0], q[1] + d[1]));
  const deg = (k) => DIR.reduce((n, d) => n + (cls(((k / N) | 0) + d[0], (k % N) + d[1]) ? 1 : 0), 0);
  const free = (k) => !P[k] && tidyRoad(k) && deg(k) === 2 && tidyZone((k / N) | 0, k % N);
  const seen = new Set();
  let best = null,
    bs = 1e9;
  for (const k0 of rim) {
    if (seen.has(k0) || !free(k0)) continue;
    const run = [k0];
    seen.add(k0);
    for (let i = 0; i < run.length; i++)
      for (const d of DIR) {
        const k = K(((run[i] / N) | 0) + d[0], (run[i] % N) + d[1]);
        if (rim.has(k) && !seen.has(k) && free(k)) {
          seen.add(k);
          run.push(k);
        }
      }
    const score = Math.max(...run.map((k) => tidyRank(RD[k]))) * 10 - run.length;
    if (score < bs) {
      bs = score;
      best = run;
    }
  }
  if (!best) return;
  if (!tidyLinked(best, rim)) return;
  const top = best.reduce((a, b) => (tidyRank(RD[b]) > tidyRank(RD[a]) ? b : a));
  for (const k of rim) if (!best.includes(k)) tidyRaise(k, RD[top], RGF[top]);
  for (const k of best) {
    RD[k] = 0;
    cut.push(k);
  }
}

/** 收掉的格子從路線清單移走，改記到隔壁留下的路上 @param {Set<number>} cut */
function tidyRoutes(cut) {
  for (const r of ROUTES) {
    if (!r.cells.some((q) => cut.has(K(q[0], q[1])))) continue;
    const has = new Set(r.cells.map((q) => K(q[0], q[1])));
    const out = [];
    for (const q of r.cells) {
      if (!cut.has(K(q[0], q[1]))) {
        out.push(q);
        continue;
      }
      const d = DIR.find((e) => cls(q[0] + e[0], q[1] + e[1]) && !has.has(K(q[0] + e[0], q[1] + e[1])));
      if (!d) continue;
      const a = [q[0] + d[0], q[1] + d[1]];
      has.add(K(a[0], a[1]));
      out.push(a);
    }
    r.cells = out;
  }
}

/** 收掉切斷後留下的短尾巴：從切口往回收到下一個路口 @param {Uint8Array} P @param {number[]} cut */
function tidyTails(P, cut) {
  for (let i = 0; i < cut.length; i++)
    for (const d of DIR) {
      const x = ((cut[i] / N) | 0) + d[0],
        y = (cut[i] % N) + d[1];
      if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
      const k = K(x, y);
      if (!RD[k] || P[k] || !tidyRoad(k) || !tidyZone(x, y)) continue;
      if (DIR.reduce((n, e) => n + (cls(x + e[0], y + e[1]) ? 1 : 0), 0) > 1) continue;
      RD[k] = 0;
      cut.push(k);
    }
}

/** 整理全圖鄉間與郊區道路（在道路分級之前呼叫） */
function roadTidy() {
  const P = tidyKeep(),
    /** @type {number[]} */ cut = [];
  tidyBlocks(P, cut);
  tidyLoops(P, cut);
  tidyBlocks(P, cut);
  tidyTails(P, cut);
  for (const k of cut) RGF[k] = 0;
  tidyRoutes(new Set(cut));
}
