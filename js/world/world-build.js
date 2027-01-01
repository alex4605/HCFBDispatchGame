// 建城：一開局把地形、道路、分隊與醫院一步步蓋出來；buildSteps() 是總流程，每一步一個函式
// 順序不能調換：模擬亂數依序取用，換了順序同一種子會變成另一張圖
'use strict';
/** 建城總流程；yield 的 [階段, 說明] 給載入畫面用，只是停下來的地方，不影響結果 @returns {Generator<[string, string], void>} */
function* buildSteps() {
  yield ['city', '海岸、河川與山林'];
  buildReset();
  buildSea();
  buildHills();
  yield ['city', '港區、機場與市區街道'];
  buildPortLand();
  buildSuburbFarms();
  buildStreets();
  buildHolds();
  buildAirportRing();
  buildBridges();
  sprawl();
  buildIslandRoads();
  buildHarbourTunnel();
  yield ['city', '國道與工業區'];
  buildFreeways();
  buildAlleys();
  buildIndustryBlocks();
  yield ['city', '鄉間與山區道路'];
  ruralRoads();
  buildGulingTrail();
  pruneIslands();
  yield ['city', '消防分隊與醫院'];
  placeStations();
  placeHospitals();
  spreadStations();
  placeHqAnnex();
  const { places, prot } = clearSites();
  yield ['city', '巷弄與聯外道路'];
  thinStreets(prot);
  for (let k = 0; k < N * N; k++) SH[k] = rng();
  linkSites(places);
  pruneIslands();
  // 整體位移，補上北側郊區鄉間與西側海面，再設置北側分隊
  yield ['city', '北側郊區與鄉鎮'];
  shiftWorld(SHX, SHY);
  extendNorth();
  HNEAR.forEach((h, i) => {
    if (h.north) hospPlace(h, HNAME.length + i);
  });
  for (const h of HOSP) for (const q of h.cells) TR[K(q[0], q[1])] = 0;
  pruneIslands();
  yield ['city', '檢查路網'];
  relinkSites();
  roadTidy();
  roadGrades();
  indexLayers();
  ruralDetail();
  yield ['city', '機關、場所與隧道'];
  placeSchool();
  placeLandmarks();
  buildTunnels();
  spawnCands();
  buildMedians();
}

/** 清掉上一局的地圖資料 */
function buildReset() {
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
  TUN = [];
  TUNNELS = [];
  MTNS.clear();
  RESV = null;
}

/** 海面、河道、東北山林與鄉間地形 */
function buildSea() {
  // 海面：本島西岸以西都是海，旗洲另外是一座島
  for (let y = 0; y < N; y++)
    for (let x = 0; x < swCoast(y); x++) if (!inIsle(x, y) && !inMid(x, y) && !inPier(x, y)) TR[K(x, y)] = 1;
  RIVS.clear();
  rivCut(0, 0);
  // 山林：東北大片
  const mt = [
    [40, -6],
    [44, -1],
    [48, 6],
    [52, 13],
    [56, 19],
    [60, 22.5],
    [64, 23.5],
  ];
  for (let x = Math.round(40 * MF); x < CITY; x++)
    for (let y = 0; y < coLerp(mt, x) + 3 * Math.sin(x / 5) + 1.5 * Math.sin(x / 2.1); y++)
      if (TR[K(x, y)] !== 1) TR[K(x, y)] = 2;
  ruralTerrain();
  for (let x = 0; x < 40; x++) for (let y = CITY; y < N; y++) if (inIsle(x, y)) TR[K(x, y)] = 0;
  hillBelt();
}

/** 南側長條丘陵與鼓嶺山 */
function buildHills() {
  // 南側丘陵
  // 小澳南邊的長條丘陵：由機場南側往南延伸，和海岸平行
  {
    const RDG = [
      [63.8, 35],
      [70, 33],
      [77, 30.5],
      [84, 29.5],
      [90, 30],
    ];
    for (let y = Math.round(63.8 * MF); y < 88 * MF; y++)
      for (let x = Math.round(20 * MF); x < 42 * MF; x++) {
        const v = y / MF,
          w =
            2.5 * MF * Math.min(1, Math.sqrt(Math.min(v - 63.6, 88 - v) / 4)) +
            1.3 * Math.sin(y / 4.3) +
            0.7 * Math.sin(y / 1.9 + x);
        if (Math.abs(x - coLerp(RDG, y)) < w && (TR[K(x, y)] === 0 || TR[K(x, y)] === 5)) TR[K(x, y)] = 2;
      }
  }
  // 鼓嶺山：夾在海軍基地與戀河出海口之間的臨海獨立山
  for (let x = 0; x < 11 * MF; x++)
    for (let y = Math.round(21 * MF); y < 40 * MF; y++)
      if (
        Math.hypot((x - 4.6 * MF - 0.1 * (y - 30 * MF)) / 3.7, (y - 30 * MF) / 7.4) +
          0.12 * Math.sin(x * 0.8 + y * 0.5) <
          MF &&
        TR[K(x, y)] !== 1
      )
        TR[K(x, y)] = 2;
}

/** 港區碼頭與機場用地 */
function buildPortLand() {
  // 港區：中島整座都是大碼頭，本島沿內港一整排，旗洲內側南段是造船廠
  for (let y = Math.round(37 * MF); y < 86 * MF; y++) {
    const w = y > 58 * MF && y < 66 * MF ? 9 : y > 77 * MF && y < 80.2 * MF ? 6 : y > 73 * MF ? 3 : 4;
    for (let x = 0; x < swCoast(y) + w; x++) {
      const k = K(x, y);
      if (inHold(x, y)) continue;
      if (TR[k] !== 0 && TR[k] !== 5) continue;
      if (inIsle(x, y)) {
        if (y > 60 * MF && x > coLerp(CO_ISL, y) + 1) TR[k] = 3;
      } else TR[k] = 3;
    }
  }
  // 機場：東南跑道與停機坪（東西向長方形）
  for (let x = APX; x < APX + APW; x++) for (let y = APY; y < APY + APH; y++) TR[K(x, y)] = 4;
}

/** 郊區外圍成片農地 */
function buildSuburbFarms() {
  // 郊區：市區外圍零星農地（以 4×4 區塊決定，成片）
  for (let x = 0; x < CITY; x++)
    for (let y = 0; y < CITY; y++) {
      const k = K(x, y);
      if (!isSub(x, y) || TR[k]) continue;
      // 越往外圍農地越多，邊界用平滑起伏，不切成方塊
      const e = Math.max(x - SUBX, y - SUBY) / 26,
        b = Math.sin(x / 3.3 + 1.7 * Math.sin(y / 6.1)) + Math.sin(y / 2.9 + 1.3 * Math.sin(x / 5.3));
      if (b > 1.45 - 0.75 * e) TR[k] = 5;
    }
  for (let x = 0; x < CITY; x++) for (let y = 0; y < CITY; y++) if (inIsle(x, y) && TR[K(x, y)] === 5) TR[K(x, y)] = 0;
}

/** 市區棋盤道路與工業區用地 */
function buildStreets() {
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const k = K(x, y);
    if (TR[k] === 1 || inHold(x, y)) return; // 水域與大型設施保留地不鋪路
    RD[k] = TR[k] === 2 ? 5 : c;
  }; // 山林一律降為產業道路
  // 山林裡只保留少數棋盤道路（每 4 條留 1 條），其餘不鋪
  // 郊區街廓較大：次要道路只留每 4 條 1 條；山林裡不鋪棋盤道路（另以幾條蜿蜒道路進山）
  const keep = (i, x, y) =>
    (i % 2 === 1 || zoneAt(x, y) < 0) && TR[K(x, y)] !== 2 && (!isSub(x, y) || i % 2 === 1 || i % 4 === 0);
  for (let i = 0; i < RC.length; i++)
    for (let y = 0; y < CITY; y++) if (keep(i, RC[i], y)) set(RC[i], y, i % 2 ? 3 : 2);
  for (let i = 0; i < RR.length; i++)
    for (let x = 0; x < CITY; x++) if (keep(i, x, RR[i])) set(x, RR[i], i % 2 ? 3 : 2);
  hillCover();
  for (let x = 0; x < CITY; x++)
    for (let y = 0; y < CITY; y++) {
      const k = K(x, y);
      if (zoneAt(x, y) >= 0 && TR[k] !== 1 && TR[k] !== 4) {
        TR[k] = 7;
        HILL[k] = 0;
        if (RD[k] === 5) RD[k] = 2;
      }
    }
}

/** 大型設施保留地與鳳岡山 */
function buildHolds() {
  for (const [x0, y0, w, h, ring] of HOLDS) {
    if (y0 < 0) continue;
    for (let x = Math.max(0, x0); x < x0 + w; x++)
      for (let y = y0; y < y0 + h; y++) if (TR[K(x, y)] !== 1) TR[K(x, y)] = 0;
    if (ring)
      for (let x = x0 - 1; x <= x0 + w; x++)
        for (let y = y0 - 1; y <= y0 + h; y++)
          if (x >= 0 && !inHold(x, y) && TR[K(x, y)] !== 1) RD[K(x, y)] = RD[K(x, y)] || 2;
  }
  // 鳳岡山：陸軍官校右邊的小山（保留地整平之後才堆）
  {
    const [hx, hy, hw, hh] = HOLD.fghill;
    for (let i = 0; i < hw; i++) for (let j = 0; j < hh; j++) if (fgHillAt(i, j)) TR[K(hx + i, hy + j)] = 2;
    for (let i = 0; i < hw; i++) RD[K(hx + i, hy + hh)] = RD[K(hx + i, hy + hh)] || 2; // 南側山腳的路，接上官校的環路
  }
}

/** 機場環場道路 */
function buildAirportRing() {
  // 機場：場內不鋪路，外圍一圈環場道路，西側航廈有連外道路
  {
    const ax0 = APX,
      ax1 = APX + APW - 1,
      ay0 = APY,
      ay1 = APY + APH - 1;
    AP = { x0: ax0, x1: ax1, y0: ay0, y1: ay1 };
    for (let x = ax0; x <= ax1; x++) for (let y = ay0; y <= ay1; y++) RD[K(x, y)] = 0;
    for (let x = ax0 - 1; x <= ax1 + 1; x++)
      for (const y of [ay0 - 1, ay1 + 1]) if (TR[K(x, y)] !== 1) RD[K(x, y)] = RD[K(x, y)] || 2;
    for (let y = ay0 - 1; y <= ay1 + 1; y++)
      for (const x of [ax0 - 1, ax1 + 1]) if (x < CITY && TR[K(x, y)] !== 1) RD[K(x, y)] = RD[K(x, y)] || 2;
    airportLayout();
  }
}

/** 跨河橋樑 */
function buildBridges() {
  // 橋樑：部分幹道跨河；只跨窄水道（連續水面 5 格以內、兩岸都是陸地），不往海裡鋪
  const ISL = new Set();
  for (let x = 0; x < CITY; x++)
    for (let y = 0; y < CITY; y++) if (inIsle(x, y) || (inMid(x, y) && y < 58 * MF)) ISL.add(K(x, y));
  const bridge = (cells) => {
    let i = 0;
    while (i < cells.length) {
      if (TR[cells[i]] !== 1) {
        i++;
        continue;
      }
      let j = i;
      while (j < cells.length && TR[cells[j]] === 1) j++;
      const isl = (k) => ISL.has(k);
      if (i > 0 && j < cells.length && j - i <= 8 && !isl(cells[i - 1]) && !isl(cells[j]))
        for (let q = i; q < j; q++) RD[cells[q]] = 6;
      i = j;
    }
  };
  for (let i2 = 1; i2 < RR.length; i2 += 2) {
    const y = RR[i2],
      a = [];
    for (let x = 0; x < CITY; x++) a.push(K(x, y));
    bridge(a);
  }
  for (let i2 = 3; i2 < RC.length; i2 += 2) {
    const x = RC[i2],
      a = [];
    for (let y = 0; y < CITY; y++) a.push(K(x, y));
    bridge(a);
  }
}

/** 旗洲與中島的縱貫道路 */
function buildIslandRoads() {
  // 旗洲主街、中島港區道路：縱貫全島
  for (const [ln, a, b] of /** @type {[number[][], number, number][]} */ ([
    [CO_ISL, 36.6, 73.6],
    [CO_MID, 48.6, 62],
  ])) {
    const y0 = Math.round(a * MF),
      y1 = Math.round(b * MF);
    let p = Math.round(coLerp(ln, y0));
    for (let y = y0; y <= y1; y++) {
      const c = Math.round(coLerp(ln, y));
      for (let u = p; ; u += Math.sign(c - u)) {
        if (TR[K(u, y)] !== 1) RD[K(u, y)] = 3;
        if (u === c) break;
      }
      p = c;
    }
  }
}

/** 過港隧道與外港道路 */
function buildHarbourTunnel() {
  // 過港隧道：旗洲南端到本島碼頭，唯一的陸路
  {
    const y = Math.round(70.5 * MF);
    let x = Math.round(coLerp(CO_ISL, y));
    while (TR[K(x, y)] !== 1) RD[K(x++, y)] = 3;
    for (; TR[K(x, y)] === 1; x++) {
      RD[K(x, y)] = 6;
      TUN.push([x, y]);
    }
    for (let i = 0; i < 7; i++) RD[K(x + i, y)] = 3;
    rroad([x + 6, y], cityEntry(Math.round(19 * MF), CITY - 1), 3, 0.1, RGK.CNTY, '過港路');
    // 外港：碼頭主路、沿海往發電廠再到林港
    const py = Math.round(78.6 * MF),
      e = [Math.round(16 * MF), py],
      pw = [HOLD.power[0] + HOLD.power[2], HOLD.power[1] - 1];
    for (let i = Math.round(9.6 * MF); i <= e[0]; i++) if (TR[K(i, py)] !== 1) RD[K(i, py)] = 2;
    rroad([x + 6, y], e, 3, 0.05, RGK.CNTY, '外港路');
    rroad(e, pw, 3, 0.05, RGK.CNTY, '外港路');
    rroad(pw, [Z(44), Z(133)], 2, 0.1, RGK.TWN, '沿海路');
  }
}

/** 國道一號、國道十號與匝道 */
function buildFreeways() {
  // 國道：南北 + 東西，交會處互通
  const yEnd = RR.reduce((b, v) => (Math.abs(v - 52.5 * MF) < Math.abs(b - 52.5 * MF) ? v : b), RR[0]);
  const c1 = layBend(HW1, 0, yEnd, true, RGK.HWE);
  FYE = RTOWN[0].c[0] - 3;
  const c10 = layBend(HW10, Math.round(10 * MF), FYE, false, (x, y) =>
    inCity(x, y) && !isSub(x, y) ? RGK.HWE : RGK.HWG,
  );
  FY = bend(HW10, FYE);
  RD[K(FYE, FY)] = 7;
  HWL[K(FYE, FY)] = 0;
  ROUTES.push({ n: '國1', g: RGK.HWE, cells: c1 }, { n: '國10', g: RGK.HWE, cells: c10 });
  const ramp = (x, y, vert) => {
    const k = K(x, y);
    if (TR[k] === 1) return;
    RD[k] = 7;
    HWL[k] = 0;
    for (const d of [-1, 1]) {
      const q = vert ? K(x + d, y) : K(x, y + d);
      if (!RD[q] && TR[q] !== 1) RD[q] = 2;
    }
  };
  const flat = (L, pts, u) =>
    L.filter((v) => bendFlat(pts, v)).reduce((b, v) => (Math.abs(v - u * MF) < Math.abs(b - u * MF) ? v : b), -999);
  for (const u of [3, 11, 28, 35, 42, 47]) {
    const y = flat(RR, HW1, u);
    if (y >= 0 && y < yEnd) ramp(bend(HW1, y), y, true);
  }
  ramp(bend(HW1, yEnd), yEnd, true);
  for (const u of [10.5, 17, 31, 48, 59]) {
    const x = flat(RC, HW10, u);
    if (x >= 10 * MF) ramp(x, bend(HW10, x), false);
  }
  // 國一與國十系統交流道
  {
    const s1 = new Set(c1.map((q) => K(q[0], q[1]))),
      q = c10.find((c) => s1.has(K(c[0], c[1])));
    if (q) {
      RD[K(q[0], q[1])] = 7;
      HWL[K(q[0], q[1])] = 0;
    }
  }
}

/** 巷弄 */
function buildAlleys() {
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
      if (
        TR[kk] === 1 ||
        TR[kk] === 7 ||
        inHold(x, y) ||
        RD[kk] === 4 ||
        RD[kk] === 7 ||
        HG[kk] ||
        (isSub(x, y) && rng() < 0.75)
      )
        break;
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
      if (TR[kk] === 1 || inHold(xx, yy) || RD[kk] === 4 || RD[kk] === 7 || HG[kk]) break;
      if (!RD[kk]) RD[kk] = 1;
    }
  }
}

/** 工業區拆掉部分巷道，形成大街廓 */
function buildIndustryBlocks() {
  // 工業區：拆掉部分巷道形成大街廓
  for (let x = Math.round(30 * MF); x < Math.round(42 * MF); x++)
    for (let y = Math.round(50 * MF); y < Math.round(58 * MF); y++) {
      const kk = K(x, y);
      if (TR[kk] !== 4 && (RD[kk] === 1 || (RD[kk] === 2 && rng() < 0.35))) RD[kk] = 0;
    }
}

/** 鼓嶺山登山路 */
function buildGulingTrail() {
  // 鼓嶺山登山路：山腳兩頭各接市區道路，中間繞過山腰
  {
    const P = [
      [9.5, 25],
      [5.6, 25.5],
      [4, 29.5],
      [6, 34],
      [10, 35.5],
    ].map((q) => [Math.round(q[0] * MF), Math.round(q[1] * MF)]);
    P[0] = cityEntry(P[0][0], P[0][1]);
    P[4] = cityEntry(P[4][0], P[4][1]);
    for (let i = 0; i < 4; i++) for (const q of routeAStar(P[i], P[i + 1], 5, RGK.IND)) rset(q[0], q[1], 5, RGK.IND);
  }
}

/** 各分隊的位置 */
function placeStations() {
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
}

/** 市區各醫院的位置 */
function placeHospitals() {
  HOSP = HNAME.map((n, i) => {
    // 醫院量體夾在兩條棋盤道路之間，不壓到下一條路
    let ci = Math.min(RC.length - 2, HIDX[i][0]);
    const ri = Math.min(RR.length - 2, HIDX[i][1]);
    const wetB = (c) => {
      for (let x = RC[c]; x <= RC[c + 1]; x++)
        for (let y = RR[ri]; y <= RR[ri + 1]; y++)
          if (TR[K(x, y)] === 1 || TR[K(x, y)] === 4 || HG[K(x, y)] || held(x, y)) return true;
      return false;
    };
    while (wetB(ci) && ci < RC.length - 3) ci++;
    const px = RC[ci] + 1,
      py = RR[ri] + 1,
      w = Math.max(1, Math.min(HSIZE[i][0], RC[ci + 1] - px)),
      h2 = Math.max(1, Math.min(HSIZE[i][1], RR[ri + 1] - py)),
      cells = [];
    for (let a = 0; a < w; a++)
      for (let b = 0; b < h2; b++) if (px + a < N - 1 && py + b < N - 1) cells.push([px + a, py + b]);
    return { n, p: [px, py], w, h: h2, cells };
  });
  for (const h of HNEAR) if (!h.north) hospPlace(h);
}

/** 成德分隊（局本部）佔兩格 */
function placeHqAnnex() {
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
}

/** 整平分隊與醫院用地，門口的路列為不可拆 @returns {{ places: any[], prot: Uint8Array }} */
function clearSites() {
  const places = SPOT.filter((s) => s.p).concat(HOSP);
  const prot = new Uint8Array(N * N);
  for (const s of places) {
    if (!s.cells) while (TR[K(s.p[0], s.p[1])] === 1 || HG[K(s.p[0], s.p[1])]) s.p[0] += 1;
    const list = s.cells || [s.p];
    for (const q of list) {
      const k = K(q[0], q[1]);
      TR[k] = 0;
      RD[k] = 0;
    }
    // 替機關留的地沒有車要進出，門口的路照原本的規則，同一種子的道路與消防栓才不會變
    if (/** @type {any} */ (s).annex) continue;
    for (const q of list)
      for (let i = 0; i < 4; i++) {
        const x = q[0] + DIR[i][0],
          y = q[1] + DIR[i][1];
        if (list.some((z) => z[0] === x && z[1] === y)) continue;
        if (cls(x, y)) prot[K(x, y)] = 1;
      }
  }
  return { places, prot };
}

/** 隨機拆除路段製造繞路，保持全網連通 @param {Uint8Array} prot 不可拆的路 */
function thinStreets(prot) {
  const whole = oneComponent();
  for (let i = 0; i < Math.round(260 * MF * MF); i++) {
    const x = 1 + Math.floor(rng() * (CITY - 2)),
      y = 1 + Math.floor(rng() * (CITY - 2)),
      k = K(x, y),
      c = RD[k];
    if (!c || c >= 3 || prot[k] || HG[k] || TR[k] === 4) continue; // 只拆巷弄與一般道路：幹道（3）不拆，大條馬路不會被截斷；機場內的滑行道與聯絡道不拆
    RD[k] = 0;
    if (!whole || !linkedWithout(k, c)) RD[k] = c;
  }
}

/** 替每處廳舍找門口接的路，沒有就開一條 @param {any[]} places */
function linkSites(places) {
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
}

/** 整體位移後，接線點被清掉的重找 */
function relinkSites() {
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
}
