// 世界：車輛與分隊（呼號、改隸、新增車輛、大隊編組、分隊人力）、重置與路名查詢
'use strict';
/** 依編號找進行中的案件（已結案或沒有編號回傳 undefined） @param {number | null | undefined} id @returns {Incident | undefined} */
function findInc(id) {
  return S.inc.find((x) => x.id === id);
}
/** 依編號找車輛（義消、毒化隊等現場小組的編號是字串，找不到車） @param {number | string | null | undefined} id @returns {Unit | undefined} */
function findUnit(id) {
  return S.units.find((x) => x.id === id);
}
// 下一輛的呼號：同車種依序編號（11、12、13…），與其他車種撞號時再往後跳
function unitCsNext(si, code) {
  const st = SPOT[si],
    b = parseInt(code, 10);
  let same = S.units.filter((u) => u.si === si && u.code === code).length;
  if (st.kind === 'air' && code === '機') return '機消' + (same + 1);
  const mk = (k) =>
    st.n + (isNaN(b) ? code + (k ? String(k + 1) : '') : b + k > 99 ? code + '-' + (k + 1) : String(b + k));
  while (S.units.some((u) => u.cs === mk(same))) same++;
  return mk(same);
}
/** 獨立編制的車輛限定類別：特搜、機場、港務；一般分隊為 null @param {number} si */
function stnLim(si) {
  return { usar: 'usar', air: 'arff', port: 'port' }[stnKind(si)] || null;
}
// 名冊移撥：把待命中的車輛改隸其他分隊（呼號依新分隊重編）；回傳不能移撥的原因，可以移撥回傳 ''
// 特搜、機場、港務消防隊各自獨立編制，不與一般分隊互相移撥；車種須是目標分隊可配置的車種
/** @param {Unit} u @param {number} si */
function unitRehomeWhy(u, si) {
  if (!u || u.gone || u.ma || u.trainee || u.vol || u.temp) return '非本局常備車輛';
  if (u.hq) return '局本部車輛不移撥';
  if (u.brig) return '大隊行動指揮車隨大隊編組，不個別移撥';
  if (!(si >= 0 && si < S.nst) || !SPOT[si]) return '目標分隊尚未成立';
  if (si === u.si) return '已是該分隊車輛';
  if (u.st !== 'idle') return '車輛須在隊待命才能移撥';
  const full = stnFullWhy(si);
  if (full) return full;
  const to = SPOT[si].n,
    toLim = stnLim(si);
  if ((u.lim || null) !== toLim) return '特搜、機場、港務消防隊為獨立編制，不與一般分隊互相移撥';
  if (!econDonationStations(u.code).includes(si) && !toLim)
    return (ST_FULL[to] || to + '分隊') + '不配置' + (LB[u.code] || u.code);
  return '';
}
/** @param {Unit} u @param {number} si */
function unitRehome(u, si) {
  const why = unitRehomeWhy(u, si);
  if (why) return why;
  const from = stName(u),
    cs0 = u.cs;
  u.cs = unitCsNext(si, u.code);
  u.si = si;
  u.x = SPOT[si].x[0];
  u.y = SPOT[si].x[1];
  u.path = [];
  reindex();
  hrDirty();
  msg = cs0 + '（' + LB[u.code] + '）由 ' + from + ' 移撥至 ' + stName(u) + '，新呼號 ' + u.cs;
  return '';
}
function addU(si, code, useTpl) {
  const st = SPOT[si];
  // 機場消防隊的機場消防車呼號為「機消1、機消2…」
  const u = /** @type {Unit} */ (
    /** @type {any} */ ({
      id: uid++,
      si,
      code,
      cs: unitCsNext(si, code),
      usar: st.kind === 'usar' ? 1 : 0,
      lim: stnLim(si),
      x: st.x[0],
      y: st.x[1],
      path: [],
      st: 'idle',
      inc: null,
      duty: null,
      off: 0,
      wait: 0,
      turn: 0,
      oosT: 0,
      mode: null,
      tp: false,
      crew: 0,
      res: false,
      slot: null,
      arm: null,
      parked: 0,
      ox: 0,
      oy: 0,
      hd: 0,
      tank: CODE[code].cap || 0,
      back: null,
    })
  );
  if (code === '警') u.pv = PV_KEYS[(si + S.units.filter((x) => x.si === si && x.code === '警').length) % 3]; // 警備車外型（民車加警示燈），各分隊輪流配置
  if (vehSupports(code)) vehInitUnit(u, !!useTpl, false);
  // 開局車隊由 fleetEnsure 依車號推算車齡；之後新增的車輛（採購、新分隊、受贈）為新車
  if (S.t > 0) fleetInit(u);
  S.units.push(u);
  return u;
}
// 救災救護大隊平均分配與動態新編：依一般分隊數每約 5 隊編成一個大隊，以地理分群＋人數平衡分配（各大隊所屬分隊數差不超過 1），隨新設分隊自動重算並在達門檻時成立新大隊與配置行動指揮車
const BRIG_N = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
function assignBrigades(K) {
  const reg = [];
  for (let i = 0; i < S.nst; i++) if (stnReg(SPOT[i])) reg.push(i);
  const map = {};
  if (!reg.length) {
    S.brigMap = map;
    return [];
  }
  const k = Math.max(1, Math.min(K || 1, reg.length));
  const base = Math.floor(reg.length / k),
    rem = reg.length % k;
  const caps = [];
  for (let b = 0; b < k; b++) caps.push(base + (b < rem ? 1 : 0));
  // 依地理位置（南北主軸、東西次軸）切分初始群心，使各大隊轄區連貫
  const ord = reg.slice().sort((a, b) => SPOT[a].p[1] - SPOT[b].p[1] || SPOT[a].p[0] - SPOT[b].p[0]);
  let grp = [],
    idx = 0;
  for (let b = 0; b < k; b++) {
    grp.push(ord.slice(idx, idx + caps[b]));
    idx += caps[b];
  }
  // 6 輪容量限制地理分群（最大遺憾優先），同時兼顧地理鄰近與各大隊分隊數平均
  for (let it = 0; it < 6; it++) {
    const ctr = grp.map((g) => {
      if (!g.length) return [0, 0];
      let sx = 0,
        sy = 0;
      for (const i of g) {
        sx += SPOT[i].p[0];
        sy += SPOT[i].p[1];
      }
      return [sx / g.length, sy / g.length];
    });
    const ng = Array.from({ length: k }, () => []);
    const cand = reg.map((i) => {
      const ds = ctr
        .map((c, b) => ({ b, d: Math.hypot(SPOT[i].p[0] - c[0], SPOT[i].p[1] - c[1]) }))
        .sort((a, b) => a.d - b.d);
      return { i, ds, regret: ds.length > 1 ? ds[1].d - ds[0].d : 0 };
    });
    cand.sort((a, b) => b.regret - a.regret);
    for (const item of cand) {
      const pick = item.ds.find((o) => ng[o.b].length < caps[o.b]) || item.ds[0];
      ng[pick.b].push(item.i);
    }
    grp = ng;
  }
  // 依重心由南往北（或既有大隊編號）排序，並對每個大隊內分隊依編號排整齊
  grp.forEach((g) => g.sort((a, b) => a - b));
  grp.sort((a, b) => {
    const ay = a.reduce((s, i) => s + SPOT[i].p[1], 0) / Math.max(1, a.length);
    const by = b.reduce((s, i) => s + SPOT[i].p[1], 0) / Math.max(1, b.length);
    return by - ay;
  });
  grp.forEach((g, b) => {
    for (const i of g) map[i] = b + 1;
  });
  S.brigMap = map;
  return grp;
}
function mcvBrigades() {
  const reg = [];
  for (let i = 0; i < S.nst; i++) if (stnReg(SPOT[i])) reg.push(i);
  const want = Math.min(BRIG_N.length, Math.max(1, Math.floor((reg.length + 1) / 5)));
  const grp = assignBrigades(want);
  const mcvs = S.units.filter((u) => u.brig).sort((a, b) => a.brig - b.brig);
  const created = [];
  const hostOf = (g, usedSi) => {
    const fb = g.find((i) => stnFac(i) === 'brig' && !usedSi.has(i)); // 有大隊部的分隊優先
    if (fb !== undefined) return fb;
    let sx = 0,
      sy = 0;
    for (const i of g) {
      sx += SPOT[i].p[0];
      sy += SPOT[i].p[1];
    }
    sx /= Math.max(1, g.length);
    sy /= Math.max(1, g.length);
    const pool = g.filter((i) => SPOT[i].kind !== 'hq' && !usedSi.has(i));
    const list = pool.length ? pool : g.filter((i) => !usedSi.has(i));
    const src = list.length ? list : g;
    return src
      .slice()
      .sort(
        (a, b) => Math.hypot(SPOT[a].p[0] - sx, SPOT[a].p[1] - sy) - Math.hypot(SPOT[b].p[0] - sx, SPOT[b].p[1] - sy),
      )[0];
  };
  const usedSi = new Set();
  // 既有大隊行動指揮車若分隊已重編，且目前在隊待命，則平滑駐點到該大隊內最靠近重心之分隊
  for (let b = 0; b < mcvs.length && b < grp.length; b++) {
    const m = mcvs[b],
      g = grp[b];
    if (!g.includes(m.si) || (stnFac(m.si) !== 'brig' && g.some((i) => stnFac(i) === 'brig'))) {
      const h = hostOf(g, usedSi);
      if (h !== undefined) {
        m.si = h;
        if (m.st === 'idle') {
          m.x = SPOT[h].x[0];
          m.y = SPOT[h].x[1];
        }
      }
    }
    usedSi.add(m.si);
  }
  // 達門檻時自動新成立救災救護大隊並配置行動指揮車
  for (let b = mcvs.length; b < want && b < grp.length; b++) {
    const si = hostOf(grp[b], usedSi);
    if (si === undefined) break;
    usedSi.add(si);
    addU(si, '指');
    const u = S.units[S.units.length - 1];
    u.brig = b + 1;
    u.cs = BRIG_N[b] + '大指';
    created.push('第' + BRIG_N[b] + '救災救護大隊（' + u.cs + ' 駐 ' + SPOT[si].n + '分隊）');
  }
  return created;
}
// 車輛所屬分隊名稱（跨縣市支援車隊用原單位分隊）
const ST_FULL = {
  特一: '第一特搜',
  特二: '第二特搜',
  機場: '機場消防隊',
  成德: '成德分隊（局本部）',
  港務一: '港務消防隊第一分隊',
  港務二: '港務消防隊第二分隊',
};
const stName = (u) => u.stn || ST_FULL[SPOT[u.si].n] || SPOT[u.si].n;
function tpFree(si) {
  let n = 0;
  for (const u of S.units) if (u.si === si && u.res) n++;
  return S.tp[si] - n;
}
function reindex() {
  S.tick = (S.tick || 0) + 1;
  const m = new Map(),
    bySt = [],
    idle = [];
  for (let i = 0; i < SPOT.length; i++) {
    bySt.push([]);
    idle.push(0);
  }
  for (const u of S.units) {
    bySt[u.si].push(u);
    if (u.st === 'idle') idle[u.si]++;
    if (u.inc != null) {
      let a = m.get(u.inc);
      if (!a) m.set(u.inc, (a = []));
      a.push(u);
    }
  }
  S.ix = { m, bySt, idle };
}
// 分區指揮（tac-sec.js）與歷史性案件集結區（tac-hist.js）：模擬或畫面正在處理某一分區時，只回傳該分區的車（尚未編入分區、仍在途中的車各分區都看得到）
const onScene = (inc) => {
  const a = (S.ix && S.ix.m.get(inc.id)) || [];
  if (inc.tacS) {
    const s = tacSecOf(inc);
    if (s >= 0) return a.filter((u) => (u.tsec === undefined ? u.st !== 'work' : u.tsec === s && !(u.tsecT > S.t)));
  }
  // 歷史性案件：停在待命集結區（u.tsec === -1）的車尚未投入任何分區，戰略與戰術判斷一律不算在現場（集結區操作改用 tacSecRaw）
  if (inc.hist) return a.filter((u) => u.tsec !== -1);
  return a;
};
/** 本案是否有符合條件的單位（現場作業中或已指派前往） @param {Incident} inc @param {(u:Unit)=>boolean} pred */
const incHasUnit = (inc, pred) => onScene(inc).some(pred) || S.units.some((u) => u.inc === inc.id && pred(u));
// 艇下水、機器人卸載完成前（lnT）還不算投入作業
const onDuty = (u) => (u.st === 'work' && !(u.lnT > S.t)) || u.st === 'tx' || u.st === 'give' || u.st === 'clean';
// 開新局：重設亂數種子後重建地圖與編制（同一種子＝同一張地圖與消防栓分布，供存檔重建使用）
// 第一次呼叫沿用網址或載入時的種子；之後「重新開始」未指定種子時另取新種子
let RESET_N = 0;
function reset(seed) {
  radioResetDispatch();
  opinionReset();
  const first = !RESET_N++,
    sd = rngSeed(seed !== undefined ? seed : first ? RNG_SEED : rngFresh());
  build();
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
