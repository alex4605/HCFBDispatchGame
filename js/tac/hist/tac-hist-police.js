// 歷史案件：警力增援與路口交通哨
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
  if (inc.pol === POL_ST.here) base = inc.k === 'terror' || (inc.tacS && inc.tacS.length >= 3) ? 6 : 4;
  else if (inc.pol === POL_ST.going) base = 2;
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
    freeTraffic: Math.max(0, trafficCap - usedTraffic),
    yijiaoCap,
    freeYijiao: Math.max(0, yijiaoCap - usedYijiao),
  };
}

// 申請增援：'traffic'（交通隊）、'bao'（保安大隊）、'yijiao'（義交）
function tacHistReqPolSup(inc, kind) {
  const H = tacHistEnsure(inc);
  const P = tacHistPolSupEnsure(inc);
  if (!H || !P) return false;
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
    msg = cfg.lbl + '已達本次災害最大增援梯次（' + cfg.max + '/' + cfg.max + '）';
    return false;
  }
  if (P[cfg.cdKey] > 0) {
    msg = cfg.lbl + '調度冷卻中（剩 ' + Math.ceil(P[cfg.cdKey]) + ' 秒）';
    return false;
  }
  P[cfg.nKey]++;
  P[cfg.cdKey] = cfg.cd;
  P.pending.push({ kind, eta: cfg.eta, qty: cfg.qty, lbl: cfg.lbl });
  msg = '已申請「' + cfg.lbl + '」增援，預計 ' + cfg.eta + ' 秒抵達！';
  radio(inc, '勤務中心', '收到總指揮增援請求，已通報' + cfg.lbl + '派員趕赴現場（' + cfg.desc + '）。');
  tSideH = tBotH = '';
  return true;
}

// 在地圖某道路格切換部署交通隊／義交指揮交通（無 -> 交警 -> 義交 -> 撤哨）
function tacHistToggleTrafficPost(inc, gx, gy) {
  const H = tacHistEnsure(inc);
  if (!H || !H.routes || !tacHistIsRoad(gx, gy, inc)) return false;
  if (!H.routes.posts) H.routes.posts = {};
  const key = gx + ',' + gy;
  const cur = H.routes.posts[key] || '';
  const caps = tacHistTrafficCaps(inc);
  let nxt;
  if (!cur) {
    if (caps.freeTraffic > 0) nxt = 'traffic';
    else if (caps.freeYijiao > 0) nxt = 'yijiao';
    else {
      msg = '尚無空餘交通隊或義交人力，請先於右側「警力・交管」申請增援';
      return false;
    }
  } else if (cur === 'traffic') {
    nxt = caps.freeYijiao > 0 ? 'yijiao' : '';
  } else {
    nxt = '';
  }
  if (nxt) H.routes.posts[key] = nxt;
  else delete H.routes.posts[key];
  tacHistRouteEval(inc);
  msg =
    nxt === 'traffic'
      ? '🚦 已於路口 (' + gx + ',' + gy + ') 部署【交通隊警員】指揮交通'
      : nxt === 'yijiao'
        ? '🦺 已於路口 (' + gx + ',' + gy + ') 部署【義交】揮棒疏導動線'
        : '已撤除路口 (' + gx + ',' + gy + ') 交通指揮哨';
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
