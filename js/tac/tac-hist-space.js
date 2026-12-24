// 歷史案件：周邊空間管制與站點擺放
'use strict';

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
    const pool = ['school', 'parking', 'plaza', 'clinic', 'shop', 'hall', 'park', 'underpass', 'shop', 'parking'];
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

    // 商家種類依案件輪替，同一案的兩家店不重複
    const shopKs = Object.keys(TAC_HIST_SHOPS);
    let shopI = Math.abs(idNum * 5 + Math.round(inc.x || 0) * 3 + Math.round(inc.y || 0));
    const spaces = pickedSlots.map((sl, i) => {
      const ty = types[i];
      const shop = ty === 'shop' ? shopKs[(shopI += 4) % shopKs.length] : undefined;
      const def = shop ? { ...TAC_HIST_SPACES.shop, ...TAC_HIST_SHOPS[shop] } : TAC_HIST_SPACES[ty];
      const side = sl[2] || tacHistCellSide(sl[0], sl[1]);
      return {
        id: 'sp_' + i,
        gx: sl[0],
        gy: sl[1],
        side,
        ty,
        shop,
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
    H.family = { waiting: 0, reunited: 0, intrusionRisk: 0, cd: 0 };
  }
  if (!H.lz) {
    H.lz = { heli: { st: 'idle', p: 0, mode: '', cd: 0, pid: null, airliftN: 0 } };
  }
  if (!H.vol) {
    H.vol = { total: 4, pool: 4, asg: { med: 0, rehab: 0, family: 0 }, musterT: 16, max: 12 };
  }
  if (!H.rehabLog) H.rehabLog = [];
  if (!H.chatter) H.chatter = { nextT: 6, idx: 0, last: null };
  if (!H.stnView) H.stnView = null;
  if (!H.drag) H.drag = null;

  // 若尚未放置任何站點，將集結區預先對齊至合適停車場／操場／空地
  if (!H.map.inited) {
    H.map.inited = 1;
    const arr = H.stageSide || 's';
    const okS = H.map.spaces.filter((s) => s.accepts.includes('stage') && !histSvFail(inc.id, s)),
      stgSp = okS.find((s) => s.side === arr) || okS[0];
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

// 檢查站點是否可放置於指定空間；回傳 { ok, why, warn }
function tacHistCanPlace(inc, stnKey, space) {
  if (!space) return { ok: false, why: '找不到目標空間' };
  const meta = tacHistStnMeta(stnKey);
  if (!meta) return { ok: false, why: '未知站點類型' };
  if (tacHistSvOf(space) === 3) {
    return { ok: false, why: space.name + '：' + tacHistNoWhy(space) };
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
  if (stnKey === 'lz' || space.stations.includes('lz')) {
    const vm = tacHistVenueM(space);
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
      if (k === 'stage')
        H.stageSide = tacHistStageSpSide(inc) || sp.side; // 已預定搬遷的以新位置為準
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
          B.st[k] = { u: repUid, side: sp.side, t: S.t, staff: 0, histOv: 1 };
        } else {
          B.st[k].side = sp.side;
          B.st[k].histOv = 1;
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
function tacHistRemoveStation(inc, stnKey) {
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
  if (meta) {
    msg = '已撤除「' + meta.n + '」';
    radio(inc, '總指揮', meta.n + '已自周邊空間撤收。');
  }
  tTopH = tSideH = tBotH = '';
  return true;
}

// 調整某空間的警力管制配置（delta = +1 / -1）
function tacHistAdjPolice(inc, spaceId, delta) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return false;
  const sp = H.map.spaces.find((s) => s.id === spaceId);
  if (!sp) return false;
  const cap = tacHistPoliceCap(inc);
  const used = tacHistPoliceUsed(H);
  if (delta > 0) {
    if (used >= cap) {
      msg = '可用管制警力已達上限（' + used + '/' + cap + ' 組），可於右側申請保安大隊或等待時間增援';
      return false;
    }
    sp.police = (sp.police || 0) + 1;
  } else if (delta < 0) {
    if (!(sp.police > 0)) return false;
    sp.police--;
  }
  msg = sp.name + ' 警力管制調整為 ' + sp.police + ' 組（建議 ' + tacHistSpacePolNeed(sp) + ' 組）';
  tSideH = tBotH = '';
  return true;
}
