// 鄉間地圖：市區（左上 CITY×CITY）以外的東側旗峰、美里、大榕、六溪與南側林港
// 地形：港屏溪（東緣）、山區（東北）、南側海岸與魚塭、其餘為農田；道路為不規則的省道、鄉道與農路
// 接續檔：world-rural-detail.js（地址、地景細節、快速道路與里程）
'use strict';
// 鄉鎮中心（分隊在中心右下一格，見 SABS）
// 座標為相對市區左上角 (OX,OY)；每次生成地圖時由 RTOWN0 重設，位移後加上 (OX,OY)
const RTOWN0 = [
  [Z(118), Z(62)],
  [Z(131), Z(50)],
  [Z(116), Z(94)],
  [Z(78), Z(128)],
  [Z(138), Z(21)],
  [Z(41), Z(-22)],
  [Z(65), Z(-18)],
  [Z(22), Z(-34)],
  [Z(9), Z(-44)],
  [Z(86), Z(-29)],
  [Z(146), Z(46)],
  [Z(160), Z(24)],
  [Z(168), Z(68)],
];
const RTOWN = [
  { n: '旗峰', r: 5 },
  { n: '美里', r: 4 },
  { n: '大榕', r: 4 },
  { n: '林港', r: 5 },
  { n: '六溪', r: 3 },
  { n: '路田', r: 4 },
  { n: '阿荷', r: 3 },
  { n: '湖濱', r: 3 },
  { n: '茄萊', r: 3 },
  { n: '田埔', r: 2 },
  { n: '杉嶺', r: 3 },
  { n: '甲嵐', r: 2 },
  { n: '茂谷', r: 2 },
];
/** 依名稱找鄉鎮；地圖設定寫了不存在的名稱時，直接說是哪一個 @param {string} n @returns {any} */
function rtown(n) {
  const t = RTOWN.find((z) => z.n === n);
  if (!t) throw new Error('沒有這個鄉鎮：' + n);
  return t;
}
// 港屏溪：貼著地圖東緣，對岸南屏縣只露出一條河灘地，沒有聚落
const riverX = (y) =>
  OX + Z(187) - Math.max(0, OY + Z(60) - y) * 0.06 + 3 * Math.sin((y - OY) / 9) + 1.2 * Math.sin((y - OY) / 3.7);
const mtnEdge = (x) =>
  OY + Z(36) + 5 * Math.sin((x - OX) / 6.5) + (x - OX >= Z(133) ? Math.min(x - OX - Z(133), 24) * 2.6 : 0); // 這條線以北為山區；越往東山區越往南延伸（到茂谷一帶為止，以南為溪岸平原）
const seaEdge = (x) => OY + Z(145) + 2.4 * Math.sin((x - OX) / 11) + 1 * Math.sin((x - OX) / 5.5); // 南側海岸線（平滑起伏）
function ruralTerrain() {
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      if (inCity(x, y)) continue;
      const k = K(x, y),
        rx = riverX(y);
      if (TR[k] === 1) continue; // 先前畫好的海面（西南海岸）保留
      if (x < 90 && swRound(x, y)) {
        TR[k] = 1;
        continue;
      }
      let t = 5; // 預設農田
      if (Math.abs(x - rx) < 1.6 + Math.max(0, y - Z(126)) * 0.1)
        t = 1; // 港屏溪
      else if (y > seaEdge(x) && x < rx)
        t = 1; // 南側海岸
      else if (x >= CITY && y < mtnEdge(x)) t = 2; // 東北山區
      TR[k] = t;
    }
  // 河岸沙洲邊的灘地樹林
  for (let y = 0; y < N; y++) {
    const rx = Math.round(riverX(y));
    for (const dx of [-2, 2])
      if (rng() < 0.35) {
        const x = rx + dx;
        if (x >= 0 && x < N && TR[K(x, y)] === 5) TR[K(x, y)] = 2;
      }
  }
  // 南側近海魚塭（成片）
  for (let i = 0; i < 16; i++) {
    const cx = 30 + rng() * Z(75),
      cy = Z(118) + rng() * 20,
      rx = 2 + rng() * 3,
      ry = 1.5 + rng() * 2.5;
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
        if (x < 0 || y < 0 || x >= N || y >= N || inCity(x, y)) continue;
        const k = K(x, y);
        if (TR[k] === 5) TR[k] = 6;
      }
  }
  // 東側丘陵小樹林
  for (let i = 0; i < 10; i++) {
    const cx = CITY + 2 + rng() * 30,
      cy = Z(60) + rng() * 60,
      r = 1 + rng() * 2;
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        if (x >= 0 && y >= 0 && x < N && y < N && TR[K(x, y)] === 5 && !inCity(x, y) && rng() < 0.8) TR[K(x, y)] = 2;
      }
  }
  // 林港石化工業區（TR 7）：林港東南、近海，儲槽與廠房
  for (let x = Z(84); x <= Z(101); x++)
    for (let y = Z(123); y <= Z(139); y++) {
      const k = K(x, y);
      if (TR[k] === 1 || y > seaEdge(x) - 1) continue;
      if ((x === Z(84) || x === Z(101) || y === Z(123)) && Math.sin(x * 2.1 + y * 1.3) > 0.4) continue;
      TR[k] = 7;
    }
  // 鄉鎮與聚落用地
  for (const t of RTOWN) {
    const [cx, cy] = t.c;
    for (let x = cx - t.r; x <= cx + t.r; x++)
      for (let y = cy - t.r; y <= cy + t.r; y++) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= t.r + 0.3 * Math.sin(x * 3 + y) && TR[K(x, y)] !== 1) TR[K(x, y)] = 0;
      }
  }
}
// 鋪設一格鄉間道路：過河為橋、遇國道成交流道、山區降為產業道路；不降級既有較高等級道路
// g：指定的道路等級（RGK.PROV 等），寫進 RGF 供分級使用；省道進山區不降級（台 27、台 20 可通大型車）
function rset(x, y, c, g) {
  if (x < 0 || y < 0 || x >= N || y >= N || held(x, y)) return false;
  const k = K(x, y),
    r = RD[k];
  if (TR[k] === 1 && !HG[k]) {
    if (c >= 2) {
      RD[k] = 6;
      if (g && (!RGF[k] || g < RGF[k])) RGF[k] = g;
      return true;
    }
    return false;
  }
  if (r === 4) {
    RD[k] = TR[k] === 2 && g !== RGK.PROV ? 5 : c;
    HWL[k] = 1;
    if (g) RGF[k] = g;
    return true;
  } // 穿越平面國道：走地下道
  if (r === 6 || r === 7) return true;
  const v = TR[k] === 2 && g !== RGK.PROV ? 5 : c;
  if (!r || (r === 1 && v > 1) || (r === 5 && v !== 5)) RD[k] = v;
  if (g && (!RGF[k] || g < RGF[k])) RGF[k] = g;
  return true;
}
// 鄉間道路：先規劃大方向（起訖點之間放 1～2 個略為偏移的控制點），再以成本路徑搜尋鋪設：
// 沿用既有道路很便宜（減少重疊與平行路）、緊鄰既有道路但不在路上較貴（避免兩條路並排）、
// 過河很貴（只在必要處架橋）、偏離規劃線有小額成本（鋪出均勻的斜線，畫面上再以斜切轉角平滑）
function rroad(a, b, c, wig, g, name) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    pts = [a],
    nm = L > 40 ? 2 : L > 14 ? 1 : 0,
    px = -(b[1] - a[1]) / (L || 1),
    py = (b[0] - a[0]) / (L || 1);
  for (let i = 1; i <= nm; i++) {
    const f = i / (nm + 1),
      o = (rng() - 0.5) * 2 * L * (wig || 0.12) * 0.9;
    pts.push(
      [Math.round(a[0] + (b[0] - a[0]) * f + px * o), Math.round(a[1] + (b[1] - a[1]) * f + py * o)].map((v) =>
        Math.max(1, Math.min(N - 2, v)),
      ),
    );
  }
  pts.push(b);
  const cells = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = routeAStar(pts[i], pts[i + 1], c, g);
    for (const q of i ? seg.slice(1) : seg) {
      rset(q[0], q[1], c, g);
      cells.push(q);
    }
  }
  if (name) ROUTES.push({ n: name, g, cells });
  return cells;
}
function routeAStar(a, b, c, g) {
  // 一次搜尋途中地圖不變，每格的成本只算一次（NaN＝還沒算）
  const memo = new Float64Array(N * N).fill(NaN),
    fac = facilityCells();
  const costOf = (x, y, k) => {
    const r = RD[k],
      t = TR[k];
    if (t === 4 || fac.has(k) || held(x, y)) return INF;
    if (t === 1 && !HG[k]) {
      if (r) return 0.4;
      if (c < 2) return INF;
      // 開闊海面不鋪路（5×5 內幾乎都是水），窄河道才架橋
      let w = 0;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const xx = x + a,
            yy = y + b;
          if (xx < 0 || yy < 0 || xx >= N || yy >= N || TR[K(xx, yy)] === 1) w++;
        }
      return w >= 20 ? INF : 14;
    }
    if (r === 4) return 3;
    if (r === 7) return 1.2;
    if (r) return 0.35;
    let adj = 0;
    for (let j = 0; j < 4; j++) {
      const xx = x + DIR[j][0],
        yy = y + DIR[j][1];
      if (xx >= 0 && yy >= 0 && xx < N && yy < N && RD[K(xx, yy)]) adj = 1;
    }
    return (
      (t === 2 ? (g === RGK.PROV ? 1.6 : 2.2) : t === 6 ? 3 : t === 0 ? 0.9 : 1) +
      (adj ? 1.6 : 0) +
      (inCity(x, y) ? 0.6 : 0)
    );
  };
  const cost = (x, y, k) => (Number.isNaN(memo[k]) ? (memo[k] = costOf(x, y, k)) : memo[k]);
  const ax = a[0],
    ay = a[1],
    dx = b[0] - ax,
    dy = b[1] - ay,
    dl = Math.hypot(dx, dy) || 1;
  const dev = (x, y) => Math.abs((x - ax) * dy - (y - ay) * dx) / dl;
  const D = new Float32Array(N * N).fill(INF),
    P = new Int32Array(N * N).fill(-1),
    k0 = K(a[0], a[1]),
    k1 = K(b[0], b[1]),
    h = [];
  D[k0] = 0;
  hpush(h, k0, 0);
  while (h.length) {
    hpop(h);
    const k = _hpK;
    if (k === k1) break;
    const d = D[k],
      x = (k / N) | 0,
      y = k % N;
    if (_hpD > d + Math.abs(b[0] - x) * 0.35 + Math.abs(b[1] - y) * 0.35 + 1e-3) continue;
    for (let j = 0; j < 4; j++) {
      const nx = x + DIR[j][0],
        ny = y + DIR[j][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = K(nx, ny),
        cc = nk === k1 ? 0.35 : cost(nx, ny, nk);
      if (cc === INF) continue;
      const nd = Math.fround(d + cc + dev(nx, ny) * 0.06);
      if (nd < D[nk]) {
        D[nk] = nd;
        P[nk] = k;
        hpush(h, nk, nd + Math.abs(b[0] - nx) * 0.35 + Math.abs(b[1] - ny) * 0.35);
      }
    }
  }
  if (P[k1] < 0 && k1 !== k0) return [a, b];
  const out = [];
  for (let k = k1; k >= 0; k = P[k]) {
    out.push([(k / N) | 0, k % N]);
    if (k === k0) break;
  }
  return out.reverse();
}
// 市區接線點：從市區邊緣附近找最接近 (x,y) 的既有幹道格（郊區的次要道路可能沒有通到邊緣）
function cityEntry(x, y) {
  let best = null,
    bd = 1e9;
  for (let a = Math.max(OX, x - 14); a <= Math.min(OX + CITY - 1, x + 14); a++)
    for (let b = Math.max(OY, y - 14); b <= Math.min(OY + CITY - 1, y + 14); b++) {
      const r = RD[K(a, b)];
      if (!r || r === 1 || r === 4 || r === 5 || r === 7 || HG[K(a, b)]) continue;
      const d = Math.hypot(a - x, b - y) - (r === 3 ? 2 : 0);
      if (d < bd) {
        bd = d;
        best = [a, b];
      }
    }
  return best || [Math.min(CITY - 1, x), Math.min(CITY - 1, y)];
}
function ruralRoads() {
  const T = {};
  for (const t of RTOWN) T[t.n] = t.c;
  // 鄉鎮街道：中心十字主街（筆直，分隊停靠）＋幾條歪斜的巷道
  for (const t of RTOWN) {
    const [cx, cy] = t.c;
    for (let d = -t.r - 1; d <= t.r + 1; d++) {
      rset(cx + d, cy, 2, RGK.TWN);
      rset(cx, cy + d, 2, RGK.TWN);
    }
    for (let i = 0; i < Math.max(2, t.r - 1); i++) {
      let x = cx + Math.round((rng() - 0.5) * t.r * 1.6),
        y = cy + Math.round((rng() - 0.5) * t.r * 1.6),
        hz = rng() < 0.5;
      for (let s = 0; s < 3 + rng() * 4; s++) {
        if (Math.hypot(x - cx, y - cy) > t.r + 1) break;
        // 小巷不貼著既有道路平行走（相鄰道路超過一格就停）
        let nb = 0;
        for (let j = 0; j < 4; j++) if (cls(x + DIR[j][0], y + DIR[j][1])) nb++;
        if (s > 0 && nb > 1 && !RD[K(x, y)]) break;
        rset(x, y, 1, RGK.PATH);
        if (rng() < 0.25) hz = !hz;
        if (hz) x += rng() < 0.85 ? 1 : -1;
        else y += rng() < 0.85 ? 1 : -1;
      }
    }
  }
  // 工業區道路：大街廓棋盤（每 4 格一條），再接到林港市區
  for (let x = Z(84); x <= Z(101); x++)
    for (let y = Z(123); y <= Z(139); y++) {
      const k = K(x, y);
      if (TR[k] !== 7) continue;
      if ((x - Z(84)) % 5 === 0 || (y - Z(123)) % 4 === 0) {
        RD[k] = 2;
        RGF[k] = RGK.TWN;
      }
    }
  rroad(T['林港'], [Z(86), Z(127)], 2, 0.05, RGK.TWN, '工業一路');
  // 省道與縣道：市區邊緣接到各鄉鎮，再串連鄉鎮
  const edgeY = (y) => RR.reduce((b, v) => (Math.abs(v - y) < Math.abs(b - y) ? v : b), RR[0]);
  const edgeX = (x) => RC.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), RC[0]);
  rroad([FYE, FY], T['旗峰'], 3, 0.08, RGK.PROV); // 國道十號端點接旗峰
  rroad(cityEntry(CITY - 1, edgeY(Z(74))), T['旗峰'], 3, 0.12, RGK.PROV, '台3'); // 台 3
  rroad(T['旗峰'], T['美里'], 3, 0.12, RGK.CNTY, '縣184'); // 旗美公路
  rroad(T['旗峰'], T['大榕'], 3, 0.12, RGK.PROV, '台21'); // 台 21
  rroad(cityEntry(CITY - 1, edgeY(Z(92))), T['大榕'], 3, 0.12, RGK.PROV, '台29'); // 鳳岡—大榕
  rroad(cityEntry(edgeX(Z(58)), CITY - 1), T['林港'], 3, 0.12, RGK.PROV, '台17'); // 台 17 沿海
  rroad(cityEntry(edgeX(Z(92)), CITY - 1), T['林港'], 2, 0.12, RGK.CNTY, '縣188'); // 大埕—林港
  rroad(T['林港'], T['大榕'], 2, 0.18, RGK.CNTY, '縣186'); // 沿港屏溪的縣道
  rroad(cityEntry(CITY - 1, CITY - 1), [Z(100), Z(112)], 2, 0.2, RGK.TWN);
  // 南港都（小澳、大埕、林港）稍微加密：市區南緣往海邊的鄉道與沿海道路
  rroad(cityEntry(edgeX(Z(40)), CITY - 1), [Z(44), Z(133)], 2, 0.2, RGK.TWN, '港25');
  rroad(cityEntry(edgeX(Z(72)), CITY - 1), [Z(70), Z(134)], 2, 0.2, RGK.TWN, '港26');
  rroad([Z(44), Z(133)], [Z(70), Z(134)], 2, 0.15, RGK.TWN, '沿海路');
  rroad([Z(70), Z(134)], T['林港'], 2, 0.12, RGK.TWN);
  rroad(cityEntry(edgeX(Z(100)), CITY - 1), [Z(108), Z(126)], 2, 0.2, RGK.TWN);
  rroad(T['旗峰'], [Z(156), Z(104)], 2, 0.2, RGK.TWN, '港30'); // 旗峰往東南到溪岸平原
  rroad(T['大榕'], [Z(166), Z(120)], 2, 0.2, RGK.TWN, '港37'); // 大榕往東南的鄉道
  rroad(T['美里'], [Z(150), Z(72)], 2, 0.2, RGK.TWN);
  // 溪岸平原（大榕以東）：省道往東過港屏溪到南屏，另有一條沿溪縣道
  rroad(T['大榕'], [Z(176), Z(108)], 3, 0.1, RGK.PROV, '台22');
  rroad([Z(176), Z(108)], [N - 1 - SHX, Z(109)], 3, 0.02, RGK.PROV, '台22');
  rroad([Z(166), Z(120)], [Z(172), Z(86)], 2, 0.15, RGK.CNTY, '縣181');
  // 東側山區鄉鎮：杉嶺、甲嵐沿台 21，茂谷由六溪進出
  rroad(T['旗峰'], T['杉嶺'], 3, 0.12, RGK.PROV, '台21');
  rroad(T['杉嶺'], T['甲嵐'], 3, 0.18, RGK.PROV, '台21');
  rroad(T['甲嵐'], [Z(158), Z(0)], 5, 0.25, RGK.IND);
  rroad(T['甲嵐'], T['六溪'], 5, 0.25, RGK.IND, '台20');
  rroad(T['六溪'], T['茂谷'], 5, 0.22, RGK.IND, '港132');
  rroad(T['茂谷'], [Z(172), Z(86)], 5, 0.2, RGK.IND);
  rroad(T['杉嶺'], T['美里'], 5, 0.22, RGK.IND, '港28');
  // 山區道路只有少數幾條：美里往六溪為省道（台 27，可通大型車），其餘為產業道路
  rroad(T['美里'], T['六溪'], 3, 0.22, RGK.PROV, '台27');
  rroad(T['六溪'], [Z(136), Z(2)], 5, 0.25, RGK.IND, '台20');
  // 市區東北山林：從市區邊緣兩條產業道路進山，接到台 20 與美里，不留死路
  rroad(cityEntry(Z(86), Z(30)), T['六溪'], 5, 0.2, RGK.IND, '港36');
  rroad(cityEntry(Z(96), Z(12)), [Z(118), Z(14)], 5, 0.2, RGK.IND);
  rroad([Z(118), Z(14)], T['美里'], 5, 0.2, RGK.IND);
  // 農路：從鄉間道路分岔出去的短路，會轉彎、有些是死路
  const seeds = [];
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) if (!inCity(x, y) && RD[K(x, y)] >= 2 && RD[K(x, y)] <= 3) seeds.push([x, y]);
  for (let i = 0; i < 120 && seeds.length; i++) {
    let [x, y] = seeds[Math.floor(rng() * seeds.length)],
      d = Math.floor(rng() * 4);
    const len = 3 + Math.floor(rng() * 9);
    for (let s = 0; s < len; s++) {
      if (rng() < 0.22) d = (d + (rng() < 0.5 ? 1 : 3)) % 4;
      const nx = x + DIR[d][0],
        ny = y + DIR[d][1];
      if (nx < 1 || ny < 1 || nx >= N - 1 || ny >= N - 1 || inCity(nx, ny) || held(nx, ny)) break;
      const k = K(nx, ny);
      if (TR[k] === 1 || TR[k] === 2 || RD[k] === 4 || RD[k] === 7) break;
      x = nx;
      y = ny;
      if (!RD[k]) {
        RD[k] = 1;
        RGF[k] = RGK.IND;
      }
    }
  }
  expressway88();
  // 郊區帶狀聚落：緊鄰市區的鄉間道路兩旁蓋滿透天與鐵皮工廠
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      if (inCity(x, y) || !isSub(x, y)) continue;
      const k = K(x, y);
      if (RD[k] || TR[k] !== 5) continue;
      let near = false;
      for (let j = 0; j < 4; j++) {
        const r = cls(x + DIR[j][0], y + DIR[j][1]);
        if (r >= 2 && r <= 3) near = true;
      }
      const d = Math.max(x - CITY + 1, y - CITY + 1);
      if (near && rng() < 0.75 - d * 0.06) TR[k] = 0;
    }
  // 散村：農路旁幾戶人家
  for (let i = 0; i < 40; i++) {
    const x = 1 + Math.floor(rng() * (N - 2)),
      y = 1 + Math.floor(rng() * (N - 2)),
      k = K(x, y);
    if (inCity(x, y) || RD[k] || TR[k] !== 5) continue;
    let near = false;
    for (let j = 0; j < 4; j++) if (cls(x + DIR[j][0], y + DIR[j][1])) near = true;
    if (!near) continue;
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++) {
        const kk = K(Math.min(N - 1, x + a), Math.min(N - 1, y + b));
        if (!RD[kk] && TR[kk] === 5) TR[kk] = 0;
      }
  }
}
