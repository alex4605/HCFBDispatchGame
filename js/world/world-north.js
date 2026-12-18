// 地圖位移與北側擴展：基礎地圖生成完後整體位移 (dx,dy)，在北側補上岡原以北的郊區鄉間（路田、阿荷、湖濱一帶、田埔丘陵），
// 西側補上海面；國道一號、台 1、台 17 往北延伸到府城界的二仁溪
'use strict';
function shiftWorld(dx, dy) {
  const mv = (A, fill) => {
    const B = A.slice();
    A.fill(fill);
    for (let x = 0; x + dx < N; x++) for (let y = 0; y + dy < N; y++) A[K(x + dx, y + dy)] = B[K(x, y)];
  };
  for (const A of [RD, HWL, HG, RGF, RUN, HILL]) mv(A, 0);
  mv(TR, 1);
  mv(SH, 0);
  for (let k = 0; k < N * N; k++) if (!SH[k]) SH[k] = rng();
  for (let i = 0; i < RC.length; i++) RC[i] += dx;
  for (let i = 0; i < RR.length; i++) RR[i] += dy;
  FX += dx;
  FY += dy;
  FYE += dx;
  OX = dx;
  OY = dy;
  for (const s of SPOT) {
    if (s.p) {
      s.p[0] += dx;
      s.p[1] += dy;
    }
    if (s.x) {
      s.x = [s.x[0] + dx, s.x[1] + dy];
    }
    if (s.cells) s.cells = s.cells.map((q) => [q[0] + dx, q[1] + dy]);
  }
  for (const h of HOSP) {
    h.p[0] += dx;
    h.p[1] += dy;
    h.cells = h.cells.map((q) => [q[0] + dx, q[1] + dy]);
    if (h.x) h.x = [h.x[0] + dx, h.x[1] + dy];
  }
  if (AP) {
    AP.x0 += dx;
    AP.x1 += dx;
    AP.y0 += dy;
    AP.y1 += dy;
  }
  RTOWN.forEach((t, i) => (t.c = [RTOWN0[i][0] + dx, RTOWN0[i][1] + dy]));
  for (const r of ROUTES) r.cells = r.cells.map((q) => [q[0] + dx, q[1] + dy]);
}
function extendNorth() {
  const T = {};
  for (const t of RTOWN) T[t.n] = t.c;
  // 地形：西側整條海面；北側由西往東為海岸、魚塭（永泰、彌岸）、農田（湖濱、路田、阿荷）、丘陵（田埔），最北是二仁溪（府城界）
  for (let x = 0; x < N; x++)
    for (let y = 0; y < OY; y++) {
      const k = K(x, y),
        lx = x - OX;
      let t = 5;
      const coast = 3 + 2 * Math.sin(y / 9) + 0.6 * Math.sin(y / 4.3); // 北側海岸線（平滑）
      if (x < OX || lx < coast) t = 1;
      else if (Math.abs(y - 2.5 - 0.8 * Math.sin(x / 7)) < 1.1 && lx < 88)
        t = 1; // 二仁溪
      else if (lx > 78 + 6 * Math.sin(y / 4) - (OY - y) * 0.25)
        t = 2; // 田埔丘陵，往東接市區東北山林
      else if (lx < 18 && Math.sin(x * 1.7 + y * 2.3) > -0.2 && (x * 7 + y * 13) % 5 !== 0) t = 6; // 沿海魚塭
      TR[k] = t;
    }
  for (let x = 0; x < OX; x++)
    for (let y = OY; y < N; y++) {
      TR[K(x, y)] = 1;
      RD[K(x, y)] = 0;
    }
  // 鄉鎮：路田、阿荷、湖濱、茄萊（沿海）、田埔（丘陵）
  for (const n of ['路田', '阿荷', '湖濱', '茄萊', '田埔']) {
    const t = RTOWN.find((z) => z.n === n),
      [cx, cy] = t.c;
    for (let x = cx - t.r; x <= cx + t.r; x++)
      for (let y = cy - t.r; y <= cy + t.r; y++) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        if (Math.hypot(x - cx, y - cy) <= t.r + 0.3 * Math.sin(x * 3 + y) && TR[K(x, y)] !== 1) TR[K(x, y)] = 0;
      }
    for (let d = -t.r - 1; d <= t.r + 1; d++) {
      rset(cx + d, cy, 2, RGK.TWN);
      rset(cx, cy + d, 2, RGK.TWN);
    }
  }
  // 國道一號往北（平面，交叉道路走地下道），並在路田設交流道
  const c1 = [];
  for (let y = 0; y < OY; y++) {
    layHW(FX, y, RGK.HWG);
    c1.push([FX, y]);
  }
  const r1 = ROUTES.find((r) => r.n === '國1');
  if (r1) r1.cells = c1.concat(r1.cells);
  // 北側郊區帶：市區北緣的南北向道路往北延伸、幾條東西向道路，兩旁建物由密到疏，過渡到鄉間
  suburbNorth();
  // 市區北緣接到各鄉鎮的省道、縣道
  const top = (x) => cityEntry(x, OY);
  rroad(top(OX + 36), T['路田'], 3, 0.1, RGK.PROV, '台1');
  rroad(T['路田'], [OX + 38, 0], 3, 0.1, RGK.PROV);
  rroad(top(OX + 8), T['茄萊'], 3, 0.1, RGK.PROV, '台17');
  rroad(T['茄萊'], [OX + 7, 0], 3, 0.1, RGK.PROV);
  rroad(T['路田'], T['阿荷'], 3, 0.12, RGK.PROV, '台28');
  rroad(T['阿荷'], top(OX + 70), 2, 0.15, RGK.CNTY, '縣182');
  rroad(T['阿荷'], [OX + 66, 0], 2, 0.15, RGK.TWN, '港19');
  rroad(top(OX + 20), T['湖濱'], 2, 0.15, RGK.CNTY, '港17');
  rroad(T['湖濱'], T['路田'], 2, 0.15, RGK.TWN, '港18');
  rroad(T['湖濱'], T['茄萊'], 2, 0.15, RGK.TWN, '港13');
  rroad(T['湖濱'], [OX + 24, 0], 2, 0.15, RGK.TWN);
  rroad(T['阿荷'], T['田埔'], 2, 0.2, RGK.CNTY, '港38');
  rroad(T['田埔'], [OX + 90, 0], 2, 0.2, RGK.IND);
  // 台 28 經田埔丘陵往東到旗峰（省道，可通大型車）
  rroad(T['阿荷'], T['旗峰'], 3, 0.1, RGK.PROV, '台28');
  // 國一路田交流道：台 28 與國道交會處改為匝道
  for (let y = 0; y < OY; y++) {
    const k = K(FX, y);
    if (HWL[k] && RD[k] >= 2 && RD[k] <= 3 && Math.abs(y - T['路田'][1]) < 8) {
      RD[k] = 7;
      HWL[k] = 0;
      break;
    }
  }
  // 農路與帶狀聚落
  const seeds = [];
  for (let x = OX; x < N; x++)
    for (let y = 0; y < OY; y++) {
      const r = RD[K(x, y)];
      if (r >= 2 && r <= 3) seeds.push([x, y]);
    }
  for (let i = 0; i < 70 && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const len = 3 + Math.floor(rng() * 8);
    for (let s = 0; s < len; s++) {
      if (rng() < 0.22) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < OX || ny < 0 || nx >= N || ny >= OY) break;
      const k = K(nx, ny);
      if (TR[k] === 1 || TR[k] === 2 || RD[k] === 4 || RD[k] === 7 || HG[k]) break;
      let nb = 0;
      for (let j = 0; j < 4; j++) if (cls(nx + DIR[j][0], ny + DIR[j][1])) nb++;
      if (!RD[k] && nb > 1) break;
      x = nx;
      y = ny;
      if (!RD[k]) {
        RD[k] = 1;
        RGF[k] = RGK.IND;
      }
    }
  }
  for (let x = OX; x < N; x++)
    for (let y = 0; y < OY; y++) {
      const k = K(x, y);
      if (RD[k] || TR[k] !== 5) continue;
      let near = false;
      for (let j = 0; j < 4; j++) {
        const r = cls(x + DIR[j][0], y + DIR[j][1]);
        if (r >= 2 && r <= 3) near = true;
      }
      if (near && rng() < (isSub(x, y) ? 0.6 : 0.18)) TR[k] = 0;
    }
  // 台 20 往北延伸到地圖邊（往甲嵐、那瑪拉）
  rroad([OX + 136, OY + 2], [OX + 138, 0], 5, 0.2, RGK.IND);
  // 全區鄉間稀疏增加農路（可接回既有道路形成小環路）
  farmRoads(140);
  // 山區稀疏增加產業道路（只保留兩端都接上道路的，形成山路網）
  mtnRoads(60);
  // 區域加密：林港、大榕以東南的平原，田埔、六溪一帶的山區
  {
    const T = {};
    for (const t of RTOWN) T[t.n] = t.c;
    // 骨幹：幾條鄉道接到最近的既有道路（形成環路，山區的才不會被當成死路移除）
    const nr = (x, y) => {
      let b = null,
        bd = 1e9;
      for (let a = x - 9; a <= x + 9; a++)
        for (let c = y - 9; c <= y + 9; c++) {
          if (a < 1 || c < 1 || a > N - 2 || c > N - 2) continue;
          const k = K(a, c);
          if (!RD[k] || RD[k] === 4 || RD[k] === 7 || HG[k]) continue;
          const d = Math.hypot(a - x, c - y);
          if (d < bd) {
            bd = d;
            b = [a, c];
          }
        }
      return b;
    };
    const link = (a, p, c, g) => {
      const b = nr(p[0], p[1]);
      if (b) rroad(a, b, c, 0.2, g);
    };
    const [lx, ly] = T['林港'],
      [dx, dy] = T['大榕'];
    for (const p of [
      [lx + 30, ly + 4],
      [lx + 52, ly - 6],
      [dx + 22, dy + 14],
      [dx + 40, dy + 30],
      [dx + 48, dy + 8],
    ])
      link(nr(lx + (p[0] - lx) * 0.4, ly + (p[1] - ly) * 0.4) || T['林港'], p, 2, RGK.TWN);
    // 田埔、六溪：在鎮外山區繞兩個小環（鎮 → 甲點 → 乙點 → 鎮），山路網往外蔓延
    for (const n of ['田埔', '六溪']) {
      const [cx, cy] = T[n];
      for (const [a, b] of [
        [
          [cx + 10, cy - 8],
          [cx + 3, cy - 12],
        ],
        [
          [cx - 10, cy + 7],
          [cx - 4, cy + 12],
        ],
      ]) {
        const ok = (p) => p[0] > 1 && p[1] > 1 && p[0] < N - 2 && p[1] < N - 2 && TR[K(p[0], p[1])] !== 1;
        if (!ok(a) || !ok(b)) continue;
        rroad(T[n], a, 5, 0.25, RGK.IND);
        rroad(a, b, 5, 0.25, RGK.IND);
        rroad(b, T[n], 5, 0.25, RGK.IND);
      }
    }
    farmRoads(140, [lx - 4, dy - 4, N - 2, N - 2]);
    for (const n of ['田埔', '六溪']) {
      const [cx, cy] = T[n];
      mtnRoads(30, [cx - 14, cy - 14, cx + 14, cy + 14]);
      farmRoads(12, [cx - 10, cy - 10, cx + 10, cy + 10]);
    }
  }
  // 沿海小漁村與漁港
  fishPorts();
  // 山區與丘陵的死路：反覆移除只連一端的產業道路與小徑（地圖邊緣除外）
  pruneDeadEnds();
  // 北側分隊：鄉鎮中心右下一格（避開道路、水域與既有分隊，確保臨路可達）
  for (const s of SPOT) {
    if (s.p || !SABSN[s.n]) continue;
    const o = SABSN[s.n];
    let px = OX + o[0],
      py = OY + o[1];
    const bad = (x, y) => {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return true;
      const kk = K(x, y);
      return !!(RD[kk] || TR[kk] === 1 || HWL[kk] || inFacility(x, y) || !nbRoad(x, y));
    };
    if (bad(px, py)) {
      let b = null;
      for (let r = 1; r < 15 && !b; r++)
        for (let a = -r; a <= r && !b; a++)
          for (let c2 = -r; c2 <= r; c2++) {
            if (Math.max(Math.abs(a), Math.abs(c2)) !== r) continue;
            const x = px + a,
              y = py + c2;
            if (!bad(x, y)) {
              b = [x, y];
              break;
            }
          }
      if (b) {
        px = b[0];
        py = b[1];
      }
    }
    s.p = [px, py];
    const k = K(px, py);
    TR[k] = 0;
    RD[k] = 0;
    const e = nbRoad(px, py);
    s.x = e || null;
  }
}
// 移除山區（含丘陵）只連一端的道路格，直到沒有死路；地圖邊緣的路視為通往圖外，保留
function pruneDeadEnds() {
  for (let pass = 0; pass < 80; pass++) {
    let n = 0;
    for (let x = 1; x < N - 1; x++)
      for (let y = 1; y < N - 1; y++) {
        const k = K(x, y),
          r = RD[k];
        if (!r || TR[k] !== 2 || r === 4 || r === 6 || r === 7 || HWL[k] || inFacility(x, y)) continue;
        let d = 0;
        for (let j = 0; j < 4; j++) if (cls(x + DIR[j][0], y + DIR[j][1])) d++;
        if (d <= 1) {
          RD[k] = 0;
          RGF[k] = 0;
          n++;
        }
      }
    if (!n) break;
  }
}
// 北側郊區帶：從市區北緣的南北向道路往北延伸（越往北越少），每隔幾列有東西向道路；路旁建物由密到疏
function suburbNorth() {
  const cols = [];
  for (let x = OX + 2; x < OX + 74; x++) {
    const r = RD[K(x, OY)];
    if ((r === 2 || r === 3) && !HG[K(x, OY)] && !cols.some((c) => Math.abs(c - x) < 4)) cols.push(x);
  }
  const len = {};
  for (const x of cols) {
    const L = Math.round(5 + rng() * 7);
    len[x] = L;
    for (let d = 1; d <= L; d++) {
      const y = OY - d,
        k = K(x, y);
      if (y < 1 || TR[k] === 1 || TR[k] === 2 || HG[k] || RD[k] === 4 || RD[k] === 7) break;
      if (!RD[k]) rset(x, y, 2, RGK.TWN);
    }
  }
  for (const yy of [OY - 4, OY - 8, OY - 11]) {
    for (let i = 0; i + 1 < cols.length; i++) {
      const a = cols[i],
        b = cols[i + 1];
      if (len[a] < OY - yy || len[b] < OY - yy || rng() < (OY - yy) * 0.05) continue;
      for (let x = a + 1; x < b; x++) {
        const k = K(x, yy);
        if (TR[k] === 1 || TR[k] === 2 || HG[k] || RD[k] === 4 || RD[k] === 7) break;
        if (!RD[k]) rset(x, yy, 2, RGK.TWN);
      }
    }
  }
  for (let x = OX; x < OX + 80; x++)
    for (let y = Math.max(0, OY - 13); y < OY; y++) {
      const k = K(x, y);
      if (RD[k] || TR[k] === 1 || TR[k] === 2) continue;
      let near = false;
      for (let j = 0; j < 4; j++) {
        const r = cls(x + DIR[j][0], y + DIR[j][1]);
        if (r && r !== 4 && r !== 7) near = true;
      }
      const d = OY - y;
      if (near && rng() < 0.9 - d * 0.06) TR[k] = 0;
      else if (TR[k] === 6 && d < 6) TR[k] = 5;
    }
}
// 鄉間稀疏農路：從鄉間既有道路出發走 4～12 格，遇到其他道路就接上（小環路），不穿越山區、水域、國道與快速道路
// box：[x0,y0,x1,y1] 只在這個範圍內出發（區域加密用）；省略為全圖
const inBox = (b, x, y) => !b || (x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3]);
function farmRoads(n, box) {
  const seeds = [];
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y),
        r = RD[k];
      if (inBox(box, x, y) && r >= 1 && r <= 3 && !inCity(x, y) && TR[k] !== 2 && TR[k] !== 4 && TR[k] !== 7)
        seeds.push([x, y]);
    }
  for (let i = 0; i < n && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const L = 4 + Math.floor(rng() * 9),
      add = [];
    let ok = true;
    for (let s = 0; s < L; s++) {
      if (s > 1 && rng() < 0.2) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < 1 || ny < 1 || nx >= N - 1 || ny >= N - 1 || inCity(nx, ny)) {
        ok = s > 2;
        break;
      }
      const k = K(nx, ny);
      if (
        TR[k] === 1 ||
        TR[k] === 2 ||
        TR[k] === 4 ||
        TR[k] === 7 ||
        HG[k] ||
        RD[k] === 4 ||
        RD[k] === 7 ||
        RD[k] === 5 ||
        inFacility(nx, ny)
      ) {
        ok = s > 2;
        break;
      }
      if (RD[k]) {
        ok = s >= 2;
        break;
      } // 接上其他道路
      let nb = 0;
      for (let j = 0; j < 4; j++) {
        const xx = nx + DIR[j][0],
          yy = ny + DIR[j][1];
        if ((xx !== x || yy !== y) && cls(xx, yy)) nb++;
      }
      if (nb > 1) {
        ok = s > 2;
        break;
      } // 避免貼著既有道路平行走
      add.push(k);
      x = nx;
      y = ny;
    }
    if (ok)
      for (const k of add) {
        RD[k] = 1;
        RGF[k] = RGK.IND;
        if (TR[k] === 6) TR[k] = 5;
      }
  }
}
// 山區產業道路：從山區既有道路出發，沿等高線蜿蜒，接上另一條道路才保留（不留死路）
function mtnRoads(n, box) {
  const seeds = [];
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y);
      if (inBox(box, x, y) && RD[k] && TR[k] === 2 && RD[k] !== 4 && RD[k] !== 7 && !HWL[k]) seeds.push([x, y]);
    }
  for (let i = 0; i < n && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const L = 5 + Math.floor(rng() * 14),
      add = [];
    let ok = false;
    for (let s = 0; s < L; s++) {
      if (s > 1 && rng() < 0.3) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < 1 || ny < 1 || nx >= N - 1 || ny >= N - 1) break;
      const k = K(nx, ny);
      if (TR[k] === 1 || HG[k] || RD[k] === 4 || RD[k] === 7 || inFacility(nx, ny)) break;
      if (RD[k]) {
        ok = s >= 3 && !add.includes(k);
        break;
      }
      let nb = 0;
      for (let j = 0; j < 4; j++) {
        const xx = nx + DIR[j][0],
          yy = ny + DIR[j][1];
        if ((xx !== x || yy !== y) && cls(xx, yy)) nb++;
      }
      if (nb > 1) {
        ok = s >= 3;
        add.push(k);
        break;
      }
      add.push(k);
      x = nx;
      y = ny;
    }
    if (ok)
      for (const k of add) {
        RD[k] = TR[k] === 2 ? 5 : 1;
        RGF[k] = RGK.IND;
      }
  }
}
// 沿海小漁村與漁港：在指定海岸附近找臨海陸地，挖出小澳池（港區格，畫漁船與碼頭），旁邊一小片聚落，接到最近的道路
let FPORT = new Set(),
  FVIL = [];
function fishPorts() {
  FPORT = new Set();
  FVIL = [];
  /** @type {Array<[string,number,number]>} */
  const spots = [
    ['興津港', OX + 10, OY - 42],
    ['永泰漁港', OX + 6, OY - 22],
    ['彌岸漁港', OX + 6, OY - 8],
    ['中澳漁港', OX + 66, OY + 137],
    ['汕岸漁港', OX + 80, OY + 141],
  ];
  const sea = (x, y) => x >= 0 && y >= 0 && x < N && y < N && TR[K(x, y)] === 1;
  for (const [nm, tx, ty] of spots) {
    let best = null,
      bd = 1e9;
    for (let x = tx - 10; x <= tx + 10; x++)
      for (let y = ty - 10; y <= ty + 10; y++) {
        if (x < 2 || y < 2 || x > N - 3 || y > N - 3) continue;
        const k = K(x, y);
        if (TR[k] === 1 || TR[k] === 7 || RD[k] || HG[k] || inFacility(x, y)) continue;
        let s = 0;
        for (let j = 0; j < 4; j++) if (sea(x + DIR[j][0], y + DIR[j][1])) s++;
        if (!s) continue;
        const d = Math.hypot(x - tx, y - ty);
        if (d < bd) {
          bd = d;
          best = [x, y];
        }
      }
    if (!best) continue;
    const [px, py] = best;
    // 港池：臨海這格與一個相鄰陸地格為港區（TR 3），外側一格海面為防波堤內水域
    const port = [[px, py]];
    for (let j = 0; j < 4; j++) {
      const x = px + DIR[j][0],
        y = py + DIR[j][1];
      if (!sea(x, y) && TR[K(x, y)] !== 7 && !RD[K(x, y)] && port.length < 2) port.push([x, y]);
    }
    for (const [x, y] of port) {
      const k = K(x, y);
      TR[k] = 3;
      FPORT.add(k);
    }
    // 漁村：港邊 3×3 範圍內的陸地蓋屋
    const v = [];
    for (let x = px - 2; x <= px + 2; x++)
      for (let y = py - 2; y <= py + 2; y++) {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const k = K(x, y);
        if (TR[k] === 5 || TR[k] === 6) {
          TR[k] = 0;
          v.push([x, y]);
        }
      }
    FVIL.push({ n: nm, p: [px, py] });
    // 接路：從港邊往最近的道路鋪一條漁港路
    let rb = null,
      rd = 1e9;
    for (let x = px - 14; x <= px + 14; x++)
      for (let y = py - 14; y <= py + 14; y++) {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
        const r = RD[K(x, y)];
        if (!r || r === 4 || r === 7 || HG[K(x, y)]) continue;
        const d = Math.abs(x - px) + Math.abs(y - py);
        if (d < rd) {
          rd = d;
          rb = [x, y];
        }
      }
    const st = port.length > 1 ? port[1] : [px, py];
    let a = null;
    for (let j = 0; j < 4; j++) {
      const x = st[0] + DIR[j][0],
        y = st[1] + DIR[j][1];
      if (!sea(x, y) && !FPORT.has(K(x, y))) {
        a = [x, y];
        break;
      }
    }
    if (rb && a) rroad(a, rb, 1, 0.1, RGK.TWN);
  }
}
