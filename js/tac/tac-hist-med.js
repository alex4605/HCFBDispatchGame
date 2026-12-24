// @ts-check
// 歷史性案件空間沙盤：救護／消救單向動線 BFS 規劃評估、街道車行路徑與集中醫療後送排程
'use strict';
// ===== 分層消救／救護／雙後送動線引擎（8x8 雙環路網，自動閃避封路格與路口交管計算） =====
function tacHistAdjRoads(sp, inc) {
  if (!sp) return [];
  const res = [];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = sp.gx + dx,
      ny = sp.gy + dy;
    if (tacHistIsRoad(nx, ny, inc)) res.push([nx, ny]);
  }
  return res;
}

// 在 8x8 雙環道路網上找兩點最短可通行道路路徑
function tacHistRoadBFS(ax, ay, bx, by, avoidSet, inc) {
  if (!tacHistIsRoad(ax, ay, inc) || !tacHistIsRoad(bx, by, inc)) return [];
  const kOf = (x, y) => x + ',' + y;
  const q = [[ax, ay]];
  const prev = {};
  prev[kOf(ax, ay)] = null;
  while (q.length) {
    const head = q.shift();
    if (!head) break;
    const [cx, cy] = head;
    if (cx === bx && cy === by) {
      const path = [];
      let cur = [bx, by];
      while (cur) {
        path.push(cur);
        cur = prev[kOf(cur[0], cur[1])];
      }
      return path.reverse();
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        ny = cy + dy;
      const nk = kOf(nx, ny);
      if (!tacHistIsRoad(nx, ny, inc) || nk in prev) continue;
      if (avoidSet && avoidSet.has(nk) && !(nx === bx && ny === by) && !(nx === ax && ny === ay)) continue;
      prev[nk] = [cx, cy];
      q.push([nx, ny]);
    }
  }
  return [];
}

function tacHistRouteArr(R, which) {
  if (!R) return null;
  if (which === 'fireIn') return R.fireIn;
  if (which === 'out') return R.outbound;
  if (which === 'out2') return R.outbound2;
  return R.inbound;
}

function tacHistSetAmbMode(inc, mode) {
  const H = tacHistEnsure(inc);
  if (!H || !H.routes) return false;
  H.routes.ambMode = mode === 'direct' ? 'direct' : 'stage';
  tacHistRouteEval(inc);
  msg =
    H.routes.ambMode === 'stage'
      ? '🚑 救護調度改為【集結區接駁模式】：進場先進待命集結區，由集結區依序接駁醫療站載人離場'
      : '🚑 救護調度改為【直達醫療站模式】：救護車由進場道直駛醫療站，裝載速度最快（須防門口塞車）';
  tSideH = tBotH = '';
  return true;
}

// 在手拉或點選接線時追加下一個可通行道路格（支援跨格自動 BFS 補齊與退格修正）
function tacHistRoutePush(inc, which, gx, gy) {
  const H = tacHistEnsure(inc);
  if (!H || !H.routes) return false;
  const blk = tacHistRoadBlockInfo(inc, gx, gy);
  if (blk) {
    H.routes.metrics.status = '🚧 路段受阻（' + blk.why + '），請改走外環替代道或分流設站';
    msg = '🚧 該路段受阻（' + blk.why + '），請改走外環替代道';
    return false;
  }
  if (!tacHistIsRoad(gx, gy, inc)) return false;
  const arr = tacHistRouteArr(H.routes, which);
  if (!arr) return false;
  if (!arr.length) {
    arr.push([gx, gy]);
    tacHistRouteEval(inc);
    return true;
  }
  const last = arr[arr.length - 1];
  if (last[0] === gx && last[1] === gy) return false;
  if (arr.length >= 2) {
    const prev = arr[arr.length - 2];
    if (prev[0] === gx && prev[1] === gy) {
      arr.pop();
      tacHistRouteEval(inc);
      return true;
    }
  }
  const existIdx = arr.findIndex((p) => p[0] === gx && p[1] === gy);
  if (existIdx >= 0) {
    arr.splice(existIdx + 1);
    tacHistRouteEval(inc);
    return true;
  }
  const dist = Math.abs(last[0] - gx) + Math.abs(last[1] - gy);
  if (dist === 1) {
    arr.push([gx, gy]);
  } else {
    const seg = tacHistRoadBFS(last[0], last[1], gx, gy, null, inc);
    if (seg.length > 1) {
      for (let i = 1; i < seg.length; i++) {
        if (!arr.some((p) => p[0] === seg[i][0] && p[1] === seg[i][1])) arr.push(seg[i]);
      }
    }
  }
  tacHistRouteEval(inc);
  return true;
}

/** 集結區（含已預定、還在勘查的）在哪一側 @returns {string | null} */
function tacHistStageSpSide(inc) {
  const { want, map } = inc.hist,
    w = want && want.stage && map.spaces.find((s) => s.id === want.stage.sp),
    sp = w || tacHistSpaceOf(inc, 'stage');
  return sp ? sp.side : null;
}

// 單條動線一鍵自動補線（避免手拉繁瑣，並優先避開既有其他動線）
function tacHistRouteAutoOne(inc, which, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map || !H.routes) return false;
  const M = H.map;
  const R = H.routes;
  const stgSp = tacHistSpaceOf(inc, 'stage');
  const medSp = tacHistSpaceOf(inc, 'treat');
  const med2Sp = tacHistSpaceOf(inc, 'treat2');
  const stgRoads = tacHistAdjRoads(stgSp, inc);
  const medRoads = tacHistAdjRoads(medSp, inc);
  const med2Roads = tacHistAdjRoads(med2Sp, inc);
  const edgeRoads = [
    [2, 7],
    [5, 7],
    [0, 5],
    [0, 2],
    [2, 0],
    [5, 0],
    [7, 2],
    [7, 5],
  ].filter((p) => tacHistIsRoad(p[0], p[1], inc));

  const pickBestPath = (starts, ends, avoidSets) => {
    for (const avoid of avoidSets) {
      let best = [];
      for (const s of starts) {
        for (const e of ends) {
          if (s[0] === e[0] && s[1] === e[1]) continue;
          const p = tacHistRoadBFS(s[0], s[1], e[0], e[1], avoid, inc);
          if (p.length >= 2 && (!best.length || p.length < best.length)) best = p;
        }
      }
      if (best.length >= 2) return best;
    }
    return [];
  };

  if (which === 'fireIn') {
    if (!stgRoads.length) {
      if (!silent) msg = '請先設置【待命集結區】再規劃消救進場道';
      return false;
    }
    const avoidOut = new Set([...(R.outbound || []), ...(R.outbound2 || [])].map((p) => p[0] + ',' + p[1]));
    const hospSet = new Set(M.hospExits.map((h) => h.gx + ',' + h.gy));
    const nonHospEdges = edgeRoads.filter((p) => !hospSet.has(p[0] + ',' + p[1]));
    const p = pickBestPath(nonHospEdges.length ? nonHospEdges : edgeRoads, stgRoads, [avoidOut, null]);
    if (p.length >= 2) {
      R.fireIn = p;
      tacHistRouteEval(inc);
      if (!silent) msg = '🚒 已自動規劃消救進場道（聯外入口 → 待命集結區）';
      tSideH = tBotH = '';
      return true;
    }
    return false;
  }

  if (which === 'out' || which === 'out2') {
    const tgtRoads = which === 'out2' ? med2Roads : medRoads;
    if (!tgtRoads.length || !M.hospExits.length) {
      if (!silent) msg = which === 'out2' ? '請先於地圖設置【第二醫療站②】' : '請先於地圖設置【主醫療站①】';
      return false;
    }
    const otherOut = which === 'out2' ? R.outbound || [] : R.outbound2 || [];
    const usedHospKey =
      otherOut.length >= 2 ? otherOut[otherOut.length - 1][0] + ',' + otherOut[otherOut.length - 1][1] : '';
    const hospOrder = M.hospExits
      .slice()
      .sort((a, b) => (a.gx + ',' + a.gy === usedHospKey ? 1 : 0) - (b.gx + ',' + b.gy === usedHospKey ? 1 : 0));
    const avoidBoth = new Set([...(R.inbound || []), ...otherOut].map((p) => p[0] + ',' + p[1]));
    const avoidOther = new Set(otherOut.map((p) => p[0] + ',' + p[1]));
    // 出口先挑不在集結區那一側的，後送與增援車才不會擠在同一條路
    const stgSide = tacHistStageSpSide(inc),
      ends = hospOrder.map((h) => [h.gx, h.gy]),
      apart = ends.filter((q) => tacHistCellSide(q[0], q[1]) !== stgSide),
      avoids = [avoidBoth, avoidOther, null];
    let p = pickBestPath(tgtRoads, apart, avoids);
    if (p.length < 2) p = pickBestPath(tgtRoads, ends, avoids);
    if (p.length >= 2) {
      if (which === 'out2') R.outbound2 = p;
      else R.outbound = p;
      tacHistRouteEval(inc);
      if (!silent)
        msg = which === 'out2' ? '🏥 已自動規劃第二醫療站②出場往醫院動線' : '🏥 已自動規劃主醫療站①出場往醫院動線';
      tSideH = tBotH = '';
      return true;
    }
    return false;
  }

  // which === 'in'：依救護模式選擇（集結接駁：集結區 → 醫療站；直達：聯外入口 → 醫療站）
  const ends = [...medRoads, ...med2Roads];
  if (!ends.length && !stgRoads.length) return false;
  const avoidOut = new Set([...(R.outbound || []), ...(R.outbound2 || [])].map((p) => p[0] + ',' + p[1]));
  const starts = R.ambMode === 'stage' && stgRoads.length ? stgRoads : [...stgRoads, ...edgeRoads];
  const targets = ends.length ? ends : stgRoads;
  const p = pickBestPath(starts, targets, [avoidOut, null]);
  if (p.length >= 2) {
    R.inbound = p;
    tacHistRouteEval(inc);
    if (!silent) msg = '🚑 已自動規劃救護進場／接駁動線';
    tSideH = tBotH = '';
    return true;
  }
  return false;
}

// 評估消救進場道、救護進場道與主／副雙出場往醫院道的連通性、交錯衝突、路口交警／義交疏導與速度倍率
function tacHistRouteEval(inc) {
  if (!inc || !inc.hist || !inc.hist.map || !inc.hist.routes) return null;
  const H = inc.hist;
  const R = H.routes;
  const M = H.map;
  const medSp = tacHistSpaceOf(inc, 'treat');
  const med2Sp = tacHistSpaceOf(inc, 'treat2');
  const stgSp = tacHistSpaceOf(inc, 'stage');
  const medAdj = new Set(tacHistAdjRoads(medSp, inc).map((p) => p[0] + ',' + p[1]));
  const med2Adj = new Set(tacHistAdjRoads(med2Sp, inc).map((p) => p[0] + ',' + p[1]));
  const anyMedAdj = new Set([...medAdj, ...med2Adj]);
  const stgAdj = new Set(tacHistAdjRoads(stgSp, inc).map((p) => p[0] + ',' + p[1]));
  const hospMap = {};
  for (const he of M.hospExits) hospMap[he.gx + ',' + he.gy] = he;

  const fireArr = R.fireIn || [];
  const inArr = R.inbound || [];
  const outArr = R.outbound || [];
  const out2Arr = R.outbound2 || [];
  const posts = R.posts || {};

  const fireBlocked = fireArr.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]));
  const inBlocked = inArr.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]));
  const outBlocked = outArr.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]));
  const out2Blocked = out2Arr.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1]));

  const validFireIn =
    !fireBlocked &&
    fireArr.length >= 2 &&
    tacHistIsEdgeRoad(fireArr[0][0], fireArr[0][1]) &&
    (!stgSp || stgAdj.has(fireArr[fireArr.length - 1][0] + ',' + fireArr[fireArr.length - 1][1]));

  const inStartOk =
    !inBlocked &&
    inArr.length >= 2 &&
    (tacHistIsEdgeRoad(inArr[0][0], inArr[0][1]) || stgAdj.has(inArr[0][0] + ',' + inArr[0][1]));
  const inEndKey = inArr.length >= 2 ? inArr[inArr.length - 1][0] + ',' + inArr[inArr.length - 1][1] : '';
  const inEndOk =
    !inBlocked &&
    inArr.length >= 2 &&
    ((!medSp && !med2Sp) || anyMedAdj.has(inEndKey) || (R.ambMode === 'stage' && stgAdj.has(inEndKey)));
  const validIn = inStartOk && inEndOk;

  const evalOut = (arr, adjSet, sp, blocked) => {
    const directHosp =
      !blocked &&
      arr.length === 1 &&
      (!sp || adjSet.has(arr[0][0] + ',' + arr[0][1])) &&
      !!hospMap[arr[0][0] + ',' + arr[0][1]];
    const startOk = !blocked && ((arr.length >= 2 && (!sp || adjSet.has(arr[0][0] + ',' + arr[0][1]))) || directHosp);
    const endKey = arr.length >= 1 ? arr[arr.length - 1][0] + ',' + arr[arr.length - 1][1] : '';
    const hospExit = arr.length >= 2 || directHosp ? hospMap[endKey] || null : null;
    const endEdge = arr.length >= 2 && tacHistIsEdgeRoad(arr[arr.length - 1][0], arr[arr.length - 1][1]);
    return { valid: startOk && (!!hospExit || endEdge), hospExit };
  };

  const o1 = evalOut(outArr, medAdj, medSp, outBlocked);
  const o2 = med2Sp ? evalOut(out2Arr, med2Adj, med2Sp, out2Blocked) : { valid: false, hospExit: null };

  // 計算各動線間交錯點（進場與出場交錯、消救與出場交錯、兩條出場道重疊）
  const inSet = new Set(inArr.map((p) => p[0] + ',' + p[1]));
  const fireSet = new Set(fireArr.map((p) => p[0] + ',' + p[1]));
  const outSet = new Set(outArr.map((p) => p[0] + ',' + p[1]));
  const rawOverlaps = new Map();
  const markOv = (p) => {
    const k = p[0] + ',' + p[1];
    if (!rawOverlaps.has(k)) rawOverlaps.set(k, p);
  };
  for (let i = 0; i < outArr.length; i++) {
    const k = outArr[i][0] + ',' + outArr[i][1];
    if (inSet.has(k)) {
      if (i === 0 && medAdj.has(k) && inEndKey === k) continue;
      markOv(outArr[i]);
    } else if (fireSet.has(k)) {
      markOv(outArr[i]);
    }
  }
  for (let i = 0; i < out2Arr.length; i++) {
    const k = out2Arr[i][0] + ',' + out2Arr[i][1];
    if (inSet.has(k) || outSet.has(k) || fireSet.has(k)) {
      if (i === 0 && med2Adj.has(k) && inEndKey === k) continue;
      markOv(out2Arr[i]);
    }
  }

  // 若交錯路口有派駐【交通隊警員】或【義交】指揮交通，則大幅或完全化解塞車！
  const overlaps = [];
  const mitigatedOverlaps = [];
  let effectiveConflict = 0;
  for (const [k, pt] of rawOverlaps.entries()) {
    const post = posts[k];
    if (post === 'traffic') {
      mitigatedOverlaps.push(pt);
    } else if (post === 'yijiao') {
      mitigatedOverlaps.push(pt);
      effectiveConflict += 0.3;
    } else {
      overlaps.push(pt);
      effectiveConflict += 1;
    }
  }

  // 統計在任一動線上站崗的交警與義交總數（額外給予民車淨空疏導加成）
  const activeRouteKeys = new Set([...fireArr, ...inArr, ...outArr, ...out2Arr].map((p) => p[0] + ',' + p[1]));
  let activeTrafficPosts = 0;
  let activeYijiaoPosts = 0;
  for (const k in posts) {
    if (!activeRouteKeys.has(k)) continue;
    if (posts[k] === 'traffic') activeTrafficPosts++;
    else if (posts[k] === 'yijiao') activeYijiaoPosts++;
  }
  const ctrlSpeedBoost = Math.max(0.84, 1 - activeTrafficPosts * 0.055 - activeYijiaoPosts * 0.03);
  const dualBonus = o1.valid && o2.valid ? 0.88 : 1;
  const ambModeFactor = R.ambMode === 'stage' ? (validFireIn || stgSp ? 0.94 : 1) : 1;

  let flowMult = 1;
  let status = '尚未規劃消救／救護動線';
  if (inBlocked || outBlocked || out2Blocked || fireBlocked) {
    flowMult = 1.3;
    status = '🚧 動線經過封路阻斷處，請改走外環替代道';
  } else if (o1.valid && o2.valid && validIn) {
    if (overlaps.length === 0) {
      flowMult = 0.64 * ctrlSpeedBoost;
      status =
        '雙醫療分流暢通 → ' +
        (o1.hospExit ? o1.hospExit.name : '出口①') +
        '／' +
        (o2.hospExit ? o2.hospExit.name : '出口②');
    } else {
      flowMult = Math.min(1.25, (0.86 + effectiveConflict * 0.1) * ctrlSpeedBoost);
      status = '雙後送運行中（⚠ ' + overlaps.length + ' 處無交管交錯）';
    }
  } else if (validIn && (o1.valid || o2.valid)) {
    const hx = o1.hospExit || o2.hospExit;
    if (overlaps.length === 0 && hx) {
      flowMult = 0.68 * dualBonus * ambModeFactor * ctrlSpeedBoost;
      status =
        '單向循環暢通 → ' +
        hx.name +
        (mitigatedOverlaps.length ? '（交管疏導 ' + mitigatedOverlaps.length + ' 處）' : '');
    } else if (overlaps.length === 0) {
      flowMult = 0.82 * ctrlSpeedBoost;
      status = '單向分離（未對準醫院出口）';
    } else {
      flowMult = Math.min(1.38, (1.02 + effectiveConflict * 0.12) * ctrlSpeedBoost);
      status = '⚠ 動線交錯塞車（' + overlaps.length + ' 處待派交警／義交）';
    }
  } else if ((o1.valid && o1.hospExit) || (o2.valid && o2.hospExit)) {
    const hx = o1.hospExit || o2.hospExit;
    flowMult = 0.86 * ctrlSpeedBoost;
    status = '已劃出場往' + hx.name + '（尚缺救護進場道）';
  } else if (validIn) {
    flowMult = 0.94 * ctrlSpeedBoost;
    status = '已劃救護進場道（尚缺出場往醫院道）';
  } else if (validFireIn) {
    flowMult = 0.96 * ctrlSpeedBoost;
    status = '已劃消救進場道（尚待規劃醫療後送道）';
  } else if (inArr.length || outArr.length || out2Arr.length || fireArr.length) {
    flowMult = 1.05;
    status = '動線未完整銜接站點／道路出入口';
  }

  flowMult = Math.max(0.54, Math.min(1.4, flowMult));
  const fireMult = validFireIn ? Math.max(0.75, 0.88 * ctrlSpeedBoost) : 1.0;

  if (o1.valid && outArr.length >= 1) {
    const last = outArr[outArr.length - 1];
    H.evacSide = tacHistCellSide(last[0], last[1]);
  } else if (o2.valid && out2Arr.length >= 1) {
    const last = out2Arr[out2Arr.length - 1];
    H.evacSide = tacHistCellSide(last[0], last[1]);
  }

  R.metrics = {
    validFireIn,
    validIn,
    validOut: o1.valid,
    validOut2: o2.valid,
    overlaps,
    mitigatedOverlaps,
    trafficPosts: activeTrafficPosts + activeYijiaoPosts,
    hospExit: o1.hospExit,
    flowMult,
    fireMult,
    status,
  };
  return R.metrics;
}

// 一鍵智慧配置周邊空間（雙封路案自動啟用雙醫療分流＋消救進場道＋救護接駁＋雙後送出場道＋自動交管部署）
function tacHistAutoPlanMap(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H) return false;
  tacHistMapEnsure(inc);
  const M = H.map;
  // 記住原本站點位置：同一站留在原空間時保留搭設進度
  /** @type {Record<string, string>} */
  const prev = {};
  /** @type {Record<string, number>} */
  const prevRdy = {};
  for (const sp of M.spaces) {
    for (const k of sp.stations) {
      prev[k] = sp.id;
      prevRdy[k] = tacHistRdy(sp, k);
    }
    sp.stations = [];
    sp.police = 0;
  }
  if (H.want) {
    for (const k of Object.keys(H.want)) if (H.want[k].auto) delete H.want[k];
  }

  const scoreSpace = (sp, stnKey) => {
    if (!sp.accepts.includes(stnKey) || sp.stations.length >= sp.size) return -999;
    if (tacHistSvOf(sp) === 3) return -999;
    // 玩家已預定的站點不重排
    if (H.want && H.want[stnKey]) return -999;
    if (stnKey === 'treat2' && sp.stations.includes('treat')) return -999;
    const ws = tacHistWindStatus(inc, sp.side);
    let sc = 0;
    if (stnKey === 'icp' || stnKey === 'treat' || stnKey === 'treat2' || stnKey === 'rehab') {
      sc += ws === 'up' ? 35 : ws === 'cross' ? 12 : sp.indoor ? 4 : -40;
      if ((stnKey === 'treat' || stnKey === 'treat2') && (sp.ty === 'clinic' || sp.ty === 'stationhall')) sc += 24;
      if (stnKey === 'rehab' && (tacHistShopOf(sp) || {}).reh) sc += 14;
      if (sp.indoor) sc += 8;
    }
    if (stnKey === 'treat2') {
      // 第二醫療站優先落在主醫療站對側，利於雙封路分流兩條獨立後送路線
      const med1 = M.spaces.find((s) => s.stations.includes('treat'));
      if (med1) {
        const d = tacHistGridDist(sp, med1);
        sc += d >= 4 ? 26 : d >= 2 ? 10 : -20;
        if (sp.side !== med1.side) sc += 16;
      }
    }
    if (stnKey === 'media') {
      sc += sp.exposure === 'high' ? 32 : sp.exposure === 'mid' ? 12 : -5;
      if (ws === 'down') sc -= 12;
      if (sp.stations.includes('morgue')) sc -= 80;
    }
    if (stnKey === 'morgue') {
      sc += sp.exposure === 'low' ? 38 : sp.exposure === 'mid' ? 5 : -50;
      if (sp.stations.includes('media') || sp.stations.includes('family')) sc -= 90;
    }
    if (stnKey === 'family') {
      sc += sp.indoor ? 26 : 0;
      sc += sp.exposure === 'low' ? 24 : sp.exposure === 'mid' ? 6 : -20;
      if (sp.ty === 'hall' || sp.ty === 'terminal' || sp.ty === 'stationhall') sc += 14;
      if (sp.stations.includes('morgue')) sc -= 90;
    }
    if (stnKey === 'lz') {
      sc += sp.ty === 'pier' || sp.ty === 'stadium' || sp.ty === 'containeryard' ? 34 : 18;
      sc += sp.size >= 3 ? 12 : 0;
      sc -= sp.exits * 2;
    }
    if (stnKey === 'stage') {
      sc += sp.ty === 'parking' ? 28 : sp.ty === 'school' || sp.ty === 'stadium' ? 22 : 8;
      sc += ws === 'down' ? -10 : 8;
    }
    if (stnKey === 'air') {
      sc += ws === 'up' ? 14 : 4;
      const medSp = M.spaces.find((s) => s.stations.includes('treat'));
      const rehSp = M.spaces.find((s) => s.stations.includes('rehab'));
      if (medSp) sc -= tacHistGridDist(sp, medSp) * 7;
      if (rehSp) sc -= tacHistGridDist(sp, rehSp) * 5;
      sc -= tacHistGridDist(sp, null) * 4;
    }
    sc += (sp.size - sp.stations.length) * 3;
    // 已勘查可用的空間省下勘查時間；原地不動省下重新搭設
    const sv = tacHistSvOf(sp);
    sc += sv === 2 ? 14 : sv === 1 ? 6 : 0;
    if (prev[stnKey] === sp.id) sc += prevRdy[stnKey] >= 1 ? 30 : 10;
    return sc;
  };

  const dualBlock = (M.blockedRoads && M.blockedRoads.length >= 2) || tacHistBoards(inc).length >= 3;
  const order = ['icp', 'treat'];
  if (dualBlock) order.push('treat2');
  order.push('rehab', 'stage', 'air', 'family', 'media', 'lz');
  if (H.morgue.open || H.morgue.exposed > 0 || H.morgue.bodies > 0) order.push('morgue');
  for (const k of order) {
    const best = M.spaces.slice().sort((a, b) => scoreSpace(b, k) - scoreSpace(a, k))[0];
    if (best && scoreSpace(best, k) > -500) {
      best.stations.push(k);
    }
  }
  // 未勘查的空間先派員勘查，完成後再重新配置；已勘查的直接進駐並開始搭設
  for (const sp of M.spaces) {
    if (!sp.rdy) sp.rdy = {};
    if (tacHistSvOf(sp) !== 2) {
      for (const k of sp.stations) {
        tacHistWant(inc, k, sp.id, 1);
        // 原本已在運作的站點先留在原地，新空間勘查完成再重新配置
        const old = prev[k] && M.spaces.find((s) => s.id === prev[k]);
        if (old && !old.stations.includes(k)) {
          old.stations.push(k);
          if (!old.rdy) old.rdy = {};
          if (prevRdy[k] < 1) old.rdy[k] = prevRdy[k];
        }
      }
      sp.stations = [];
    }
    for (const k of sp.stations) if (prev[k] !== sp.id) sp.rdy[k] = 0;
    for (const k of Object.keys(sp.rdy)) if (!sp.stations.includes(k)) delete sp.rdy[k];
  }

  let polLeft = tacHistPoliceCap(inc);
  const occupied = M.spaces
    .filter((s) => s.stations.length > 0)
    .sort(
      (a, b) =>
        (b.stations.includes('treat') || b.stations.includes('lz') ? 2 : 0) -
          (a.stations.includes('treat') || a.stations.includes('lz') ? 2 : 0) ||
        tacHistSpacePolNeed(b) - tacHistSpacePolNeed(a),
    );
  for (const sp of occupied) {
    if (polLeft <= 0) break;
    const take = Math.min(polLeft, tacHistSpacePolNeed(sp));
    sp.police = take;
    polLeft -= take;
  }

  tacHistSyncStations(inc);

  // 依序自動規劃：主出場① -> 副出場②（若有第二醫療站）-> 救護進場／接駁 -> 消救進場（絕不留空路徑）
  H.routes.fireIn = [];
  H.routes.inbound = [];
  H.routes.outbound = [];
  H.routes.outbound2 = [];
  tacHistRouteAutoOne(inc, 'out', true);
  if (tacHistSpaceOf(inc, 'treat2')) tacHistRouteAutoOne(inc, 'out2', true);
  tacHistRouteAutoOne(inc, 'in', true);
  tacHistRouteAutoOne(inc, 'fireIn', true);
  tacHistAutoPostTraffic(inc, true);
  tacHistRouteEval(inc);

  if (!silent) {
    msg = dualBlock
      ? '已針對雙封路／大型戰區完成雙醫療站分流、消救／救護四層動線與路口交管配置'
      : '已依風向、雙環封路地形與交管人力完成全戰區站點與分層動線配置';
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 取得實際可用的進場、出場或消救道路折線（支援 'fireIn' | 'in' | 'out' | 'out2'，玩家手拉優先，否則 BFS 補算）
function tacHistGetStreetPath(inc, dir, hospIdx, bayIdx) {
  const H = inc && inc.hist;
  if (!H || !H.map) return [];
  const R = H.routes;
  const cleanPath = (arr) =>
    arr && arr.length >= 2 && !arr.some((p) => tacHistIsRoadBlocked(inc, p[0], p[1])) ? arr : null;

  if (dir === 'fireIn') {
    const p = cleanPath(R && R.fireIn);
    if (p) return p;
    const stgSp = tacHistSpaceOf(inc, 'stage');
    const stgR = tacHistAdjRoads(stgSp, inc)[0] || [2, 6];
    const p2 = tacHistRoadBFS(2, 7, stgR[0], stgR[1], null, inc);
    return p2.length >= 2
      ? p2
      : [
          [2, 7],
          [2, 6],
          [2, 5],
        ];
  }
  if (dir === 'out2') {
    const p = cleanPath(R && R.outbound2);
    if (p) return p;
  }
  if (dir === 'out') {
    if (bayIdx === 2) {
      const p2 = cleanPath(R && R.outbound2);
      if (p2) return p2;
    }
    const p = cleanPath(R && R.outbound);
    if (p) return p;
  }
  if (dir === 'in') {
    const p = cleanPath(R && R.inbound);
    if (p) {
      // 若走集結區模式且進場道只畫到集結區，或去第二醫療站，視情況銜接至目標醫療站
      const tgtSp = bayIdx === 2 ? tacHistSpaceOf(inc, 'treat2') : tacHistSpaceOf(inc, 'treat');
      const tgtR = tacHistAdjRoads(tgtSp, inc);
      const end = p[p.length - 1];
      if (tgtR.length && !tgtR.some((r) => r[0] === end[0] && r[1] === end[1])) {
        const ext = tacHistRoadBFS(end[0], end[1], tgtR[0][0], tgtR[0][1], null, inc);
        if (ext.length >= 2) return [...p, ...ext.slice(1)];
      }
      return p;
    }
  }

  const medSp = (bayIdx === 2 && tacHistSpaceOf(inc, 'treat2')) || tacHistSpaceOf(inc, 'treat');
  const medRoads = medSp
    ? tacHistAdjRoads(medSp, inc)
    : [
        [2, 2],
        [5, 2],
        [2, 5],
        [5, 5],
      ];
  if (!medRoads.length) return [];
  const mRoad = medRoads[0];
  if (dir === 'in') {
    const stgSp = tacHistSpaceOf(inc, 'stage');
    const stgRoads = stgSp
      ? tacHistAdjRoads(stgSp, inc)
      : [
          [2, 7],
          [5, 7],
        ];
    const start = stgRoads[0] || [2, 7];
    const p = tacHistRoadBFS(start[0], start[1], mRoad[0], mRoad[1], null, inc);
    return p.length >= 2 ? p : [[2, 7], [2, 6], [2, 5], mRoad];
  }
  const he = H.map.hospExits.find((x) => x.hospIdx === hospIdx) ||
    H.map.hospExits[bayIdx === 2 && H.map.hospExits.length > 1 ? 1 : 0] ||
    H.map.hospExits[0] || { gx: 5, gy: 0 };
  const p = tacHistRoadBFS(mRoad[0], mRoad[1], he.gx, he.gy, null, inc);
  return p.length >= 2 ? p : [mRoad, [5, 1], [5, 0]];
}
