// 歷史案件：警力增援與交通哨、空間管制與站點擺放
// 由 tac-hist-map.js 拆出：載入順序緊接在 tac-hist-map.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 警力隨時間增援＋申請交通隊／保安大隊／義交增援系統 =====
function tacHistPolSupEnsure(inc) {
  const H = inc && inc.hist;
  if (!H) return null;
  if (!H.polSup) {
    H.polSup = {
      autoT: 55,
      autoWaves: 0,
      baseBonus: 0,
      trafficCap: 1, // 初始配有 1 組先遣交通指揮
      baoCap: 0,
      yijiaoCap: 1, // 初始配有 1 組轄區義交協勤
      reqTrafficN: 0,
      reqBaoN: 0,
      reqYijiaoN: 0,
      reqTrafficCd: 0,
      reqBaoCd: 0,
      reqYijiaoCd: 0,
      pending: [],
    };
  }
  const P = H.polSup;
  if (!Array.isArray(P.pending)) P.pending = [];
  return P;
}

// 取得案件可用總空間管制警力組數（基本警力 + 隨時間分局自動增援 + 保安大隊雙倍管制力 + 交通隊彈性協勤）
function tacHistPoliceCap(inc) {
  if (!inc) return 0;
  let base = 1;
  if (inc.pol === 2) base = inc.k === 'terror' || (inc.tacS && inc.tacS.length >= 3) ? 6 : 4;
  else if (inc.pol === 1) base = 2;
  const P = inc.hist && inc.hist.polSup;
  if (!P) return base;
  // 保安大隊每組可抵 2 處空間封鎖管制；一般時間增援 1:1
  return base + (P.baseBonus || 0) + (P.baoCap || 0) * 2;
}

function tacHistPoliceUsed(H) {
  if (!H || !H.map || !H.map.spaces) return 0;
  return H.map.spaces.reduce((a, sp) => a + (sp.police || 0), 0);
}

// 取得可用路口交通指揮人力（交通隊交警／義交）
function tacHistTrafficCaps(inc) {
  const P = tacHistPolSupEnsure(inc);
  const posts = (inc && inc.hist && inc.hist.routes && inc.hist.routes.posts) || {};
  let usedTraffic = 0,
    usedYijiao = 0;
  for (const k in posts) {
    if (posts[k] === 'traffic') usedTraffic++;
    else if (posts[k] === 'yijiao') usedYijiao++;
  }
  const trafficCap = P ? P.trafficCap || 0 : 0;
  const yijiaoCap = P ? P.yijiaoCap || 0 : 0;
  return {
    trafficCap,
    usedTraffic,
    freeTraffic: Math.max(0, trafficCap - usedTraffic),
    yijiaoCap,
    usedYijiao,
    freeYijiao: Math.max(0, yijiaoCap - usedYijiao),
  };
}

// 申請增援：'traffic'（交通隊）、'bao'（保安大隊）、'yijiao'（義交）
function tacHistReqPolSup(inc, kind, silent) {
  const H = tacHistEnsure(inc);
  const P = tacHistPolSupEnsure(inc);
  if (!H || !P) return false;
  if (kind === 'bao' && tacHistLv(H) < 1) {
    if (!silent) msg = '保安警察大隊須宣告歷史性案件後由市府層級調度';
    return false;
  }
  const cfg = {
    traffic: {
      nKey: 'reqTrafficN',
      cdKey: 'reqTrafficCd',
      max: 3,
      eta: 14,
      cd: 34,
      qty: 2,
      lbl: '交通警察大隊',
      desc: '增援 2 組交警（專精路口交管、徹底消除交錯塞車並加速動線）',
    },
    bao: {
      nKey: 'reqBaoN',
      cdKey: 'reqBaoCd',
      max: 2,
      eta: 18,
      cd: 42,
      qty: 2,
      lbl: '保安警察大隊',
      desc: '增援 2 組保大（+4 空間封鎖管制力、壓低家屬闖入與聯訪衝突風險）',
    },
    yijiao: {
      nKey: 'reqYijiaoN',
      cdKey: 'reqYijiaoCd',
      max: 3,
      eta: 9,
      cd: 26,
      qty: 3,
      lbl: '義勇交通警察中隊',
      desc: '增援 3 名義交（快速報到，派駐外圍路口揮棒疏導民車與救護車）',
    },
  }[kind];
  if (!cfg) return false;
  if (P[cfg.nKey] >= cfg.max) {
    if (!silent) msg = cfg.lbl + '已達本次災害最大增援梯次（' + cfg.max + '/' + cfg.max + '）';
    return false;
  }
  if (P[cfg.cdKey] > 0) {
    if (!silent) msg = cfg.lbl + '調度冷卻中（剩 ' + Math.ceil(P[cfg.cdKey]) + ' 秒）';
    return false;
  }
  P[cfg.nKey]++;
  P[cfg.cdKey] = cfg.cd;
  P.pending.push({ kind, eta: cfg.eta, qty: cfg.qty, lbl: cfg.lbl });
  if (!silent) {
    msg = '已申請「' + cfg.lbl + '」增援，預計 ' + cfg.eta + ' 秒抵達！';
    radio(inc, '勤務中心', '收到總指揮增援請求，已通報' + cfg.lbl + '派員趕赴現場（' + cfg.desc + '）。');
  }
  tSideH = tBotH = '';
  return true;
}

// 在地圖某道路格切換部署交通隊／義交指揮交通（無 -> 交警 -> 義交 -> 撤哨）
function tacHistToggleTrafficPost(inc, gx, gy, forceKind, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.routes || !tacHistIsRoad(gx, gy, inc)) return false;
  if (!H.routes.posts) H.routes.posts = {};
  const key = gx + ',' + gy;
  const cur = H.routes.posts[key] || '';
  const caps = tacHistTrafficCaps(inc);
  let nxt;
  if (forceKind !== undefined && forceKind !== null) {
    nxt = forceKind;
  } else if (!cur) {
    if (caps.freeTraffic > 0) nxt = 'traffic';
    else if (caps.freeYijiao > 0) nxt = 'yijiao';
    else {
      if (!silent) msg = '尚無空餘交通隊或義交人力，請先於右側「警力・交管」申請增援';
      return false;
    }
  } else if (cur === 'traffic') {
    nxt = caps.freeYijiao > 0 ? 'yijiao' : '';
  } else {
    nxt = '';
  }
  if (nxt === 'traffic' && cur !== 'traffic' && caps.freeTraffic <= 0) return false;
  if (nxt === 'yijiao' && cur !== 'yijiao' && caps.freeYijiao <= 0) return false;
  if (nxt) H.routes.posts[key] = nxt;
  else delete H.routes.posts[key];
  tacHistRouteEval(inc);
  if (!silent) {
    msg =
      nxt === 'traffic'
        ? '🚦 已於路口 (' + gx + ',' + gy + ') 部署【交通隊警員】指揮交通'
        : nxt === 'yijiao'
          ? '🦺 已於路口 (' + gx + ',' + gy + ') 部署【義交】揮棒疏導動線'
          : '已撤除路口 (' + gx + ',' + gy + ') 交通指揮哨';
  }
  tSideH = tBotH = '';
  return true;
}

// 一鍵自動部署可用交通隊／義交至所有交錯點與動線關鍵路口
function tacHistAutoPostTraffic(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.routes) return false;
  const R = H.routes;
  R.posts = {};
  const caps = tacHistTrafficCaps(inc);
  let freeT = caps.trafficCap;
  let freeY = caps.yijiaoCap;
  if (freeT + freeY <= 0) {
    if (!silent) msg = '目前沒有可用的交通隊或義交人力，請先申請增援';
    return false;
  }
  const candMap = new Map();
  const addCand = (p, pri) => {
    if (!p || !tacHistIsRoad(p[0], p[1], inc)) return;
    const k = p[0] + ',' + p[1];
    candMap.set(k, Math.max(candMap.get(k) || 0, pri));
  };
  // 最高優先：路線交錯衝突格
  if (R.metrics && R.metrics.overlaps) {
    for (const p of R.metrics.overlaps) addCand(p, 100);
  }
  // 次高優先：動線經過的內環大十字路口（2,2 / 5,2 / 2,5 / 5,5）與醫療站門口、集結區門口
  const allPts = [...(R.fireIn || []), ...(R.inbound || []), ...(R.outbound || []), ...(R.outbound2 || [])];
  const counts = {};
  for (const p of allPts) {
    const k = p[0] + ',' + p[1];
    counts[k] = (counts[k] || 0) + 1;
    const isMajor = (p[0] === 2 || p[0] === 5) && (p[1] === 2 || p[1] === 5);
    const isEdge = tacHistIsEdgeRoad(p[0], p[1]);
    addCand(p, (isMajor ? 60 : isEdge ? 42 : 25) + counts[k] * 12);
  }
  const sorted = [...candMap.entries()].sort((a, b) => b[1] - a[1]);
  let placed = 0;
  for (const [k] of sorted) {
    if (freeT > 0) {
      R.posts[k] = 'traffic';
      freeT--;
      placed++;
    } else if (freeY > 0) {
      R.posts[k] = 'yijiao';
      freeY--;
      placed++;
    } else break;
  }
  tacHistRouteEval(inc);
  if (!silent) {
    msg = placed ? '🚦 已自動於 ' + placed + ' 處關鍵路口部署交警／義交指揮交通' : '請先規劃救護或消救動線再部署交管';
  }
  tSideH = tBotH = '';
  return placed > 0;
}

// 某空間所需警力數（有進駐站點時，每 2 個出入口需 1 組警力；降落場固定至少 1 組淨空警戒）
function tacHistSpacePolNeed(sp) {
  if (!sp || !sp.stations || !sp.stations.length) return 0;
  return Math.max(1, Math.ceil(sp.exits / 2));
}

// 某空間管制效率係數（0.78 ~ 1.05）：警力到位防圍觀，出入口過多缺警力會降效
function tacHistSpaceCtrl(sp) {
  if (!sp || !sp.stations || !sp.stations.length) return 1;
  const need = tacHistSpacePolNeed(sp);
  const have = sp.police || 0;
  if (have >= need) return 1.05;
  return Math.max(0.78, 1 - (need - have) * 0.11);
}

// 建立／確保歷史性案件 8x8 交通空間沙盤（H.map）、分層路線（H.routes）、警力增援（H.polSup）、集中醫療站（H.med）
function tacHistMapEnsure(inc) {
  if (!inc || !inc.hist) return null;
  const H = inc.hist;
  const Bs = tacHistBoards(inc);

  // 相容舊存檔（舊版 6x6 座標自動重建為 8x8 雙環交通沙盤）
  if (H.map && H.map.cols !== TAC_HIST_COLS) {
    H.map = null;
    H.routes = null;
  }

  if (!H.map) {
    // 中央 2~4 格戰術核心（置於 8x8 正中央 3..4, 3..4）
    const core = [];
    if (Bs.length <= 1) {
      core.push({ gx: 3, gy: 3, w: 2, h: 2, secIdx: 0 });
    } else if (Bs.length === 2) {
      core.push({ gx: 3, gy: 3, w: 2, h: 1, secIdx: 0 });
      core.push({ gx: 3, gy: 4, w: 2, h: 1, secIdx: 1 });
    } else {
      core.push({ gx: 3, gy: 3, w: 1, h: 1, secIdx: 0 });
      core.push({ gx: 4, gy: 3, w: 1, h: 1, secIdx: 1 });
      core.push({ gx: 3, gy: 4, w: 1, h: 1, secIdx: 2 });
      core.push({ gx: 4, gy: 4, w: 1, h: 1, secIdx: -1, link: 1 }); // 內圍轉運聯絡口
    }

    // 10 處環繞臨路可用空間（每處皆雙面臨路，方便多動線與雙醫療站佈設）
    const pickedSlots = [
      [3, 1, 'n'], // 0: N 左
      [4, 1, 'n'], // 1: N 右
      [6, 3, 'e'], // 2: E 上
      [6, 4, 'e'], // 3: E 下
      [4, 6, 's'], // 4: S 右
      [3, 6, 's'], // 5: S 左
      [1, 4, 'w'], // 6: W 下
      [1, 3, 'w'], // 7: W 上
      [1, 1, 'w'], // 8: NW 路口角地
      [6, 6, 'e'], // 9: SE 路口角地
    ];
    const spec = TAC_HIST_SPECIAL[inc.k] || {
      blocked: [{ gx: 2, gy: 3, why: '現場封鎖線阻斷' }],
      spaces: ['stadium', 'overpass'],
    };
    const pool = ['school', 'parking', 'plaza', 'clinic', 'shop', 'hall', 'park', 'underpass', 'clinic', 'parking'];
    const idNum =
      typeof inc.id === 'number' && Number.isFinite(inc.id)
        ? Math.floor(inc.id)
        : String(inc.id || '1')
            .split('')
            .reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const seedShift = Math.abs(idNum * 3 + Math.round(inc.x || 0) + Math.round(inc.y || 0)) % 8;
    const types = pickedSlots.map((_, i) => (i < 8 ? pool[(i + seedShift) % 8] : pool[i]));
    // 依案類套用 2 處專屬地標空間（保留 clinic 與 hall 讓醫療與低曝光空間皆不缺席）
    if (spec.spaces && spec.spaces.length) {
      const replCandidates = [0, 3, 5, 6, 8, 9];
      let ri = 0;
      for (const st of spec.spaces) {
        if (!TAC_HIST_SPACES[st]) continue;
        while (
          ri < replCandidates.length &&
          (types[replCandidates[ri]] === 'clinic' || types[replCandidates[ri]] === 'hall')
        ) {
          ri++;
        }
        const slotIdx = replCandidates[ri % replCandidates.length];
        types[slotIdx] = st;
        ri++;
      }
    }

    const spaces = pickedSlots.map((sl, i) => {
      const ty = types[i];
      const def = TAC_HIST_SPACES[ty];
      const side = sl[2] || tacHistCellSide(sl[0], sl[1]);
      return {
        id: 'sp_' + i,
        gx: sl[0],
        gy: sl[1],
        side,
        ty,
        name: def.n,
        ic: def.ic,
        size: def.size,
        exposure: def.exposure,
        exits: def.exits,
        indoor: def.indoor,
        special: def.special || 0,
        accepts: def.accepts.slice(),
        perk: def.perk,
        col: def.col,
        police: 0,
        stations: [],
        sv: 0,
        rdy: {},
      };
    });

    const hospExits = tacHistBuildHospExits(inc);
    const blockedRoads = (spec.blocked || []).map((b) => ({ gx: b.gx, gy: b.gy, why: b.why }));
    H.map = {
      cols: TAC_HIST_COLS,
      rows: TAC_HIST_ROWS,
      core,
      spaces,
      hospExits,
      blockedRoads,
      selSpace: null,
      selStn: null,
    };
  }
  if (!H.map.blockedRoads) H.map.blockedRoads = [];

  tacHistPolSupEnsure(inc);

  if (!H.routes) {
    H.routes = {
      mode: null, // null | 'fireIn' | 'in' | 'out' | 'out2'
      ambMode: 'stage', // 'stage'（先進集結區再接駁醫療站）| 'direct'（進場直達醫療站）
      fireIn: [], // 消救車輛進場動線（聯外入口 -> 車輛集結區）
      inbound: [], // 救護車進場／接駁動線
      outbound: [], // 主醫療站①出場往醫院動線
      outbound2: [], // 第二醫療站②出場往醫院動線
      posts: {}, // { 'gx,gy': 'traffic' | 'yijiao' } 路口交警／義交站崗
      ambAnim: [],
      ambActors: [],
      fireActors: [],
      civActors: [],
      metrics: {
        validFireIn: false,
        validIn: false,
        validOut: false,
        validOut2: false,
        overlaps: [],
        mitigatedOverlaps: [],
        trafficPosts: 0,
        hospExit: null,
        hospExit2: null,
        flowMult: 1,
        fireMult: 1,
        status: '尚未規劃消救／救護動線',
      },
    };
  }
  if (!H.routes.fireIn) H.routes.fireIn = [];
  if (!H.routes.outbound2) H.routes.outbound2 = [];
  if (!H.routes.ambMode) H.routes.ambMode = 'stage';
  if (!H.routes.posts) H.routes.posts = {};
  if (!H.routes.ambActors) H.routes.ambActors = [];
  if (!H.routes.fireActors) H.routes.fireActors = [];
  if (!H.routes.civActors) H.routes.civActors = [];

  if (!H.med) {
    H.med = {
      intake: [], // 醫療站門口二次檢傷佇列
      queue: [], // 完成二次檢傷之紅／黃／綠區照護與後送佇列
      policy: 'auto', // 'auto' | 'red_first' | 'bus_batch'
      medTab: 'evac', // 'red' | 'yellow' | 'green' | 'evac'
      hospLoad: {},
      selPid: null,
      pairSel: null,
      nextPairId: 1,
      nextOrder: 1,
      regTotal: 0,
      txTotal: 0,
      nextPid: 1,
      triOfficer: { active: 1, done: 0, upgraded: 0, downgraded: 0 },
    };
  }
  if (!Array.isArray(H.med.intake)) H.med.intake = [];
  if (!H.med.medTab) H.med.medTab = 'evac';
  if (!H.med.nextPairId) H.med.nextPairId = 1;
  if (!H.med.nextOrder) H.med.nextOrder = 1;
  if (!H.med.triOfficer) H.med.triOfficer = { active: 1, done: 0, upgraded: 0, downgraded: 0 };

  if (!H.family) {
    H.family = { waiting: 0, reunited: 0, intrusionRisk: 0, calmed: 0, cd: 0 };
  }
  if (!H.lz) {
    H.lz = { heli: { st: 'idle', p: 0, mode: '', cd: 0, pid: null, airliftN: 0, supplyN: 0 } };
  }
  if (!H.vol) {
    H.vol = { total: 4, pool: 4, asg: { haul: 0, med: 0, rehab: 0, family: 0 }, musterT: 16, max: 12 };
  }
  if (!H.logi.hauls) H.logi.hauls = [];
  if (!H.rehabLog) H.rehabLog = [];
  if (!H.chatter) H.chatter = { nextT: 6, idx: 0, last: null };
  if (!H.stnView) H.stnView = null;
  if (!H.drag) H.drag = null;

  // 若尚未放置任何站點，將集結區預先對齊至合適停車場／操場／空地
  if (!H.map.inited) {
    H.map.inited = 1;
    const arr = H.stageSide || 's';
    const stgSp =
      H.map.spaces.find((s) => s.side === arr && s.accepts.includes('stage')) ||
      H.map.spaces.find((s) => s.accepts.includes('stage'));
    if (stgSp) {
      stgSp.sv = 2;
      stgSp.stations.push('stage');
      H.stageSide = stgSp.side;
    }
  }

  tacHistRouteEval(inc);
  return H.map;
}

// 取得某戰區站點目前所在的周邊空間物件
function tacHistSpaceOf(inc, stnKey) {
  if (!inc || !inc.hist || !inc.hist.map) return null;
  return inc.hist.map.spaces.find((s) => s.stations.includes(stnKey)) || null;
}

// 計算兩空間（或空間與中央核心 3..4, 3..4）之間的曼哈頓距離
function tacHistGridDist(spA, spB) {
  if (!spA) return 5;
  if (!spB) {
    const dx = spA.gx < 3 ? 3 - spA.gx : spA.gx > 4 ? spA.gx - 4 : 0;
    const dy = spA.gy < 3 ? 3 - spA.gy : spA.gy > 4 ? spA.gy - 4 : 0;
    return dx + dy;
  }
  return Math.abs(spA.gx - spB.gx) + Math.abs(spA.gy - spB.gy);
}

// 計算氣瓶暨輜重區至醫療站／照護區／作業區的搬運距離與效率倍率（維持原有後勤難度節奏，僅等比適配 8x8 格距）
function tacHistLogiDist(inc) {
  const airSp = tacHistLiveOf(inc, 'air');
  const medSp = tacHistLiveOf(inc, 'treat');
  const med2Sp = tacHistLiveOf(inc, 'treat2');
  const rehSp = tacHistLiveOf(inc, 'rehab');
  const coreD = airSp ? tacHistGridDist(airSp, null) : 4;
  let medD = airSp && medSp ? tacHistGridDist(airSp, medSp) : airSp ? 4 : 6;
  if (airSp && med2Sp) medD = Math.min(medD, tacHistGridDist(airSp, med2Sp));
  const rehD = airSp && rehSp ? tacHistGridDist(airSp, rehSp) : airSp ? 4 : 6;
  const volHaul = inc && inc.hist && inc.hist.vol ? inc.hist.vol.asg.haul || 0 : 0;
  const volBonus = 1 / (1 + volHaul * 0.18);
  const toInfo = (d) => {
    const rawM = d <= 3 ? 1.0 : d <= 5 ? 1.45 : 2.1;
    const mult = Math.max(0.75, rawM * volBonus);
    const lbl = d <= 3 ? '近' : d <= 5 ? '中' : '過遠';
    return { d, mult, lbl, far: d >= 6 };
  };
  const toMed = toInfo(medD);
  const toRehab = toInfo(rehD);
  const toCore = toInfo(coreD);
  return {
    airSp,
    medSp,
    med2Sp,
    rehSp,
    toMed,
    toRehab,
    toCore,
    warnFar: toMed.far || toRehab.far || toCore.far,
  };
}

// 檢查站點是否可放置於指定空間；回傳 { ok, why, warn }
function tacHistCanPlace(inc, stnKey, space) {
  if (!space) return { ok: false, why: '找不到目標空間' };
  const meta = tacHistStnMeta(stnKey);
  if (!meta) return { ok: false, why: '未知站點類型' };
  if (tacHistLocked(inc.hist, stnKey)) {
    return { ok: false, why: '「' + meta.n + '」須宣告歷史性案件後才能開設' };
  }
  if (tacHistSvOf(space) === 3) {
    return { ok: false, why: space.name + '：' + (TAC_HIST_SV_NO[space.ty] || '管理單位婉拒借用') };
  }
  if (!space.accepts.includes(stnKey)) {
    return { ok: false, why: space.name + '不接受設置「' + meta.n + '」' };
  }
  const alreadyHere = space.stations.includes(stnKey);
  if (!alreadyHere && space.stations.length >= space.size) {
    return { ok: false, why: space.name + '空間容量已滿（' + space.stations.length + '/' + space.size + '）' };
  }
  if (stnKey === 'treat2' && space.stations.includes('treat')) {
    return { ok: false, why: '第二醫療站須與主醫療站分開空間以利分流後送' };
  }
  if (stnKey === 'treat' && space.stations.includes('treat2')) {
    return { ok: false, why: '主醫療站須與第二醫療站分開空間以利分流後送' };
  }
  const warn = [];
  if (tacHistSvOf(space) !== 2) warn.push('尚未勘查，需先派員勘查／洽借');
  const ws = tacHistWindStatus(inc, space.side);
  if (
    ws === 'down' &&
    !space.indoor &&
    tacHistHasPlume(inc) &&
    (stnKey === 'icp' || stnKey === 'treat' || stnKey === 'treat2' || stnKey === 'rehab' || stnKey === 'family')
  ) {
    warn.push('下風露天煙霧區');
  }
  // 降落場需 45 m 見方安全區；與其他站共駐時依面寬檢查旋翼下洗風險
  if ((stnKey === 'lz' || space.stations.includes('lz')) && typeof TAC_HIST_VENUE_M !== 'undefined') {
    const vm = TAC_HIST_VENUE_M[space.ty];
    const nAfter = space.stations.length + (alreadyHere ? 0 : 1);
    if (vm && vm[1] < 45) warn.push('場地縱深不足 45 m 安全區');
    else if (vm && nAfter > 1 && vm[0] - 45 - 4 < 30 * (nAfter - 1))
      warn.push('與降落場共駐面寬不足，旋翼下洗恐波及鄰區');
  }
  if (stnKey === 'morgue' && space.exposure === 'high') {
    warn.push('高曝光區易遭媒體拍攝');
  }
  if (stnKey === 'morgue' && space.stations.includes('media')) {
    warn.push('與聯訪處同空間');
  }
  if (stnKey === 'media' && space.stations.includes('morgue')) {
    warn.push('與遺體暫置處同空間');
  }
  if (stnKey === 'family' && space.stations.includes('morgue')) {
    warn.push('不宜與遺體暫置處同空間');
  }
  if (stnKey === 'air') {
    const medSp = tacHistSpaceOf(inc, 'treat');
    const rehSp = tacHistSpaceOf(inc, 'rehab');
    const dMed = medSp ? tacHistGridDist(space, medSp) : 0;
    const dReh = rehSp ? tacHistGridDist(space, rehSp) : 0;
    if (dMed >= 6 || dReh >= 6) warn.push('距醫療／照護過遠，輜重搬運變慢');
  }
  return { ok: true, why: '', warn };
}

// 將總覽層已設置的站點同步套用到所有作業區分區板（戰術模式內不畫 2D 圖，但完整享有 ICS 效果）
function tacHistSyncStations(inc) {
  if (!inc || !inc.hist || !inc.hist.map) return;
  const H = inc.hist;
  const Bs = tacHistBoards(inc);
  const placed = {};
  for (const sp of H.map.spaces) {
    for (const k of sp.stations) if (tacHistRdy(sp, k) >= 1) placed[k] = sp;
  }

  for (const k of ['icp', 'treat', 'treat2', 'rehab', 'stage', 'air', 'media', 'morgue', 'family', 'lz']) {
    const sp = placed[k];
    if (k === 'treat2') continue; // 第二醫療站由總覽醫療／雙後送動線系統獨立分流
    if (sp) {
      if (k === 'stage') H.stageSide = sp.side;
      else if (H.zones && k in H.zones) H.zones[k] = sp.side;
      if (k === 'morgue') {
        H.morgue.open = 1;
        if (H.morgue.exposed > 0) {
          H.morgue.bodies += H.morgue.exposed;
          H.morgue.exposed = 0;
        }
      }
      if (k === 'family' || k === 'lz') continue; // 總覽層專屬支援站，不寫入分區 B.st
      /** @type {number | null} */
      let repUid = null;
      if (k === 'icp') {
        const u41 =
          tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '41') ||
          tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '指');
        if (u41) repUid = u41.id;
      } else if (k === 'air') {
        const u71 = tacSecRaw(inc).find((u) => u.st === 'work' && u.code === '71');
        if (u71) repUid = u71.id;
      }
      for (const B of Bs) {
        if (!B.st) B.st = {};
        if (!B.st[k]) {
          B.st[k] = { u: repUid, side: sp.side, t: S.t, staff: 0, histOv: 1, spaceId: sp.id };
        } else {
          B.st[k].side = sp.side;
          B.st[k].histOv = 1;
          B.st[k].spaceId = sp.id;
          if (repUid && !B.st[k].u) B.st[k].u = repUid;
        }
      }
    } else {
      if (k === 'morgue') H.morgue.open = 0;
      if (k === 'family' || k === 'lz') continue;
      for (const B of Bs) {
        if (B.st && B.st[k] && B.st[k].histOv) delete B.st[k];
      }
    }
  }
}

// 放置／移動戰區站點至指定空間
function tacHistPlaceStation(inc, stnKey, spaceId, silent) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  tacHistMapEnsure(inc);
  const sp = H.map.spaces.find((s) => s.id === spaceId);
  const chk = tacHistCanPlace(inc, stnKey, sp);
  if (!chk.ok) {
    if (!silent) msg = chk.why;
    return false;
  }
  const meta0 = tacHistStnMeta(stnKey);
  // 還沒勘查的空間：先派員勘查／洽借，完成後自動進駐
  if (tacHistSvOf(sp) !== 2) {
    if (!tacHistWant(inc, stnKey, sp.id, 0)) return false;
    if (!silent) {
      msg = '「' + (meta0 ? meta0.n : stnKey) + '」預定設於' + sp.name + '，勘查／洽借完成後自動進駐';
    }
    tTopH = tSideH = tBotH = '';
    return true;
  }
  if (H.want) delete H.want[stnKey];
  if (sp.stations.includes(stnKey)) return true;
  for (const s of H.map.spaces) {
    const idx = s.stations.indexOf(stnKey);
    if (idx >= 0) s.stations.splice(idx, 1);
    if (s.rdy) delete s.rdy[stnKey];
  }
  sp.stations.push(stnKey);
  if (!sp.rdy) sp.rdy = {};
  sp.rdy[stnKey] = 0;
  if (H.windWarn) delete H.windWarn[stnKey];
  const need = tacHistSpacePolNeed(sp);
  if (sp.police < need) {
    const avail = tacHistPoliceCap(inc) - tacHistPoliceUsed(H);
    if (avail > 0) sp.police += Math.min(avail, need - sp.police);
  }
  tacHistSyncStations(inc);
  tacHistRouteEval(inc);
  const meta = tacHistStnMeta(stnKey);
  const stnNm = meta ? meta.n : stnKey;
  if (!silent) {
    const warns = chk.warn || [];
    const wNote = warns.length ? '（⚠ ' + warns.join('、') + '）' : '';
    msg = '「' + stnNm + '」進駐' + sp.name + '，開始搭設' + wNote;
    radio(
      inc,
      '總指揮',
      stnNm +
        '進駐「' +
        sp.name +
        '」（' +
        TAC_SDN[sp.side] +
        '側 · 容量 ' +
        sp.stations.length +
        '/' +
        sp.size +
        '），搭設中' +
        wNote +
        '。',
    );
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 撤除已放置的戰區站點
function tacHistRemoveStation(inc, stnKey, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return false;
  let removed = false;
  if (H.want && H.want[stnKey]) {
    delete H.want[stnKey];
    removed = true;
  }
  for (const s of H.map.spaces) {
    if (s.rdy) delete s.rdy[stnKey];
    const idx = s.stations.indexOf(stnKey);
    if (idx >= 0) {
      s.stations.splice(idx, 1);
      removed = true;
      if (!s.stations.length) s.police = 0;
    }
  }
  if (!removed) return false;
  if (stnKey === 'treat2' && H.routes) {
    H.routes.outbound2 = [];
    if (H.routes.mode === 'out2') H.routes.mode = null;
  }
  if (H.view === 'stn' && (H.stnView === stnKey || (stnKey === 'treat2' && H.stnView === 'treat2'))) {
    H.view = 'ov';
    H.stnView = null;
  }
  tacHistSyncStations(inc);
  tacHistRouteEval(inc);
  const meta = tacHistStnMeta(stnKey);
  if (!silent && meta) {
    msg = '已撤除「' + meta.n + '」';
    radio(inc, '總指揮', meta.n + '已自周邊空間撤收。');
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 調整某空間的警力管制配置（delta = +1 / -1）
function tacHistAdjPolice(inc, spaceId, delta, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return false;
  const sp = H.map.spaces.find((s) => s.id === spaceId);
  if (!sp) return false;
  const cap = tacHistPoliceCap(inc);
  const used = tacHistPoliceUsed(H);
  if (delta > 0) {
    if (used >= cap) {
      if (!silent) msg = '可用管制警力已達上限（' + used + '/' + cap + ' 組），可於右側申請保安大隊或等待時間增援';
      return false;
    }
    sp.police = (sp.police || 0) + 1;
  } else if (delta < 0) {
    if (!(sp.police > 0)) return false;
    sp.police--;
  }
  if (!silent) msg = sp.name + ' 警力管制調整為 ' + sp.police + ' 組（建議 ' + tacHistSpacePolNeed(sp) + ' 組）';
  tSideH = tBotH = '';
  return true;
}
