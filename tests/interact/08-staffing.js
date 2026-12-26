// 互動回歸測試 63～66：分隊編制與火警編組、消防役男、例行外出與改派、分隊士氣與親自慰問
'use strict';

const { check, createAppSandbox } = require('./harness');

// 63. 編制只有滿編的 2/3（鄉間 1/2）；火警編組：排後面的車替排前面、還在隊的車留人，救護車保留人力可切換；設定只在玩家調整時寫入
const staff63 = (() => {
  const sb = createAppSandbox({ seed: 63 });
  return sb.run(`(() => {
    const o = {};
    const has = (k, f) => S.units.some((u) => u.si === k && hrCounted(u) && f(u));
    const ur = [...Array(S.nst).keys()].find(
      (k) =>
        !hrPortSi(k) &&
        hrStationSeats(k) >= 15 &&
        civSectorOfStation(SPOT[k].n) === 'urban' &&
        has(k, (u) => u.code === '11') &&
        has(k, (u) => isAmb(u)) &&
        has(k, (u) => u.code === '16'),
    );
    const ru = [...Array(S.nst).keys()].find((k) => hrStationSeats(k) >= 10 && civSectorOfStation(SPOT[k].n) === 'rural');
    hrEnsure();
    const full = (k) => Math.ceil(hrStationSeats(k) * HR_AUTH_K);
    o.urban = Math.abs(S.hr.st[ur].auth / full(ur) - 2 / 3) < 0.06;
    o.rural = ru === undefined || Math.abs(S.hr.st[ru].auth / full(ru) - 1 / 2) < 0.08 || S.hr.st[ru].auth === 6;
    o.noCfg = !S.stnCfg;
    const cfg = stnCfgGet(ur);
    o.order = cfg.order[0] === '11' && cfg.amb === true && !S.stnCfg;
    // 排序較後的車：要替排最前面、還在隊的那台留人
    const us = S.units.filter((u) => u.si === ur && hrCounted(u));
    const top = us.find((u) => u.code === cfg.order[0]);
    const low = us.find((u) => !isAmb(u) && cfg.order.indexOf(u.code) > 0);
    const amb = us.find((u) => isAmb(u));
    o.resLow = !!low && hrReserve(low) >= hrNeed(top, false);
    o.resAmb = !!amb && hrReserve(amb) === 0;
    // 往前排之後，原本排後面的車不必再替它留人
    stnAct('up', ur, low.code);
    while (stnCfgGet(ur).order[0] !== low.code) stnAct('up', ur, low.code);
    o.moved = stnCfgGet(ur).order[0] === low.code && !!S.stnCfg && hrReserve(low) <= hrNeed(amb, false);
    // 救護車保留人力關掉後，不再替救護車留人
    const r1 = hrReserve(top);
    stnAct('amb', ur);
    o.ambOff = stnCfgGet(ur).amb === false && hrReserve(top) < r1;
    stnAct('reset', ur);
    o.reset = !S.stnCfg[ur];
    o.html = stnCfgHTML(ur).includes('火警出車順序');
    o.ok = o.urban && o.rural && o.noCfg && o.order && o.resLow && o.resAmb && o.moved && o.ambOff && o.reset && o.html;
    return o;
  })()`);
})();
check(
  '63. 分隊編制只有滿編的 2/3（鄉間 1/2）；火警編組：排後面的車替排前面還在隊的車留人、救護車保留人力可切換、可恢復預設',
  staff63.ok,
  staff63,
);

// 64. 消防役男：每分隊 1～4 名（鄉間最多 2）；一般救護可多帶一名役男（三人編組、不佔隊員人力），至少留一名顧值班台
const sub64 = (() => {
  const sb = createAppSandbox({ seed: 64 });
  return sb.run(`(() => {
    const o = {};
    const ns = [];
    for (let si = 0; si < S.nst; si++) if (stnSubN(si)) ns.push(stnSubN(si));
    o.range = ns.length > 5 && ns.every((n) => n >= 1 && n <= 4);
    o.rural = [...Array(S.nst).keys()].every((k) => civSectorOfStation(SPOT[k].n) !== 'rural' || stnSubN(k) <= 2);
    const si = [...Array(S.nst).keys()].find((k) => stnSubN(k) >= 2 && S.units.some((u) => u.si === k && u.code === '91'));
    const u = S.units.find((x) => x.si === si && x.code === '91');
    let got = false;
    for (let k = 0; k < 40 && !got; k++) {
      crewDown(u);
      crewUp(u, 'BLS');
      got = !!u.sub;
    }
    o.ride = got && u.crew === 3 && hrSeatsOf(u) === 2;
    u.st = 'go';
    o.keepDesk = stnSubN(si) - stnSubOut(si) >= 1;
    // 只剩一名時不再跟車
    const save = stnSubN;
    stnSubN = () => 1;
    o.oneStays = !stnSubCanRide(si);
    stnSubN = save;
    crewDown(u);
    u.st = 'idle';
    o.ok = o.range && o.rural && o.ride && o.keepDesk && o.oneStays;
    return o;
  })()`);
})();
check(
  '64. 消防役男：每分隊 1～4 名（鄉間最多 2），一般救護可多帶一名役男（三人、不佔隊員人力），至少留一名顧值班台',
  sub64.ok,
  sub64,
);

// 65. 例行外出：白天各分隊開車出去（依分隊類型），不列在案件清單；外出中的車可以直接改派
const rt65 = (() => {
  const sb = createAppSandbox({ seed: 65 });
  return sb.run(`(() => {
    const o = {};
    o.kinds = stnRtKinds(SPOT.findIndex((s) => s.n === '特一')).length === 0;
    const ru = [...Array(S.nst).keys()].find((k) => civSectorOfStation(SPOT[k].n) === 'rural');
    o.rural = ru === undefined || stnRtKinds(ru).includes('mtnw');
    const si = [...Array(S.nst).keys()].find((k) => stnRtKinds(k).length && S.units.some((u) => u.si === k && u.code === '警'));
    let d = null;
    for (let k = 0; k < 30 && !d; k++) d = stnRtTry(si);
    o.made = !!d && d.rt && d.si === si;
    const u = d && S.units.find((x) => x.id === d.unit);
    o.left = !!u && u.st === 'dgo' && stnRtOf(u) === d;
    o.notListed = !callsHTML().includes(d.n);
    for (let k = 0; k < 800 && u.st !== 'duty'; k++) step(0.05); // 路上會等紅燈，給 40 秒
    o.onDuty = u.st === 'duty';
    const inc = spawn({ k: 'mfire', where: (x, y) => Math.abs(x - u.x) + Math.abs(y - u.y) <= 8 });
    o.div = !!inc && send(inc, u, 'BLS') && u.inc === inc.id && u.turn < 3 && !S.duties.includes(d);
    o.ok = o.kinds && o.rural && o.made && o.left && o.notListed && o.onDuty && o.div;
    return o;
  })()`);
})();
check('65. 例行外出：白天分隊開車出去（依分隊類型），不列在案件清單；外出中的車可以直接改派', rt65.ok, rt65);

// 66. 分隊士氣：只有殉職、受傷、國賠等大事會讓單一分隊偏低，隨時間回來；每件事只能親自慰問一次
const mor66 = (() => {
  const sb = createAppSandbox({ seed: 66 });
  return sb.run(`(() => {
    const o = {};
    hrEnsure();
    const si = 3;
    o.none = stnMorOff(si) === 0 && !S.stnMor;
    S.hr.st[si].staff = 60;
    const on0 = hrShift(si).on;
    stnMorEv(si, 'lodd', '同袍殉職');
    const v0 = stnMorOff(si);
    o.ev = v0 <= -14;
    // 出過大事的分隊請假的人多一點
    o.leave = hrShift(si).on < on0;
    o.info = !!stnMorCondInfo(si);
    o.cond = stnAct('cond', si) && stnMorOff(si) > v0 && !stnMorCondInfo(si);
    o.once = stnAct('cond', si) === false;
    S.day += 30;
    o.decay = stnMorOff(si) > -2;
    o.ok = o.none && o.ev && o.leave && o.info && o.cond && o.once && o.decay;
    return o;
  })()`);
})();
check('66. 分隊士氣：殉職、受傷、國賠讓單一分隊偏低並隨時間回來；每件事只能親自慰問一次', mor66.ok, mor66);

// 67. 分隊常訓與科室作息：常訓依車種；特搜天天練繩索；科室午休關燈、晚上下班（畫面只讀，不動模擬亂數）
const dr67 = (() => {
  const sb = createAppSandbox({ seed: 67 });
  return sb.run(`(() => {
    const o = {};
    const usar = SPOT.findIndex((p) => /^特/.test(p.n));
    o.usar = usar >= 0 && stnDrillKinds(usar).includes('rope') && !!stnDrillOf(usar);
    const haz = SPOT.findIndex((p, si) => S.units.some((u) => u.si === si && u.code === '51'));
    o.haz = haz < 0 || stnDrillKinds(haz).includes('haz');
    let all = true;
    for (let si = 0; si < SPOT.length; si++) {
      const k = stnDrillOf(si);
      if (k && k !== 'cppe' && !stnDrillKinds(si).includes(k)) all = false;
    }
    o.valid = all;
    o.modes = hqOffMode('sec', 490) === 'brief' && hqOffMode('sec', 750) === 'nap' && hqOffMode('sec', 1300) === 'night' &&
      hqOffMode('sec', 1100) === 'ot';
    o.ok = o.usar && o.haz && o.valid && o.modes;
    return o;
  })()`);
})();
check('67. 分隊常訓依車種（特搜天天練繩索）；局本部科室有晨會、午休、加班、下班作息', dr67.ok, dr67);

// 68. 救生艇要拖車才能出勤、一起到場；沒有 71 吊臂要人力推艇下水較久；雲梯與化災常訓時車輛報停，可按復歸中斷
const tow68 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    const b = S.units.find((u) => u.code === '艇');
    const tows = S.units.filter((u) => u.si === b.si && BOAT_TOW_CODES.includes(u.code));
    const inc = spawn({ k: 'ship', where: (x, y) => Math.abs(x - b.x) + Math.abs(y - b.y) <= 14 });
    const st0 = tows.map((t) => t.st);
    tows.forEach((t) => (t.st = 'oos'));
    o.noTow = !send(inc, b) && nearest(inc, ['艇']) !== b;
    tows.forEach((t, i) => (t.st = st0[i]));
    o.sent = send(inc, b);
    const tw = S.units.find((u) => u.id === b.towBy);
    o.hitch = !!tw && tw.inc === inc.id;
    let far = 0, arr = -1, ok = -1;
    for (let k = 0; k < 4000 && ok < 0; k++) {
      step(0.05);
      if (b.st === 'go' && tw.st === 'go') far = Math.max(far, Math.hypot(b.x - tw.x, b.y - tw.y));
      if (arr < 0 && b.st === 'work') arr = S.t;
      if (arr >= 0 && onDuty(b)) ok = S.t;
    }
    o.together = far < 1;
    o.launch = ok - arr >= BOAT_LAUNCH_S - 0.5;
    // 雲梯常訓報停
    const lad = S.units.find((u) => u.code === '21' || u.code === '31');
    for (let d = 0; d < 60; d++) {
      S.day = d;
      if (stnDrillOf(lad.si) === 'ladder') break;
    }
    o.ladDay = stnDrillOf(lad.si) === 'ladder';
    S.drl = null;
    for (const v of S.units) if (v.si === lad.si && v.st !== 'idle' && STN_DRILL_CODES.ladder.includes(v.code)) v.st = 'idle';
    S.t = S.t - (S.t % DAY_LEN) + ((620 - GAME_DAY_START_MIN + 1440) % 1440) * (DAY_LEN / 1440);
    o.m = gameMinOfDay();
    stnDrillTick();
    const held = S.units.find((v) => v.si === lad.si && stnDrillHeld(v));
    o.held = !!held && stnDrillNow(lad.si) === 'ladder' && oosCanReturn(held);
    o.ok = o.noTow && o.sent && o.hitch && o.together && o.launch && o.ladDay && o.held;
    return o;
  })()`);
})();
check('68. 救生艇要拖車才能出勤並一起到場、人力推艇下水較久；雲梯常訓時車輛報停且可復歸', tow68.ok, tow68);

// 69. 派車支援外縣市：先在分隊整裝，再沿道路開到地圖邊界（東部縣市走東界、其餘走北界）離開轄區，時間到由同一邊界開回分隊
const mr69 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    o.sideE = mrSide('南屏縣') === 'e' && mrSide('洄瀾縣') === 'e';
    o.sideN = mrSide('中都市') === 'n' && mrSide('府城市') === 'n';
    const r = { id: 999001, from: '中都市', n: '大樓火災', need: [{ c: '11', n: 1 }], rep: 6, left: 120, dur: 60, sent: 0, us: [] };
    S.mr = [r];
    o.sent = mrSend(r);
    const u = S.units.find((v) => v.id === r.us[0]);
    const st = SPOT[u.si];
    o.prep = u.st === 'away' && u.awPh === 'out' && u.turn > 0 && stnLeave(u) && !mrOnRoad(u);
    const E = mrEdge('n');
    let road = 0, far = -1, inb = -1, home = -1, minD = 1e9;
    for (let k = 0; k < 60000 && home < 0; k++) {
      step(0.1);
      if (mrOnRoad(u)) road++;
      if (u.awPh === 'out' || u.awPh === 'in') minD = Math.min(minD, Math.hypot(u.x - E.x[0], u.y - E.x[1]));
      if (far < 0 && u.awPh === 'far') far = S.t;
      if (inb < 0 && u.awPh === 'in') inb = S.t;
      if (u.st === 'idle') home = S.t;
    }
    o.road = road > 10;
    o.reachedEdge = minD < 1.01;
    o.order = far > 0 && inb > far && home > inb;
    o.atStn = Math.round(u.x) === st.x[0] && Math.round(u.y) === st.x[1];
    o.done = !S.mr.length;
    o.ok = o.sideE && o.sideN && o.sent && o.prep && o.road && o.reachedEdge && o.order && o.atStn && o.done;
    return o;
  })()`);
})();
check('69. 支援外縣市的車由車庫整裝出發、沿路開到北界／東界離開轄區，結束後由同一邊界開回分隊', mr69.ok, mr69);

// 70. 保養廠：車位滿了依送廠先後排隊、排隊中修理時間不動；擴建扣工程費、施工中不能重複發包，跨日完工後車位增加、排隊的車開始施工；維護費併入廳舍維護
const dep70 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    const us = S.units.filter((u) => u.st === 'idle' && u.code !== '艇').slice(0, 5);
    us.forEach((u, i) => { u.st = 'oos'; u.oosT = 999; u.oosReason = '故障送修'; S.t += 0.01; depotTick(); });
    const D0 = depotState();
    o.bays0 = D0.bays === 3 && D0.on.length === 3 && D0.q.length === 2;
    o.fifo = D0.q[0] === us[3] && D0.q[1] === us[4];
    const t4 = us[4].oosT;
    step(1);
    o.waitFrozen = us[4].oosT === t4 && us[0].oosT < 999;
    S.money = 5000;
    const b0 = econDailyBudget(S.day, S.rep, S.nst).bld;
    o.err0 = depotExpand() === '';
    o.paid = S.money === 5000 - DEPOT_TIERS[1].cost;
    o.noDouble = depotExpand() === '擴建工程施工中';
    const dn = S.depotBuild.done;
    o.stillThree = depotBays() === 3;
    for (let k = 0; k < 20000 && S.day <= dn; k++) step(0.5);
    const D1 = depotState();
    o.done = S.depotLv === 1 && !S.depotBuild && D1.bays === 5 && D1.on.includes(us[3]) && D1.on.includes(us[4]);
    o.upkeep = econDailyBudget(S.day, S.rep, S.nst).bld - b0 === DEPOT_TIERS[1].upkeep;
    S.money = 0;
    o.poor = /經費不足/.test(depotExpand());
    o.ok = o.bays0 && o.fifo && o.waitFrozen && o.err0 && o.paid && o.noDouble && o.stillThree && o.done && o.upkeep && o.poor;
    return o;
  })()`);
})();
check(
  '70. 保養廠車位滿就排隊（修理時間暫停）；擴建扣款、不重複發包、跨日完工後車位 3 → 5，排隊車開始施工並加計維護費',
  dep70.ok,
  dep70,
);

// 71. 分隊編制調整：下修員額進局內機動員額、超編的人調往缺人的分隊；上修先用機動員額，不夠的缺口送議會核增
const est71 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    const H = hrEnsure();
    const sis = [];
    for (let si = 0; si < S.nst && sis.length < 3; si++) if (!hrPortSi(si) && H.st[si] && H.st[si].auth >= 12) sis.push(si);
    const [a, b, c] = sis;
    const tot0 = H.st.reduce((n, s) => n + (s ? s.staff : 0), 0);
    const A0 = hrEstGet(a), B0 = hrEstGet(b), C0 = hrEstGet(c);
    // 下修 a 三人：核定 -3、機動員額 +3，現員總數不變
    hrEstSet(a, -3);
    o.down = H.st[a].auth === A0.auth - 3 && H.pool === 3 && H.st[a].tgt === A0.tgt - 3;
    o.keepStaff = H.st.reduce((n, s) => n + (s ? s.staff : 0), 0) === tot0;
    // 上修 b 兩人：用機動員額，馬上核定
    hrEstSet(b, 2);
    o.usePool = H.st[b].auth === B0.auth + 2 && H.pool === 1;
    // 上修 c 五人：機動員額只剩 1，其餘 4 人成為待議會核增的缺口
    hrEstSet(c, 5);
    o.gap = H.st[c].auth === C0.auth + 1 && H.pool === 0 && hrWant(c) - H.st[c].auth === 4;
    o.req = hrReqAmount('need').gap >= 4;
    // 議會關係良好時審議核增
    S.hz = S.hz || {};
    S.hz.rel = Object.assign(S.hz.rel || {}, { pol: 90 });
    H.req = 'need';
    hrCouncil();
    o.council = H.st[c].auth === hrEstGet(c).tgt;
    // 恢復預設
    hrEstSet(c, 0);
    o.reset = H.st[c].tgt === undefined;
    // 存檔保留目標編制與機動員額
    const snap = saveSnapshot();
    o.saved = snap.s.hr.st[a].tgt === A0.tgt - 3 && 'pool' in snap.s.hr;
    o.ok = sis.length === 3 && o.down && o.keepStaff && o.usePool && o.gap && o.req && o.council && o.reset && o.saved;
    return o;
  })()`);
})();
check('71. 分隊編制：下修進局內機動員額、上修先用機動員額，缺口送議會審議核增；目標編制隨存檔保存', est71.ok, est71);

// 72. 車隊共通化與預算連動：同規格車越多保養費與送修時間越低；車隊平均造價提高捐贈額度；新設分隊依模板編列預算並以模板交車
const flt72 = (() => {
  const sb = createAppSandbox({ seed: 6 });
  return sb.run(`(() => {
    const o = {};
    const u0 = S.units.find((u) => u.code === '11' && fleetCounted(u));
    const f0 = fleetCommonFac(u0), m0 = fleetMaintOf(u0), r0 = fleetRepairT(u0, 1200);
    for (let k = 0; k < 4; k++) {
      const x = addU(u0.si, '11', false);
      vehApplyToUnit(x, u0.cfg);
    }
    const f1 = fleetCommonFac(u0);
    o.n = [f0.n, f1.n];
    o.cheaper = f1.cost < f0.cost && fleetMaintOf(u0) < m0 && f1.cost >= 1 - FLEET_COMMON_COST;
    o.faster = fleetRepairT(u0, 1200) < r0;
    // 捐贈：同一組亂數，車隊平均造價 ×1.5 時預算也跟著放大
    const p0 = econFleetPremium();
    rngSeed(11);
    const d0 = econPickDonation(150);
    const tv = vehTotalValue;
    vehTotalValue = (u) => ((CODE[u.code] && CODE[u.code].c) || 0) * 1.5;
    o.prem = econFleetPremium();
    rngSeed(11);
    const d1 = econPickDonation(150);
    vehTotalValue = tv;
    o.don = [d0.budget, d1.budget];
    o.donUp = o.prem === 1.5 && d1.budget > d0.budget && Math.abs(d1.budget - (d0.budget / p0) * 1.5) <= 15;
    // 新設分隊：模板加了選配 → 預算上升，成立後交的車就是模板規格
    const c0 = econNewStationCost();
    const tpl = vehFactoryCfg('11', true);
    VEH_STORE.templates['11'] = vehCloneCfg(tpl);
    VEH_STORE.autoApply['11'] = true;
    const c1 = econNewStationCost();
    o.cost = [c0.total, c1.total, c1.extra];
    o.costUp = c1.extra > 0 && c1.total === c0.total + c1.extra;
    S.money = c1.total + 100;
    const si = S.nst;
    // 發包當下扣款，工期滿才成立
    newStPick(SPOT[si].n, true);
    handleHqClick({ newst: '1' });
    o.work = S.nst === si && S.money === 100 && stnWips().length === 1;
    S.day = stnWips()[0].due; stnBuildDaily();
    const nu = S.units.find((u) => u.si === si && u.code === '11');
    o.paid = S.nst === si + 1 && S.money === 100;
    o.tplCar = !!nu && vehSameCfg(nu.cfg, vehNormalizeCfg('11', tpl));
    o.ok = o.work && o.cheaper && o.faster && o.donUp && o.costUp && o.paid && o.tplCar;
    return o;
  })()`);
})();
check(
  '72. 同規格車越多保養費越低、送修越快；車隊平均造價提高捐贈額度；新設分隊依車輛模板編列預算並以模板交車',
  flt72.ok,
  flt72,
);

// 73. 火場聲音：住警器在火勢還小時響、入室小組按下靜音後不再響；燃燒物與射水方式決定聲部（合成材料、蒸汽、泡沫、大口徑水柱）
const snd73 = (() => {
  const sb = createAppSandbox({ seed: 9 });
  return sb.run(`(() => {
    const o = {};
    S.spawn = 999;
    const inc = spawnK({ k: 'mfire' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 40; t++) step(0.05);
    const B = inc.tac;
    if (!B) return { ok: false, why: 'notac' };
    for (let t = 0; t < 8000 && !B.sq.length; t++) step(0.05); // 最先到的可能是救護車，等第一個消防小組
    for (const x of B.cells) { x.h = 0; x.wet = 0; x.li = 0; x.deep = 0; }
    const x = B.cells.find((c) => c.ty === 'room');
    x.h = 0.3;
    x.k = 'shelf';
    o.ring = tacAlarmRinging(B) && sirenAmbTac(B).smoke === 1;
    const q = B.sq.find((s) => !s.down) || B.sq[0];
    q.f = x.f; q.c = x.c; q.down = 0;
    const btn = document.createElement('button');
    btn.dataset.talarm = '1';
    document.getElementById('tac').appendChild(btn);
    btn.click();
    o.off = B.alarmOff === 1 && !tacAlarmRinging(B) && !sirenAmbTac(B).smoke;
    // 貨架燒起來：合成材料聲部；泡沫瞄子打在燃燒中的濕格：蒸汽與泡沫聲
    x.wet = 1;
    Object.assign(q, { line: 1, pf: 1, task: 'attack', burst: 0, foam: 1 });
    for (const s of B.sq) if (s !== q) s.line = 0; // 別組在外面射水會混進水聲，只聽這一組
    const L1 = sirenAmbTac(B);
    o.syn = L1.fireSyn > 0;
    o.steam = L1.steam > 0;
    o.foam = L1.foam > 0 && !L1.water;
    q.foam = 0; q.task = 'master';
    const L2 = sirenAmbTac(B);
    o.stream = L2.stream > 0 && !L2.foam;
    q.task = 'attack';
    o.hand = sirenAmbTac(B).water > 0;
    o.ok = o.ring && o.off && o.syn && o.steam && o.foam && o.stream && o.hand;
    return o;
  })()`);
})();
check(
  '73. 住警器火勢小時響、入室小組可按下靜音；燃燒物（合成材料）與射水方式（手線、泡沫、大口徑水柱）各有聲部，水打在燃燒格產生蒸汽聲',
  snd73.ok,
  snd73,
);

// 75. 點開案件時同時進線幾通就響幾聲（只響第一次，已派遣不響）；受理台環境音只有小聲鍵盤，案件再多也沒有背景電話鈴；分隊類型（機場、港務、特搜、成德）平面圖有不同的房間；港務人力依車輛數估算；紀錄徽章只顯示未讀
const stn75 = (() => {
  const sb = createAppSandbox({ seed: 75 });
  return sb.run(`(() => {
    const o = {};
    const inc0 = S.inc;
    o.desk = [0, 1, 2, 4, 9].map((n) => { S.inc = Array.from({ length: n }, (_, i) => ({ id: -1 - i, k: 'mfire' })); const a = sirenAmbMap(); return JSON.stringify(a); }).join(' ');
    S.inc = inc0;
    o.rings = [1, 2, 6, 12].map((n) => new Set(sfxRingNotes(n).map((x) => Math.floor(x[0] / 0.5 + 1e-6))).size);
    const c = { id: -9, calls: 6 }, sent = { id: S.units[0].inc = -10, calls: 3 };
    o.rings.push(callRings(c), callRings(c), callRings(sent), callRings({ id: -11, calls: 2, train: 1 }));
    S.units[0].inc = null;
    const idx = (n) => SPOT.findIndex((s) => s.n === n);
    o.kinds = ['機場', '港務一', '特一', '成德', '苓和'].map((n) => stnKind(idx(n)));
    o.gym = o.kinds.map((k) => (stnKindTop(k) || [''])[0]);
    // 特搜四樓：訓練場與器材倉儲並排且不重疊；三樓照常是健身房與勤教室
    const L = stnKindLayout(stnLayout(340, stnViewH(8, true), 1, true), 'usar');
    o.usar =
      L.top.x + L.top.w < L.cache.x && L.cache.x + L.cache.w <= L.stair.x && L.top.y > L.gym.y + L.gym.h && L.brief.w > 80 &&
      L.door.top < L.top.x + L.top.w && L.door.cache > L.cache.x &&
      !stnKindLayout(stnLayout(340, STN_H), '').cache;
    const pc = stnCrew(idx('港務一'));
    o.port = [pc.staff, pc.on];
    o.ok =
      o.rings.join() === '1,2,6,12,6,0,0,0' &&
      o.desk === Array(5).fill('{"desk":0.4}').join(' ') &&
      o.kinds.join() === 'air,port,usar,hq,' &&
      new Set(o.gym).size === 5 &&
      pc.staff > 0 && pc.on > 0 &&
      o.usar;
    return o;
  })()`);
})();
check(
  '75. 進線音依報案通數響幾聲；機場、港務、特搜、成德分隊平面圖各有特殊房間，港務人力依車輛數估算',
  stn75.ok,
  stn75,
);

// 76. 手機「案件」徽章與案件清單標題是同一個數字：例行外出不計入
const cnt76 = (() => {
  const sb = createAppSandbox({ seed: 76 });
  return sb.run(`(() => {
    const o = {};
    S.duties.push({ ...S.duties[0], id: 987601, rt: 1 }, { ...S.duties[0], id: 987602, rt: 1 });
    const rt = S.duties.filter((d) => d.rt).length;
    dirty();
    ui();
    o.badge = Number(document.getElementById('mobCallCnt').textContent) || 0;
    o.head = Number((callsHTML().match(/ccnt">(\\d+)</) || [])[1]);
    o.rt = rt;
    o.all = S.inc.length + S.duties.length + (S.mr || []).length;
    o.ok = o.rt >= 2 && o.badge === o.head && o.head === o.all - o.rt;
    return o;
  })()`);
})();
check('76. 手機案件徽章與案件清單標題數字一致，分隊例行外出不計入', cnt76.ok, cnt76);

// 77. 派遣席負荷：1 席派出一件後要忙一陣子，第二件排隊；席位空了就接，嚴重的先派；6 席可同時派；建議席數開局 1、全開 6
const seat77 = (() => {
  const run = (disp) => {
    const sb = createAppSandbox({ seed: 5 });
    return sb.run(`(() => {
      S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = [];
      S.cc.disp = ${disp}; S.cc.dispOn = 1; S.cc.busy = []; S.cc.t = 0;
      for (let g = 0; g < 200 && S.inc.length < 3; g++) { spawn(); S.inc = S.inc.filter((i) => !ccUnits(i) && KIND[i.k].cls === '救護' && !i.nurseTriage); }
      for (const i of S.inc) i.rev = 1;
      stepCC(0.1); reindex();
      const first = S.inc.filter((i) => ccUnits(i) > 0).length, held = S.inc.filter((i) => i.ccHold !== undefined).length;
      for (let k = 0; k < 1200 && S.inc.some((i) => !ccUnits(i) && !onScene(i).length) ; k++) step(0.05);
      const all = S.inc.every((i) => ccUnits(i) > 0);
      const w = ccSeatsWant(), n0 = S.nst; S.nst = SPOT.length; const w51 = ccSeatsWant(); S.nst = n0;
      return { first, held, all, w, w51, load: /派遣席負荷/.test(ccLoadHTML()) };
    })()`);
  };
  const a = run(1),
    b = run(6);
  return {
    a,
    b,
    ok: a.first === 1 && a.held === 2 && a.all && b.first === 3 && !b.held && a.w === 1 && a.w51 === 6 && a.load,
  };
})();
check('77. 派遣席負荷：1 席逐件派遣、其餘排隊後補派，6 席可同時派；建議席數開局 1、51 隊 6', seat77.ok, seat77);

// 78. 自動排程大修：車況低於門檻自動送廠、不超過車位數、每隊留同型車；特殊日與經費不足時暫停；手動送修有上限
const auto78 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = []; S.money = 30000;
    fleetEnsure();
    const F = S.units.filter(fleetCounted);
    for (const u of F) { u.cond = 40; u.ovh = 0; }
    const run = (n) => { for (let i = 0; i < n; i++) { depotTick(); depotAutoStep(5); } depotTick(); };
    const out = () => F.filter(depotNeeds);
    S.money = 400; run(5); o.poor = out().length === 0;
    S.money = 30000; S.sday = S.sday || {}; const c0 = S.sday.cur; S.sday.cur = { k: 'x' }; run(5); o.sday = out().length === 0; S.sday.cur = c0;
    run(40);
    o.bays = out().length === depotBays();
    // 沒有同型車留隊的，每隊最多一輛
    const alone = {};
    for (const u of out()) if (!F.some((x) => x.si === u.si && x.code === u.code && !depotNeeds(x))) alone[u.si] = (alone[u.si] || 0) + 1;
    o.mate = Object.values(alone).every((n) => n <= 1);
    for (const u of F) if (u.st === 'idle') fleetAct('ovh', u.id);
    o.cap = out().length === depotBays() * 2 && /已排滿/.test(msg);
    for (const u of F) { u.st = 'idle'; u.oosT = 0; u.oosReason = ''; u.ovh = 6; u.cond = 40; }
    depotTick(); run(5);
    o.worn = out().length === 0 && depotWornOut().length === F.length;
    depotAutoSet('rep'); run(5);
    o.rep = out().length > 0 && out().every((u) => u.cond === 100);
    depotAutoSet('on'); o.off = !S.depotAuto.on;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check('78. 自動排程大修：不超過車位、留同型車、特殊日與缺錢暫停；手動送修滿額擋下；可自動汰換', auto78.ok, auto78);

// 79. 局長日報：換日產生、含市長目標與續聘步調、最多三項預警、保留 7 天、可存讀檔
const rep79 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    for (let i = 0; i < 9; i++) { S.day = i + 2; S.pub = Object.assign({}, S.pub, { v: 60 - i * 7 }); dayRepDaily(); }
    const L = S.dayRep.list, r = L[0];
    o.keep = L.length === 7 && r.day === 9;
    o.goals = r.term.gs.length === 3 && r.term.need === 7;
    o.warn = r.warn.length >= 1 && r.warn.length <= 3 && r.warn.some((w) => /民意/.test(w.s));
    S.cc.lateD = 10; S.cc.lateN = 4; S.nst = 30; S.day = 11; dayRepDaily();
    o.seat = S.dayRep.list[0].warn.some((w) => w.go === 'cc' && /建議增到/.test(w.s));
    o.html = /市長目標/.test(dayRepBody(S.dayRep.list[0])) && /近|第 10 天/.test(dayRepHqHTML());
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check('79. 局長日報：市長目標進度、續聘步調、派遣席與民意預警，保留 7 天', rep79.ok, rep79);

// 80. 複合災害：依分隊數解鎖、三波接續共用應變措施、災害量隨規模放大、逾時扣分有上限、讀檔由下一波接續
const comp80 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    S.day = 21; S.t = 20 * DAY_LEN + 1; S.money = 50000; S.spawn = 9999; S.dspawn = 9999; S.inc = []; S.duties = [];
    sdayS().next = 9999;
    o.lock = /25 隊/.test(sdaySchedule('storm', 'c', false)) && !sdayCompOpen().length && sdayScale() === 1;
    while (S.nst < 25) { const i = S.nst++; for (const c of econNewStationCodes(i)) addU(i, c, true); hrOnNewStation(i); }
    reindex();
    o.open = sdayCompOpen().join() === 'storm' && sdayScale() > 1.2;
    o.sched = sdaySchedule('storm', 'c', false) === '' && S.sday.sched.comp === 'storm';
    const key0 = hrDisasterKey();
    const T1 = ccJobT();
    sdayPrep('eoc'); sdayPrep('power'); sdayPrep('boat'); sdayPrep('usar');
    o.prep = !!S.sday.sched.prep.eoc && !!S.sday.sched.prep.power && !!S.sday.sched.prep.boat && !S.sday.sched.prep.usar;
    const seen = [];
    let gaps = 0, resume = null, eoc = false, key = true, hud = '';
    for (let n = 0; n < 30000 && (S.sday.sched || S.sday.cur || S.sday.wrap); n++) {
      step(0.1);
      const c = S.sday.cur;
      if (!c) continue;
      if (!eoc) eoc = ccJobT() < T1 * 0.7;
      if (hrDisasterKey() !== key0) key = false;
      if (seen[seen.length - 1] !== c.k) seen.push(c.k);
      if (c.gap && !c.seenGap) {
        c.seenGap = 1; gaps++;
        hud = hud || sdayHud();
        if (!resume) {
          const keep = S.sday;
          S.sday = JSON.parse(JSON.stringify(keep));
          sdayAfterLoad();
          const q = S.sday.sched;
          resume = !S.sday.cur && q && q.comp === 'storm' && q.ci === 1 && q.k === 'rain' && !!q.prep.eoc;
          S.sday = keep;
        }
      }
      if (!c.gap) c.seenGap = 0;
    }
    o.seq = seen.join() === 'typhoon,rain,outage' && gaps === 2;
    o.eoc = eoc; o.key = key; o.resume = resume; o.hud = /下一波/.test(hud);
    const L = S.sday.log[0];
    o.log = L && L.comp === 'storm' && L.n > 20 && /颱風水患複合災害/.test(sdayHQHTML());
    S.sday.cur = { id: 9, k: 'rain', lv: 1, prep: {}, st: { rep0: 100 } };
    let sum = 0;
    for (let i = 0; i < 40; i++) sum += sdayPen({ pen: 8 });
    o.cap = Math.round(sum) === 60;
    S.sday.cur = null;
    o.normal = sdayPen({ pen: 8 }) === 8;
    o.seen = seen; o.n = L && L.n;
    o.ok = ['lock', 'open', 'sched', 'prep', 'seq', 'eoc', 'key', 'resume', 'hud', 'log', 'cap', 'normal'].every((k) => o[k]);
    return o;
  })()`);
})();
check('80. 複合災害：依規模解鎖、三波接續共用應變與停休命令、讀檔接續、進線隨規模放大、扣分有上限', comp80.ok, comp80);

// 81. 對話泡泡：無火救助現場不說煙、火與水線；火場照舊；俯視圖平時有人閒聊、出勤時收起，畫面不動存檔與模擬亂數
const say81 = (() => {
  const sb = createAppSandbox({ seed: 81 });
  return sb.run(`(() => {
    const o = { bad: [], kinds: 0 };
    const FIRE = /煙|火(?!車)|燒|燃|燙|燼|降溫|高溫|水線|水帶|瞄子|射水/;
    const NF = ['search', 'search2', 'smoke', 'hold', 'guard', 'force', 'forceClean', 'dctrl', 'exit', 'exitNoLine', 'locate', 'found', 'carry', 'ladder', 'pitchlad', 'aeriallad', 'escort', 'veis', 'buddy', 'rit'];
    for (const k in TACK) {
      if (!TACK[k].nofire) continue;
      o.kinds++;
      const B = { T: TACK[k], peak: 0, cells: [], extHeat: [] };
      const q = { f: -1, c: -1, line: false };
      if (!tacNoFire(B)) { o.bad.push('nf:' + k); continue; }
      for (const key of NF) for (const s of tacSayLines(B, q, key)) if (FIRE.test(s)) o.bad.push(k + ':' + key + ':' + s);
      for (const key of ['search', 'force', 'hold', 'smoke']) if (!tacSayLines(B, q, key).length) o.bad.push('空:' + k + ':' + key);
    }
    const H = { T: TACK.house || {}, peak: 1, cells: [{ h: 0.6, s: 0.9 }] };
    o.fire = tacSayLines(H, { f: -1, c: -1, line: true }, 'smoke') === TAC_SAY.smoke;
    o.road = tacSayLines({ T: TACK.rtc, peak: 0, cells: [] }, { f: -1, c: -1 }, 'search').some((s) => /車/.test(s));
    // 閒聊
    const spk = [{ x: 0, y: 0, tag: 'a' }, { x: 20, y: 0, tag: 'a' }];
    const L = () => [['問', '答'], ['再問', '再答']];
    const st = JSON.stringify(S);
    let q = 0, a = 0, gone = 0;
    for (let t = 0; t < 400; t += 0.5) {
      const b = talkNow('t81', t, spk, L);
      if (!b) continue;
      if (/問/.test(b.s)) q++; else a++;
    }
    for (let t = 400; t < 600; t += 0.5) if (talkNow('t81', t, t % 10 < 1 ? spk : [], L) && t % 10 >= 1) gone++;
    o.chat = q > 20 && a > 20;
    o.gone = gone === 0;
    // 各時段、各類人的句子都取得到
    const tags = { roll: ['roll', 'rollB'], brief: ['brief', 'briefB'], aar: ['aar', 'aarB'], drill: ['drill'], clean: ['clean'], check: ['check'], gym: ['gym'], night: ['game', 'duty'], day: ['sofa', 'dine', 'pc', 'cook', 'vol', 'duty'] };
    o.lines = Object.keys(tags).every((m) => tags[m].every((g) => stnTalkLines(0, { mode: m, hr: 12, m: 720 }, g).length > 1));
    // 依場所與處境的補充句；同一段時間不重複
    const say = (B, q, k) => tacSayLines(B, { f: 0, c: 0, fat: 0, air: 1, line: true, ...q }, k).join();
    const F = (k) => ({ T: TACK[k], k, bf: 0, F: 6, peak: 1, cells: [{ f: 0, c: 0, h: 0.6, s: 0.9 }], L: { N: [{}] } });
    o.place = /床號/.test(say(F('nursing'), { f: -1 }, 'search')) && !/床號/.test(say(F('fact'), { f: -1 }, 'search')) && /貨架/.test(say(F('fact'), { f: -1 }, 'search'));
    o.tired = /沒力/.test(say(F('mfire'), { f: -1, fat: 0.9 }, 'attack')) && !/沒力/.test(say(F('mfire'), { f: -1 }, 'attack'));
    const many = [];
    for (let i = 0; i < 12; i++) many.push(['句' + i]);
    const heard = [];
    for (let t = 0; t < 600; t += 1) { const b = talkNow('t81b', t, [{ x: 0, y: 0, tag: 'a' }], () => many, 1); if (b && heard[heard.length - 1] !== b.s) heard.push(b.s); }
    o.vary = heard.length > 40 && heard.every((s, i) => !heard.slice(Math.max(0, i - 8), i).includes(s));
    o.dup = [STN_LINES, STN_LINES_WHEN, STN_LINES_VISIT, STN_LINES_AFTER, CC_LINES, HQ_OFF_TALK].every((T) => Object.values(T).every((l) => new Set(l.map((x) => x[0])).size === l.length)) && Object.values(TAC_SAY).every((l) => new Set(l).size === l.length);
    o.pure = JSON.stringify(S) === st;
    const src = [stnTalkCtx, stnAfterLines, stnGags, turnLines, ccTalkCtx, hqTalkCtx, tacSayCtx, tacChatMore, stnDrawTalk, stnTalkLines, talkNow, hqDrawTalk, ccDrawTalk, hqOffWalk, stnAmbWalk].map(String).join('');
    o.noRng = !/\\brng\\(/.test(src);
    o.ok = !o.bad.length && o.kinds > 40 && ['fire', 'road', 'chat', 'gone', 'lines', 'place', 'tired', 'vary', 'dup', 'pure', 'noRng'].every((k) => o[k]);
    return o;
  })()`);
})();
check(
  '81. 對話泡泡：救助現場不喊煙火與水線、火場照舊；俯視圖平時一問一答，人離開就收起，不動存檔與亂數',
  say81.ok,
  say81,
);

// 82. 收到派遣的對話與整裝碎碎念：四句依序、同案只報一次；士氣低抱怨多、士氣高玩笑與熱血多、平穩時少；重大傷病不開玩笑
const turn82 = (() => {
  const sb = createAppSandbox({ seed: 82 });
  return sb.run(`(() => {
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    const st = JSON.stringify(S);
    const said = [];
    const mk = (i) => ({ l: dispStnLines(i, 'mid') });
    for (let t = 0; t < 30; t += 0.1) {
      const c = dispChatNow('t82', t, [inc], mk);
      if (c && said[said.length - 1] !== c.who + c.s) said.push(c.who + c.s);
    }
    o.said = said;
    o.seq = said.length === 4 && /^0我們收到派遣了/.test(said[0]) && /^1.*什麼案件/.test(said[1]) &&
      said[2].includes(KIND.mfire.n) && /^1好的/.test(said[3]);
    // 地址還沒確認時不能先講出來
    const hid = { ...inc, rev: 0, train: 0, addr: '祕密路9號', addrAt: 1e9, t0: S.t };
    o.hide = !dispCaseTxt(hid).includes('祕密路') && dispCaseTxt({ ...hid, addrAt: undefined }).includes('祕密路');
    const spk = [1, 2, 3].map((i) => ({ id: i + '|0', uid: i, x: i * 40, y: 0 }));
    const cnt = (m) => {
      let n = 0;
      for (let t = 0; t < 300; t += 0.5) n += turnTalkNow('m' + m, t, spk, m, () => turnLines(m, inc, false, 10), '').length;
      return n;
    };
    o.n = ['lo', 'mid', 'hi'].map(cnt);
    o.freq = o.n[0] > o.n[1] * 2.5 && o.n[2] > o.n[1] * 2;
    o.mood = turnMood(30) === 'lo' && turnMood(60) === 'mid' && turnMood(85) === 'hi';
    const JOKE = /飲料|左腳|腿短|中樂透|帽子|偷看牌/;
    o.joke = turnLines('hi', inc, false, 10).some((s) => JOKE.test(s)) && !turnLines('hi', { k: 'collapse' }, false, 10).some((s) => JOKE.test(s));
    // 上車後泡泡改由車頭冒出
    const cab = [{ id: 'cab1', uid: 1, x: 5, y: 7 }];
    let hit = 0;
    for (let t = 0; t < 60; t += 0.5) {
      turnTalkNow('c', t, t % 2.6 < 1 ? [spk[0]] : cab, 'lo', () => ['哎'], '').forEach((b) => { if (b.x === 5 && b.y === 7) hit++; });
    }
    o.cab = hit > 5;
    o.pure = JSON.stringify(S) === st;
    o.ok = ['seq', 'hide', 'freq', 'mood', 'joke', 'cab', 'pure'].every((k) => o[k]);
    return o;
  })()`);
})();
check(
  '82. 出勤對話：收到派遣四句依序且同案只報一次、未確認地址不外洩；碎碎念依士氣增減、重大案件不開玩笑',
  turn82.ok,
  turn82,
);
