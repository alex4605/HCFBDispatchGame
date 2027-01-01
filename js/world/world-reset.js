// 世界重置、路名查詢與分隊位置分布
'use strict';

// 開新局：重設亂數種子後重建地圖與編制（同一種子＝同一張地圖與消防栓分布，供存檔重建使用）
// 第一次呼叫沿用網址或載入時的種子；之後「重新開始」未指定種子時另取新種子
let RESET_N = 0;
function reset(seed) {
  const it = resetSteps(seed);
  while (!it.next().done);
}
/** reset 的各個步驟；開機時逐步執行，讓載入畫面顯示進度 @param {number} [seed] @returns {Generator<[string, string], void>} */
function* resetSteps(seed) {
  radioResetDispatch();
  opinionReset();
  const first = !RESET_N++,
    sd = rngSeed(seed !== undefined ? seed : first ? RNG_SEED : rngFresh());
  yield* buildSteps();
  S = /** @type {GameState} */ (
    /** @type {any} */ ({
      seed: sd,
      day: 1,
      t: 0,
      money: ECON.startMoney,
      rep: 100,
      score: 0,
      solved: 0,
      units: [],
      inc: [],
      duties: [],
      spawn: 10,
      dspawn: 90,
      nst: NST0,
      over: false,
      hyd: [],
      tp: SPOT.map((s) => s.tp),
      donations: [],
      donDone: [],
      crashLog: [],
      budgetLog: [],
      crashCd: 120,
      donT: 105,
      cc: { disp: 1, nurse: 0, dispOn: 1, nurseOn: 1, t: 0 },
      gear: hqGearDefaults(),
    })
  );
  civEnsure();
  yield ['fleet', '消防栓與水源'];
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y);
      if (
        RD[k] &&
        RD[k] < 4 &&
        (TR[k] === 7
          ? rng() < 0.14
          : !TR[k] && (inCity(x, y) ? (RC.indexOf(x) >= 0 || RR.indexOf(y) >= 0) && rng() < 0.085 : rng() < 0.05))
      )
        S.hyd.push([x, y]);
    }
  // 農地工廠蓋在田裡，附近沒有拉過消防水管
  S.hyd = S.hyd.filter((h) => !LMK.some((m) => m.hid && Math.abs(m.p[0] - h[0]) + Math.abs(m.p[1] - h[1]) <= 5));
  // 消防訓練中心、警訓中心與機場內部消防栓
  if (SCHOOL && !S.hyd.some((h) => h[0] === SCHOOL.x[0] && h[1] === SCHOOL.x[1])) S.hyd.push(SCHOOL.x.slice());
  if (POL_TC && POL_TC.x && !S.hyd.some((h) => h[0] === POL_TC.x[0] && h[1] === POL_TC.x[1]))
    S.hyd.push(POL_TC.x.slice());
  if (MTN_TC && MTN_TC.x && !S.hyd.some((h) => h[0] === MTN_TC.x[0] && h[1] === MTN_TC.x[1]))
    S.hyd.push(MTN_TC.x.slice());
  airportHydrants();
  hydrantFill();
  yield ['fleet', '各分隊車輛與人員'];
  const roster = [
    [0, '11', '16', '71', '71', '99'],
    [1, '11', '16', '71', '99'],
    [2, '11', '11', '16', '31', '21', '41', '61', '91', '91', '71', '75', '警'],
    [3, '11', '11', '11', '57', '61', '91', '91', '71', '警'],
    [4, '11', '11', '16', '61', '91', '91', '71', '警'],
    [5, '11', '11', '16', '51', '91', '91', '41', '警'],
    [6, '11', '11', '16', '21', '91', '91', '61', '警'],
    [7, '11', '11', '16', '艇', '71', '91', '91', '警'],
    [8, '16', '11', '11', '艇', '57', '91', '91', '警'],
    [9, '11', '11', '16', '41', '91', '91', '71', '警'],
    [10, '11', '16', '61', '91', '71', '43', '警'],
    [11, '11', '16', '61', '91', '91', '警'],
    [12, '機', '機', '機', '機', '機', '71', '91', '警'],
    [13, '11', '11', '16', '91', '71', '41', '41', '指', '警', '警', '警', '警'],
    // 港務消防隊：港區化學品碼頭與貨櫃場，配化學車、泡沫車與水庫車（save.js 舊存檔補車共用）
    ...PORT_ROSTER.map((r) => [r[0], ...r[1]]),
  ];
  roster.forEach((r) => {
    const si = r[0];
    for (let i = 1; i < r.length; i++) addU(si, r[i]);
  });
  for (const u of S.units)
    if (CAFS_CS.includes(u.cs)) {
      u.cafs = 1;
      if (vehSupports(u.code)) vehInitUnit(u, false, true);
    }
  // 局本部（與成德分隊同一廳舍辦公）：局本部41、42 與局本部行動指揮車；特一、特二各有行動指揮車
  {
    const hq = SNAME.indexOf('成德');
    let n41 = 41;
    for (const u of S.units)
      if (u.si === hq && (u.code === '41' || u.code === '指')) {
        u.hq = 1;
        u.cs = u.code === '指' ? '局本部指' : '局本部' + n41++;
      }
    // 局本部配屬 3 輛警備車（廂型、轎車、休旅各一），成德分隊自有 1 輛
    const pw = S.units.filter((u) => u.si === hq && u.code === '警');
    pw.slice(1).forEach((u, i) => {
      u.hq = 1;
      u.cs = '局本部警' + (i + 1);
      u.pv = PV_KEYS[i];
    });
  }
  for (const n of ['特一', '特二']) {
    addU(SNAME.indexOf(n), '指');
    S.units[S.units.length - 1].cs = n + '指';
  }
  mcvBrigades();
  S.ix = null;
  reindex();
  sel = selU = null;
  paused = false;
  setSimSpeed(1);
  speedWatchReset();
  spdSync();
  zoom = 2;
  flyWait = null;
  TRAIN.inc = null;
  TRAIN.lv = 0;
  TAC.open = false;
  TAC.id = null;
  cam = { x: (SPOT[0].p[0] + 0.5) * cell() - cw / 2, y: (SPOT[0].p[1] + 0.5) * cell() - ch / 2 };
  clamp();
  registerAcctState(() => S);
  registerOpinionHost({
    getS: () => S,
    getKIND: () => KIND,
    getSPOT: () => SPOT,
    getST_FULL: () => ST_FULL,
    getCODE: () => CODE,
    getSDAY: () => SDAY,
    getDAY_LEN: () => (typeof DAY_LEN === 'number' ? DAY_LEN : 360),
    esc: (v) => esc(v),
    onScene: (inc) => onScene(inc),
    radioUrgency: (inc) => radioUrgency(inc),
    sdayName: (k, lv) => sdayName(k, lv),
    roadNameAt: (x, y, onHw) => roadNameAt(x, y, onHw),
    trafficHudSummary: () => trafficHudSummary(),
    hospState: () => hospPublicState(),
    size: () => {
      size();
    },
  });
  yield ['fleet', '路況與交通號誌'];
  registerTrafficWorld({
    N,
    CITY,
    dayLen: DAY_LEN,
    getOX: () => OX,
    getOY: () => OY,
    RD,
    HWL,
    TR,
    RG,
    MULT,
    getRC: () => RC,
    getRR: () => RR,
    getIncidents: () => S.inc,
    getHospitals: () => HOSP,
    getStations: () => SPOT,
    getUnits: () => S.units,
    getSdayKind: () => (S.sday && S.sday.cur ? S.sday.cur.k : null),
    getSdayLevel: () => (S.sday && S.sday.cur ? S.sday.cur.lv || 0 : 0),
    isOutageAt: (x, y) => {
      const cur = S.sday && S.sday.cur;
      if (!cur || cur.k !== 'outage') return false;
      return sdayInArea(cur, x, y);
    },
    getSimTime: () => S.t,
    getSeed: () => S.seed || 1,
    modeOf,
    isBig,
    canEnter,
    linkOK,
    medianCut: (k, d) => ((MEDB[k] >> d) & 1) === 1,
    shutCell: (u) => tunShut(u.inc == null ? null : findInc(u.inc)),
    onJamRadio: (u) => {
      if (u.inc == null) return;
      const inc = findInc(u.inc);
      if (!inc) return;
      const onHw = Boolean(u.path && u.path[0] && u.path[0][2]);
      const rn = roadNameAt(Math.round(u.x), Math.round(u.y), onHw);
      radio(inc, u.cs, '安民，' + u.cs + '呼叫，' + u.cs + '於' + rn + '上遇塞車，車陣完全停滯無法動彈。');
    },
    onRerouteRadio: (u, savedPct) => {
      if (u.inc == null) return;
      const inc = findInc(u.inc);
      if (!inc) return;
      if (isEmsCase(inc)) return;
      const onHw = Boolean(u.path && u.path[0] && u.path[0][2]);
      const rn = roadNameAt(Math.round(u.x), Math.round(u.y), onHw);
      radio(
        inc,
        u.cs,
        '安民，' + u.cs + '呼叫，' + u.cs + '於' + rn + '已啟動避塞改道（估計省時 ' + savedPct + '%）。',
      );
    },
    onSignalRadio: (u, _tk, kind) => {
      if (u.inc == null) return;
      const inc = findInc(u.inc);
      if (!inc) return;
      const rn = roadNameAt(Math.round(u.x), Math.round(u.y), false);
      if (kind === 'outage') {
        radio(inc, u.cs, '安民，' + u.cs + '呼叫，' + u.cs + '行經' + rn + '口遇停電號誌不亮，減速警戒通過中。');
      }
    },
  });
}

let _routeNameMap = null;
let _routeNameSrc = null;
/** 依地圖格座標反查一致的路段名稱（供無線電回報遇塞車／改道所在路名） */
function roadNameAt(x, y, onHw) {
  const rx = Math.max(0, Math.min(N - 1, Math.round(x)));
  const ry = Math.max(0, Math.min(N - 1, Math.round(y)));
  const k = K(rx, ry);
  if (_routeNameSrc !== ROUTES) {
    _routeNameSrc = ROUTES;
    _routeNameMap = new Map();
    for (const rt of ROUTES || []) {
      const label = /^國/.test(rt.n)
        ? '國道' + rt.n.slice(1) + '號'
        : /^台88/.test(rt.n)
          ? '台88線快速道路'
          : /^台/.test(rt.n)
            ? rt.n + '線'
            : rt.n;
      for (const pt of rt.cells || []) {
        _routeNameMap.set(K(pt[0], pt[1]), label);
      }
    }
  }
  const named = _routeNameMap && _routeNameMap.get(k);
  if (named) return named;
  if (onHw || (HWL[k] && !RD[k])) return '國道高架路段';
  const r = RD[k];
  if (r === 7) return '交流道匝道';
  if (r === 6) return RDN[(rx + ry) % RDN.length] + '大橋';
  if (r === 5) return '山區產業道路';
  // 市區與鄉鎮一般道路：依東西向／南北向對齊固定路名，確保同一條街路名一致
  const hasH = (rx > 0 && RD[K(rx - 1, ry)]) || (rx < N - 1 && RD[K(rx + 1, ry)]);
  const hasV = (ry > 0 && RD[K(rx, ry - 1)]) || (ry < N - 1 && RD[K(rx, ry + 1)]);
  const onRR = RR.indexOf(ry);
  const onRC = RC.indexOf(rx);
  let idx;
  if (onRR >= 0 && (onRC < 0 || !hasV)) {
    idx = onRR % RDN.length;
  } else if (onRC >= 0) {
    idx = (onRC + 7) % RDN.length;
  } else if (hasH && !hasV) {
    idx = Math.abs(ry) % RDN.length;
  } else {
    idx = (Math.abs(rx) + 7) % RDN.length;
  }
  const nm = RDN[idx];
  return /[路街大道]$/.test(nm) ? nm : nm + '路';
}
// 分隊均勻分布：依人口權重（市區建物 > 郊區 > 鄉鎮 > 港區 > 農地）做 Lloyd 迭代，
// 每個可移動的分隊移到自己責任區的重心，再貼齊最近、臨一般道路或幹道的空地；鄉鎮、特搜與離島分隊固定
function spreadStations() {
  const W = new Float32Array(N * N);
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) {
      const k = K(x, y),
        t = TR[k];
      W[k] =
        t === 1
          ? 0
          : t === 2
            ? 0.02
            : t === 3
              ? 0.3
              : t === 4
                ? 0.1
                : t === 5
                  ? 0.05
                  : t === 6
                    ? 0.03
                    : inCity(x, y)
                      ? isSub(x, y)
                        ? 0.6
                        : 1
                      : 0.5;
    }
  const mov = SPOT.map((s) => s.p && !SABS[s.n] && !SFIX[s.n]);
  const at = SPOT.map((s, i) => i).filter((i) => SPOT[i].p); // 已有位置的分隊
  const px = new Float64Array(at.length),
    py = new Float64Array(at.length);
  for (let it = 0; it < 12; it++) {
    at.forEach((i, j) => ([px[j], py[j]] = SPOT[i].p));
    const sx = new Float64Array(SPOT.length),
      sy = new Float64Array(SPOT.length),
      sw = new Float64Array(SPOT.length);
    for (let x = 0; x < N; x += 2)
      for (let y = 0; y < N; y += 2) {
        const w = W[K(x, y)];
        if (!w) continue;
        let j0 = 0,
          bd = 1e9;
        for (let j = 0; j < px.length; j++) {
          const dx = px[j] - x,
            dy = py[j] - y,
            d = dx * dx + dy * dy;
          if (d < bd) {
            bd = d;
            j0 = j;
          }
        }
        const b = at[j0];
        sx[b] += x * w;
        sy[b] += y * w;
        sw[b] += w;
      }
    for (let i = 0; i < SPOT.length; i++)
      if (mov[i] && sw[i] > 0) {
        const s = SPOT[i];
        s.p = [Math.round(s.p[0] * 0.3 + (sx[i] / sw[i]) * 0.7), Math.round(s.p[1] * 0.3 + (sy[i] / sw[i]) * 0.7)];
      }
  }
  // 貼齊：臨一般道路或幹道的陸地空格，避開醫院、機場、港區與其他分隊
  const used = new Set(SPOT.filter((s, i) => !mov[i] && s.p).map((s) => K(s.p[0], s.p[1])));
  const ok = (x, y) => {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
    const k = K(x, y);
    if (RD[k] || TR[k] === 1 || TR[k] === 2 || TR[k] === 3 || TR[k] === 4 || held(x, y) || used.has(k)) return false;
    if (HOSP.some((h) => Math.abs(h.p[0] - x) < 4 && Math.abs(h.p[1] - y) < 4)) return false;
    for (let j = 0; j < 4; j++) {
      const r = cls(x + DIR[j][0], y + DIR[j][1]);
      if (r === 2 || r === 3) return true;
    }
    return false;
  };
  for (let i = 0; i < SPOT.length; i++) {
    if (!mov[i]) continue;
    const s = SPOT[i];
    let best = null;
    for (let r = 0; r < 12 && !best; r++)
      for (let a = -r; a <= r && !best; a++)
        for (let b = -r; b <= r; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
          if (ok(s.p[0] + a, s.p[1] + b)) {
            best = [s.p[0] + a, s.p[1] + b];
            break;
          }
        }
    if (best) {
      s.p = best;
      used.add(K(best[0], best[1]));
    }
  }
}
