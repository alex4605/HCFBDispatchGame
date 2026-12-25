// @ts-check
// 歷史案件：一鍵配置站點、後送動線與交管
'use strict';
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
  // 這套動線是智慧配置畫的：穩妥，但總指揮調度分不給滿分（tacHistReport）
  H.routes.auto = 1;
  tacHistRouteEval(inc);

  if (!silent) {
    msg = dualBlock
      ? '已針對雙封路／大型戰區完成雙醫療站分流、消救／救護四層動線與路口交管配置'
      : '已依風向、雙環封路地形與交管人力完成全戰區站點與分層動線配置';
  }
  tTopH = tSideH = tBotH = '';
  return true;
}
