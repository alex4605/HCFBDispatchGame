// 消防學校、警訓中心與山域訓練場的選址
'use strict';
// 地圖生成後：在楠林分隊附近設消防學校（2×2）與緊鄰警訓中心（2 格），並在田埔分隊旁設「田埔山域訓練場」（2×2）
function placeSchool() {
  SCHOOL = null;
  POL_TC = null;
  MTN_TC = null;
  const s = SPOT.find((x) => x.n === '楠林');
  const land = (x, y, allowHill) => {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
    const k = K(x, y);
    return (
      !RD[k] &&
      !HWL[k] &&
      (TR[k] === 0 || TR[k] === 5 || (allowHill && TR[k] === 2)) &&
      !inFacility(x, y) &&
      !SPOT.some((z) => z.p && z.p[0] === x && z.p[1] === y)
    );
  };
  const road = (x, y, allowMtn) => {
    const r = cls(x, y);
    return r === 2 || r === 3 || (allowMtn && r === 5);
  };
  if (s && s.p) {
    // 尋找與 2×2 消防學校緊鄰的 2 格（1×2 或 2×1）警訓中心候選位置，優先同樣面向主道路
    const findPol = (x0, y0, W, H, side) => {
      const slots = [
        { x0: x0 + W, y0, w: 1, h: 2, dir: 'e' },
        { x0: x0 - 1, y0, w: 1, h: 2, dir: 'w' },
        { x0, y0: y0 + H, w: 2, h: 1, dir: 's' },
        { x0, y0: y0 - 1, w: 2, h: 1, dir: 'n' },
      ];
      let bestP = null,
        bpScore = -1;
      for (const sl of slots) {
        let ok = true;
        for (let i = 0; i < sl.w && ok; i++)
          for (let j = 0; j < sl.h; j++)
            if (!land(sl.x0 + i, sl.y0 + j, false)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        let sc = 1;
        const hz = side === 'n' || side === 's';
        if (hz && (sl.dir === 'e' || sl.dir === 'w')) {
          const ry = side === 'n' ? sl.y0 - 1 : sl.y0 + sl.h;
          if (road(sl.x0, ry, false)) sc += 3;
        }
        if (!hz && (sl.dir === 'n' || sl.dir === 's')) {
          const rx = side === 'w' ? sl.x0 - 1 : sl.x0 + sl.w;
          if (road(rx, sl.y0, false)) sc += 3;
        }
        const hasRd =
          sl.w === 2
            ? road(sl.x0, sl.y0 - 1, false) ||
              road(sl.x0 + 1, sl.y0 - 1, false) ||
              road(sl.x0, sl.y0 + 1, false) ||
              road(sl.x0 + 1, sl.y0 + 1, false)
            : road(sl.x0 - 1, sl.y0, false) ||
              road(sl.x0 - 1, sl.y0 + 1, false) ||
              road(sl.x0 + 1, sl.y0, false) ||
              road(sl.x0 + 1, sl.y0 + 1, false);
        if (hasRd) sc += 1;
        if (sc > bpScore) {
          bpScore = sc;
          bestP = sl;
        }
      }
      return bestP;
    };
    let best = null,
      bestPol = null,
      bd = 1e9,
      bestNoPol = null,
      bdNoPol = 1e9;
    const W = 2,
      H = 2;
    for (let x0 = s.p[0] - 26; x0 <= s.p[0] + 26; x0++)
      for (let y0 = s.p[1] - 26; y0 <= s.p[1] + 26; y0++) {
        const d = Math.hypot(x0 + W / 2 - s.p[0], y0 + H / 2 - s.p[1]);
        if (d >= bd && d >= bdNoPol) continue;
        let ok = true;
        for (let i = 0; i < W && ok; i++)
          for (let j = 0; j < H; j++)
            if (!land(x0 + i, y0 + j, false)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        const sides = { n: 0, s: 0, w: 0, e: 0 };
        for (let i = 0; i < W; i++) {
          if (road(x0 + i, y0 - 1, false)) sides.n++;
          if (road(x0 + i, y0 + H, false)) sides.s++;
        }
        for (let j = 0; j < H; j++) {
          if (road(x0 - 1, y0 + j, false)) sides.w++;
          if (road(x0 + W, y0 + j, false)) sides.e++;
        }
        const side = Object.keys(sides).sort((a, b) => sides[b] - sides[a])[0];
        if (sides[side] < (side === 'n' || side === 's' ? W : H) / 2) continue;
        const pol = findPol(x0, y0, W, H, side);
        if (pol && d < bd) {
          bd = d;
          best = { x0, y0, w: W, h: H, side };
          bestPol = pol;
        }
        if (d < bdNoPol) {
          bdNoPol = d;
          bestNoPol = { x0, y0, w: W, h: H, side };
        }
      }
    SCHOOL = /** @type {any} */ (best || bestNoPol);
    if (SCHOOL) {
      const S0 = SCHOOL,
        cells = [],
        set = new Set();
      const hz = S0.side === 'n' || S0.side === 's',
        L = hz ? S0.w : S0.h,
        D = hz ? S0.h : S0.w;
      const at = (i, j) =>
        hz
          ? [S0.x0 + i, S0.side === 'n' ? S0.y0 + j : S0.y0 + S0.h - 1 - j]
          : [S0.side === 'w' ? S0.x0 + j : S0.x0 + S0.w - 1 - j, S0.y0 + i];
      const out = (i) =>
        hz
          ? [S0.x0 + i, S0.side === 'n' ? S0.y0 - 1 : S0.y0 + S0.h]
          : [S0.side === 'w' ? S0.x0 - 1 : S0.x0 + S0.w, S0.y0 + i];
      const bi = Math.floor(L / 2);
      for (let i = 0; i < L; i++)
        for (let j = 0; j < D; j++) {
          const [x, y] = at(i, j),
            k = K(x, y);
          TR[k] = 0;
          cells.push([x, y]);
          set.add(k);
          CROP[k] = j === 0 ? (i === bi ? 17 : 16) : j >= D - 2 && D >= 4 ? 14 : i === L - 1 && j === 1 ? 13 : 15;
        }
      S0.cells = cells;
      S0.set = set;
      S0.burn = at(bi, 0);
      S0.x = out(bi);
      if (!road(S0.x[0], S0.x[1], false)) S0.x = nbRoad(S0.burn[0], S0.burn[1]) || S0.x;
      S0.p = [S0.x0 + (S0.w - 1) / 2, S0.y0 + (S0.h - 1) / 2];
      if (bestPol) {
        const P = bestPol,
          pcells = [],
          pset = new Set();
        for (let i = 0; i < P.w; i++)
          for (let j = 0; j < P.h; j++) {
            const x = P.x0 + i,
              y = P.y0 + j,
              k = K(x, y);
            TR[k] = 0;
            pcells.push([x, y]);
            pset.add(k);
            CROP[k] = i === 0 && j === 0 ? 18 : 19;
          }
        P.cells = pcells;
        P.set = pset;
        P.bldg = pcells[0];
        P.x = nbRoad(P.bldg[0], P.bldg[1]) || nbRoad(pcells[1][0], pcells[1][1]) || S0.x.slice();
        P.p = [P.x0 + (P.w - 1) / 2, P.y0 + (P.h - 1) / 2];
        POL_TC = /** @type {any} */ (P);
      }
    }
  }

  // 在山區「田埔」分隊旁設置 2×2「田埔山域訓練場」（優先臨省道／縣道讓大傷巴士可進場）
  const tm = SPOT.find((x) => x.n === '田埔') || SPOT.find((x) => x.n === '旗峰');
  if (tm && tm.p) {
    let bestM = null,
      bmD = 1e9,
      bestMFb = null,
      bmFbD = 1e9;
    const W = 2,
      H = 2;
    for (let x0 = tm.p[0] - 24; x0 <= tm.p[0] + 24; x0++)
      for (let y0 = tm.p[1] - 24; y0 <= tm.p[1] + 24; y0++) {
        const d = Math.hypot(x0 + W / 2 - tm.p[0], y0 + H / 2 - tm.p[1]);
        if (d < 2 || (d >= bmD && d >= bmFbD)) continue;
        let ok = true;
        for (let i = 0; i < W && ok; i++)
          for (let j = 0; j < H; j++)
            if (!land(x0 + i, y0 + j, true)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        const pickRoad = (allowMtn) => {
          const sides = { n: 0, s: 0, w: 0, e: 0 };
          for (let i = 0; i < W; i++) {
            if (road(x0 + i, y0 - 1, allowMtn)) sides.n++;
            if (road(x0 + i, y0 + H, allowMtn)) sides.s++;
          }
          for (let j = 0; j < H; j++) {
            if (road(x0 - 1, y0 + j, allowMtn)) sides.w++;
            if (road(x0 + W, y0 + j, allowMtn)) sides.e++;
          }
          const sd = Object.keys(sides).sort((a, b) => sides[b] - sides[a])[0];
          return sides[sd] >= 1 ? sd : null;
        };
        const bigSd = pickRoad(false);
        if (bigSd && d < bmD) {
          bmD = d;
          bestM = { x0, y0, w: W, h: H, side: bigSd };
        } else if (!bestM && d < bmFbD) {
          const anySd = pickRoad(true);
          if (anySd) {
            bmFbD = d;
            bestMFb = { x0, y0, w: W, h: H, side: anySd };
          }
        }
      }
    MTN_TC = /** @type {any} */ (bestM || bestMFb);
    if (MTN_TC) {
      const M = MTN_TC,
        mcells = [],
        mset = new Set();
      const crops = [20, 21, 22, 23];
      let ci = 0;
      for (let j = 0; j < M.h; j++)
        for (let i = 0; i < M.w; i++) {
          const x = M.x0 + i,
            y = M.y0 + j,
            k = K(x, y);
          mcells.push([x, y]);
          mset.add(k);
          CROP[k] = crops[ci++];
        }
      M.cells = mcells;
      M.set = mset;
      M.site = mcells[1]; // 山坡建物防護模擬屋格
      // 挑選與 2×2 區塊相鄰且可通大車的道路格
      let rx = null;
      for (const [cx, cy] of mcells) {
        for (const [dx, dy] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ]) {
          if (road(cx + dx, cy + dy, false)) {
            rx = [cx + dx, cy + dy];
            break;
          }
        }
        if (rx) break;
      }
      M.x = rx || nbRoad(M.site[0], M.site[1]) || nbRoad(mcells[0][0], mcells[0][1]) || (tm.x || tm.p).slice();
      M.p = [M.x0 + (M.w - 1) / 2, M.y0 + (M.h - 1) / 2];
    }
  }
}
