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
    for (let k = 0; k < 400 && u.st !== 'duty'; k++) step(0.05);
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
