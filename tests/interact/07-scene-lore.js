// 互動回歸測試 47～59：車禍現場、速度檔位、整裝顯示、水線、歷史性案件分階段、雙指縮放、背景故事、局長信箱、分隊平面圖
'use strict';

const { check, createAppSandbox } = require('./harness');

// 47. 車禍現場分布構造（散落／追撞／纏撞／兩處）都會出現、事故車不重疊；民車車流不壓到事故車、我方車輛、警車，民車彼此不重疊
const crashCheck47 = (() => {
  const out = { ok: true, crash: {}, runs: [] };
  const sb = createAppSandbox({ seed: 47 });
  const r = sb.run(`(() => {
    S.spawn = 999;
    const res = [], crash = {};
    const g = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
    for (let i = 0; i < 60 && (res.length < 16 || Object.keys(crash).length < 4); i++) {
      const k = i % 3 === 2 ? 'hiway' : 'pileup';
      spawn({ k });
      const inc = S.inc[S.inc.length - 1];
      if (!inc || inc.k !== k || inc.tac) continue;
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacInit(inc);
      const B = inc.tac, rd = B.traf && B.traf.rd;
      if (!rd) { res.push({ k, bad: 'noroad' }); continue; }
      crash[B.L.crash] = (crash[B.L.crash] || 0) + 1;
      let bad = '';
      // 事故車（聯結車的車頭與貨櫃算同一台）在同一車道不重疊
      const ws = tacRdWv(B).map((w) => Object.assign({ c: w.c }, tacRdWreckM(B, w)));
      for (let a = 0; a < ws.length && !bad; a++)
        for (let b = a + 1; b < ws.length; b++)
          if (ws[a].ln === ws[b].ln && ws[a].x - ws[a].h < ws[b].x + ws[b].h - 0.01 && ws[b].x - ws[b].h < ws[a].x + ws[a].h - 0.01) { bad = 'wreck'; break; }
      // 民車：不同範本、回堵、時段都畫一次
      inc.pol = POL_ST.here;
      for (const [tpl, q, T] of [['two', 0, 3.1], ['one', 0, 17.4], ['full', 0, 40], ['two', 60, 8.8], ['one', 120, 55.5]]) {
        if (bad) break;
        tacRoadTpl(B, tpl, 1);
        tacRoadAuto(inc, B);
        rd.qv = q; rd.qL = Math.round((q * 7.5) / rd.ln);
        TAC.rv = null;
        const W = 1100, G = tacRoadGeo(rd, B.traf.up, W, 560), R = tacRoadRisk(inc, B);
        const o = tacRdCivLayer(g, G, inc, B, R, T, W, Math.min(G.mx(0), G.mx(W)), Math.max(G.mx(0), G.mx(W)));
        for (const l in o.drawn) {
          const d = o.drawn[l], ob = o.obs[l] || [];
          if (d.some(([a, b]) => ob.some(([c, e]) => a < e && b > c))) bad = tpl + ':壓到障礙 ' + l;
          for (let x = 0; x < d.length && !bad; x++)
            for (let y = x + 1; y < d.length; y++) if (d[x][0] < d[y][1] && d[y][0] < d[x][1]) { bad = tpl + ':民車重疊 ' + l; break; }
        }
      }
      res.push({ k, crash: B.L.crash, v: B.L.var, nw: ws.length, bad });
    }
    return { res, crash };
  })()`);
  out.runs = r.res;
  out.crash = r.crash;
  out.ok =
    r.res.length >= 12 && r.res.every((x) => !x.bad) && ['scatter', 'chain', 'cluster', 'two'].every((k) => r.crash[k]);
  return out;
})();

// 48. 這輪的四個調整：TIM 停車同步封閉車道、大樓臨外牆走廊有對外窗、新手引導等結案自動加速、第三關人力
const tweak48 = (() => {
  const sb = createAppSandbox({ seed: 48 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    // 封閉車道：作業車道 0，停到第 2 車道 → 封閉 1、2 線；再停到最外側 → 本向全線
    const rd = { ln: 3, opp: 0, shd: 1, wk: [0], cl: [0, -1], tpl: 'one', clMan: 0 }, B = { traf: { rd } };
    o.m2 = tacRdCloseTo(B, 1);
    o.cl2 = rd.cl.join(',');
    o.again = tacRdCloseTo(B, 1);
    o.m3 = tacRdCloseTo(B, 2);
    o.cl3 = rd.cl.join(',');
    o.full = rd.tpl;
    const rd2 = { ln: 2, opp: 1, shd: 1, wk: [0], cl: [0], tpl: 'contra' };
    o.contra = tacRdCloseTo({ traf: { rd: rd2 } }, 1);
    // 走廊窗：高樓火警的走廊只要臨外牆就有窗
    let hw = 0, hn = 0;
    for (let s = 0; s < 6; s++) {
      const inc = spawnK({ k: 'hifire' });
      if (!inc || inc.k !== 'hifire') continue;
      tacInit(inc);
      for (const n of inc.tac.L.N) if (n.ty === 'hall' && n.edge && n.edge.length) { hn++; if (n.wins && n.wins.length) hw++; }
    }
    o.hn = hn; o.hw = hw;
    // 室外與地下場景（人孔、管道）的通道沒有窗
    let yw = 0;
    for (let s = 0; s < 3; s++) {
      const inc = spawnK({ k: 'sewer' });
      tacInit(inc);
      for (const n of inc.tac.L.N) if (n.ty === 'hall' && n.wins && n.wins.length) yw++;
    }
    o.yardHallWins = yw;
    // 引導加速：等結案步驟 4 倍、可關閉、關掉引導或訓練中不加速
    const old = JSON.stringify(GUIDE);
    const ffI = GUIDE_STEPS.findIndex((x) => x.ff);
    GUIDE.off = false; GUIDE.noFF = false; GUIDE.i = ffI;
    o.ff = guideFF();
    guideAct('ff'); o.ffOff = guideFF(); guideAct('ff');
    GUIDE.off = true; o.ffGuideOff = guideFF();
    GUIDE = JSON.parse(old);
    // 第三關：幫浦 3 組、救助 2 組
    const L3 = TRAIN_LV[2].units;
    o.p3 = L3.filter((c) => c === '11').length; o.r3 = L3.filter((c) => c === '71').length;
    o.ok = o.cl2 === '-1,0,1' && /中線車道/.test(o.m2) && o.again === '' && o.cl3 === '-1,0,1,2' && o.full === 'full' && /全線/.test(o.m3) &&
      o.contra === '' && hn > 0 && hw === hn && yw === 0 && o.ff === 4 && o.ffOff === 1 && o.ffGuideOff === 1 && o.p3 >= 3 && o.r3 >= 2;
    return o;
  })()`);
})();
// 49) 戰略速度：檔位切換、需要玩家決定的事件自動回到 1×、自動派遣時新進線不降速、重新開局回到 1×
const speed49 = (() => {
  const sb = createAppSandbox({ seed: 49 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    o.lv = [setSimSpeed(3), setSimSpeed(4), setSimSpeed(9), setSimSpeed(0)];
    setSimSpeed(1);
    o.up = [stepSimSpeed(1), stepSimSpeed(1), stepSimSpeed(1), stepSimSpeed(1, true)];
    o.down = stepSimSpeed(-1);
    const st = (auto) => ({ inc: S.inc, sday: S.sday, autoDispatch: !!auto });
    speedWatchReset();
    o.base = speedWatch(st());
    o.same = speedWatch(st());
    const inc = spawnK({ k: 'mfire' });
    o.newCall = speedWatch(st());
    spawnK({ k: 'ems' });
    o.autoCall = speedWatch(st(true));
    // 抽到大型車進不去的地點時高樓火警會改成一般救護，換地點直到真的是高樓火警
    for (let i = 0; i < 20 && !S.inc.some((x) => x.k === 'hifire'); i++) spawnK({ k: 'hifire' });
    o.autoMajor = speedWatch({ ...st(true), major: spdMajor });
    inc.req = { t: 'need', s: '請求增援', c: [], als: 0, cs: '測試' };
    o.req = speedWatch(st());
    o.reqSame = speedWatch(st());
    inc.tac = { mayday: 1 };
    o.mayday = speedWatch(st());
    inc.tac.mayday = 0;
    speedWatch(st());
    const sd = sdayS();
    sd.sched = { k: 'quake', hide: true };
    o.quakeHidden = speedWatch(st());
    sd.sched = { k: 'typhoon', hide: false };
    o.warn = speedWatch(st());
    sd.cur = { k: 'typhoon' };
    o.cur = speedWatch(st());
    S.inc.push({ id: 99999, k: 'mfire', train: 1 });
    o.train = speedWatch(st());
    setSimSpeed(1);
    const gi = GUIDE_STEPS.findIndex((x) => x.ff);
    GUIDE = { i: gi, off: false, base: { score: 1e9, ems: 0, cert: 0 } };
    o.guideEff = spdEff();
    o.guideOn = spdGuideOn();
    spdGuideOff();
    o.guideOffEff = spdEff();
    GUIDE.off = true;
    setSimSpeed(4);
    reset(S.seed);
    o.afterReset = getSimSpeed();
    o.ok = o.lv.join() === '2,4,4,1' && o.up.join() === '2,4,4,1' && o.down === 1 &&
      o.base === '' && o.same === '' && o.newCall === '新的 119 進線' && o.autoCall === '' && o.autoMajor === '重大案件進線' &&
      o.req === '現場請求' && o.reqSame === '' && o.mayday === 'MAYDAY' && o.quakeHidden === '' &&
      o.warn === '特殊日預警' && o.cur === '災害開始' && o.train === '' && o.afterReset === 1 &&
      o.guideEff === 4 && o.guideOn === true && o.guideOffEff === 1;
    return o;
  })()`);
})();
const kit50 = (() => {
  const sb = createAppSandbox({ seed: 50 });
  return sb.run(`(() => {
    const o = {};
    const u = S.units.find((x) => x.code === '11');
    const fire = { st: {}, T: {}, k: 'mfire' }, crash = { st: {}, T: { nofire: 1 }, k: 'hiway' }, stage = { st: { stage: 1 }, T: {}, k: 'mfire' };
    const q = { u: u.id, ty: 'pump', task: 'attack', f: -1 };
    const ls = (B, qq) => tacDressSteps(B, qq).filter(Boolean).map((x) => x[1]).join('/');
    o.pumpFire = ls(fire, q);
    o.pumpCrash = ls(crash, q);
    o.stage = ls(stage, q);
    o.resc = ls(fire, { u: u.id, ty: 'resc', f: -1 });
    o.ladder = ls(fire, { u: u.id, ty: 'ladder', f: -1 });
    o.ems = ls(crash, { u: u.id, ty: 'ems', f: -1 });
    // 步驟依進度切換，總時間不變
    const d = tacDressN(fire, q);
    o.first = tacDressStep(fire, q, 0, d).s;
    o.last = tacDressStep(fire, q, d - 0.01, d).s;
    // 佈線準備：器材名稱來自車輛裝備表
    const ks = tacKitSteps(fire, q).map((x) => x[0]);
    o.kit = ks.join('/');
    o.kitHi = tacKitSteps({ st: {}, T: {}, k: 'hifire' }, q)[0][0];
    o.need = tacKitNeed(Object.assign({}, q, { hf: { k: 'veh' } }));
    o.noNeedSearch = tacKitNeed(q);
    o.noNeedDone = tacKitNeed(Object.assign({}, q, { hf: { k: 'veh' }, hl: 1 }));
    o.ok = o.pumpFire === '下車清點/開側門/背氣瓶/戴面罩手套/交 passkey' && /戴頭盔手套/.test(o.pumpCrash) && !/passkey/.test(o.pumpCrash) &&
      /集結區報到/.test(o.stage) && /取破壞器材/.test(o.resc) && /架支撐腳/.test(o.ladder) && o.ems === '下車開艙門/取急救包/取氧氣包/取AED監視器/取創傷裝備' &&
      tacDressN(fire, { ty: 'ems' }) === 4 &&
      o.first === '下車清點' && o.last === '交 passkey' && /1[.]5 吋瞄子/.test(o.kit) && /熱顯像儀/.test(o.kit) && /接上/.test(o.kit) &&
      /2[.]5 吋瞄子/.test(o.kitHi) && o.need && !o.noNeedSearch && !o.noNeedDone;
    return o;
  })()`);
})();
const hose51 = (() => {
  const sb = createAppSandbox({ seed: 51 });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    sendLv(inc, 2); reindex(); auto(inc);
    for (let n = 0; n < 20000 && !inc.rev && S.inc.includes(inc); n++) step(0.05);
    tacInit(inc);
    const B = inc.tac;
    // 等到有小組手持水線、已充水在室內
    let q = null;
    for (let t = 0; t < 6000 && !q && S.inc.includes(inc); t++) {
      step(0.05);
      q = B.sq.find((x) => x.hl && x.line && x.f >= 0 && x.task === 'attack');
    }
    o.got = !!q;
    if (!q) return o;
    B.ai = 0; TAC.ai = 0;
    for (const x of B.sq) x.sop = 0;
    // 換成搜索：3 秒內不放下，之後水線留在原地
    const f = q.f, c = q.c;
    q.task = 'search'; q.tf = q.f; q.tc = q.c;
    for (let t = 0; t < 20; t++) step(0.05);
    o.keepShort = q.hl === 1;
    for (let t = 0; t < 60; t++) step(0.05);
    const d = (B.dl || []).find((x) => x.live && x.cs === q.cs);
    o.dropped = !!d && q.hl === 0 && d.f >= 0;
    o.noFlow = !q.line;
    // 改回射水：不會憑空冒出水線，要走去接手
    // 別組都待命、不佔出水口（出水口不夠時，機關員會先關掉地上的水線，那是另一條規則）
    for (const x of B.sq) if (x !== q) { x.hl = 0; x.line = 0; x.hoseTrail = null; x.task = 'idle'; }
    q.task = 'attack'; q.tf = f; q.tc = c;
    step(0.05);
    o.plan = q.hf ? q.hf.k : '';
    o.noInstant = !q.line;
    for (let t = 0; t < 400 && !q.hl; t++) step(0.05);
    o.picked = q.hl === 1 && !(B.dl || []).some((x) => x.id === d.id && x.live);
    // 地上的水線佔出水口
    const L = tacCapAll(inc, B);
    o.cap = L;
    o.ok = o.got && o.keepShort && o.dropped && o.noFlow && o.plan === 'dl' && o.noInstant && o.picked;
    return o;
  })()`);
})();
// 有水箱車中途離開補水時，出水口變少、水線會照規則暫停出水；換一個水源穩定的現場來測
const hoseTry52 = (seed) => {
  const sb = createAppSandbox({ seed });
  return sb.run(`(() => {
    S.spawn = 999;
    const o = {};
    const inc = spawnK({ k: 'mfire' });
    sendLv(inc, 2); reindex(); auto(inc);
    for (let n = 0; n < 20000 && !inc.rev && S.inc.includes(inc); n++) step(0.05);
    tacInit(inc);
    const B = inc.tac;
    let q = null;
    for (let t = 0; t < 6000 && !q && S.inc.includes(inc); t++) {
      step(0.05);
      q = B.sq.find((x) => x.hl && x.line && x.f >= 0 && x.task === 'attack');
    }
    o.got = !!q;
    if (!q) return o;
    B.ai = 0; TAC.ai = 0;
    for (const x of B.sq) x.sop = 0;
    // 帶線搜索：手上的水線不放下、仍充水，任務名稱顯示帶線搜索
    const cap = tacCapAll(inc, B);
    // 靠幫浦車輪流載水的地點，車會帶著小組離場補水，不適合測水線
    o.steady = !inc.shuttle;
    o.hsOk = tacOrder(inc, q, 'hsearch', q.f, q.c, 1);
    o.hsr = q.hsr === 1 && q.task === 'search' && tacQN(B, q) === '帶線搜索';
    for (let t = 0; t < 100; t++) { step(0.05); if (tacCapAll(inc, B) < cap) o.steady = false; }
    o.hsKeep = q.hl === 1 && (q.task !== 'search' || !!q.line);
    // 改派一般搜索：取消帶線，3 秒後放下水線
    q.task = 'idle';
    o.sOk = tacOrder(inc, q, 'search', q.f, q.c, 1);
    o.noHsr = q.hsr === 0;
    for (let t = 0; t < 100; t++) step(0.05);
    const d = (B.dl || []).find((x) => x.live && x.cs === q.cs);
    o.dropped = !!d && !q.hl;
    if (!d) return o;
    // 收回水線：前往接手點、關瞄子、沿水帶拖出、屋外捲收；出水口空出
    o.why = tacOrdWhy(B, q, 'reel');
    o.rlOk = tacOrder(inc, q, 'reel', -1, 0, 1);
    o.rlTask = q.task === 'reel' && !!q.rl;
    const ph = new Set();
    for (let t = 0; t < 6000 && q.task === 'reel'; t++) {
      step(0.05);
      if (q.rl) ph.add(q.rl.ph);
    }
    o.ph = [...ph].sort().join('');
    o.gone = !(B.dl || []).some((x) => x.id === d.id);
    o.done = q.task === 'idle' || q.task === 'decon';
    // 沒有水線可收時不能下令
    B.dl = [];
    o.none = tacReelCan(B, q) === '現場沒有放下的水線';
    o.ok =
      o.got && o.hsOk && o.hsr && o.hsKeep && o.sOk && o.noHsr && o.dropped && o.why === '' && o.rlOk && o.rlTask &&
      o.gone && o.done && o.none && /2/.test(o.ph) && /3/.test(o.ph);
    return o;
  })()`);
};
const hose52 = [52, 53, 54, 55, 56].reduce((r, seed) => (r && r.got && r.steady ? r : hoseTry52(seed)), null);
check(
  '47. 車禍現場分布構造（散落、連環追撞、多車纏撞、前後兩處）都會出現且事故車不重疊；民車車流（各範本、回堵）不壓到事故車、我方車輛與警車，民車彼此不重疊',
  crashCheck47.ok,
  crashCheck47,
);
check(
  '48. TIM 我方車停到第 N 車道時自動封閉到第 N 線（逐線、最外側為本向全線，逆向通行不動）；高樓臨外牆走廊有對外窗供雲梯車（人孔、管道等室外／地下通道沒有窗）；新手引導等結案自動 4 倍速且可關閉；第三關幫浦 3 組、救助 2 組',
  tweak48.ok,
  tweak48,
);
check(
  '49. 戰略速度：1×／2×／4× 檔位與循環、新進線／現場請求／MAYDAY／特殊日預警／災害開始自動回到 1×（地震不預警、訓練案件不算、自動派遣時一般進線不降速但嚴重案件會）、新手引導自動加速時實際速度同步顯示且可由速度鈕關掉、重新開局回到 1×',
  speed49.ok,
  speed49,
);
check(
  '50. 戰術停車整裝顯示具體作為（依組別與案件類型：下車清點、開側門、背氣瓶、交 passkey、戴頭盔手套、集結區報到…；救護組不穿背心、取急救包／氧氣／AED／創傷裝備約 40 秒）；幫浦組拉水線前拿取水帶及瞄子、TIC、接上水線，器材名稱來自車輛裝備表',
  kit50.ok,
  kit50,
);
check(
  '51. 水線是實體：換成非射水任務 3 秒後放下，水線留在原地、不再出水；改派射水不會憑空冒出水線，要去接手地上的水線',
  hose51.ok,
  hose51,
);
check(
  '52. 帶線搜索：手上水線不放下、充水掩護，改派一般搜索才放下；收回水線：關瞄子、沿水帶拖出、屋外捲收，地上的水線移除、出水口空出',
  hose52.ok,
  hose52,
);

const histPhase53 = (() => {
  const sb = createAppSandbox({ seed: 53 });
  return sb.run(`(() => {
    const o = {};
    o.err = tacHistLaunchScenario('gasblast');
    const inc = S.inc.find((x) => x.id === sel);
    if (!inc) return o;
    inc.rev = 1;
    sendLv(inc, 2); reindex(); auto(inc); reindex();
    tacOpen(inc);
    // 進場直接是戰術板：沒有總覽、側欄也不提歷史性案件；要發現第二處現場才能宣告
    msg = ''; // 清掉「已啟動模擬」的提示
    o.plain = !inc.hist && !tacHistOpenOverview(inc) && !inc.hist && tacSecTabsHTML(inc) === '' && !/歷史性/.test(tacTopHTML(inc) + tacSideHTML(inc));
    if (inc.tacS) tacSecFind(inc);
    else {
      inc.lookT = HIST_LOOK_T;
      // 看得出規模還不夠：待救人數沒到宣告門檻就不給宣告（這顆種子的氣爆只有 4 人）
      o.small = !tacSideHTML(inc).includes('data-thlv');
      inc.tac.vtot = HIST_MIN_VIC + 2;
    }
    o.offer = tacSideHTML(inc).includes('data-thlv') && !tacSecTabsHTML(inc).includes('data-thov');
    o.decl = tacHistDeclare(inc, true) && tacSecTabsHTML(inc).includes('data-thov');
    const H = inc.hist;
    if (!H) return o;
    const sps = H.map.spaces;
    o.unknown = sps.filter((s) => s.sv === 0).length;
    const sp0 = sps.find((s) => s.sv === 0 && s.accepts.includes('icp') && !histSvFail(inc.id, s));
    const run = (sec) => { for (let i = 0; i < sec * 10; i++) tacHistStep(inc, 0.1); };
    o.pend = !!tacHistPlaceStation(inc, 'icp', sp0.id, true) && !!H.want.icp && sp0.sv === 1 && !tacHistSpaceOf(inc, 'icp');
    run(sp0.svD + 0.5);
    o.surveyed = sp0.sv === 2 && tacHistSpaceOf(inc, 'icp') === sp0 && !H.want.icp;
    o.building = tacHistRdy(sp0, 'icp') < 1 && !tacHistLiveOf(inc, 'icp') && !tacHistBoards(inc).some((B) => B.st && B.st.icp && B.st.icp.histOv);
    run(TAC_HIST_SETUP_T.icp + 1);
    o.live = !!tacHistLiveOf(inc, 'icp') && tacHistBoards(inc).every((B) => B.st && B.st.icp && B.st.icp.histOv);
    // 同時最多兩組勘查，其餘排隊
    const rest = sps.filter((s) => s.sv === 0);
    for (const s of rest.slice(0, 3)) tacHistSurvey(inc, s.id, true);
    o.conc = sps.filter((s) => s.sv === 1).length === 2 && H.svQ.length === 1;
    // 婉拒借用：洽借失敗的空間不能設站
    const bad = sps.find((s) => s.sv !== 2 && histSvFail(inc.id, s));
    if (bad) {
      tacHistSurvey(inc, bad.id, true);
      run(120);
      o.refused = bad.sv === 3 && !tacHistCanPlace(inc, bad.accepts[0], bad).ok;
    } else o.refused = 'none';
    // 智慧配置：已勘查空間直接搭設、未勘查的先派員，完成後自動進駐；留在原地的站保留進度
    tacHistAutoPlanMap(inc, true);
    const icpSp = tacHistSpaceOf(inc, 'icp');
    o.keep = icpSp !== sp0 || tacHistRdy(sp0, 'icp') >= 1;
    run(240);
    const want = Object.keys(H.want || {});
    o.autoDone = !!tacHistSpaceOf(inc, 'treat') && want.length === 0 && !!tacHistLiveOf(inc, 'treat');
    const bot = tacHistBotHTML(inc);
    o.mobDock = bot.includes('th-mdock') && bot.includes('data-tmpane="side"') && bot.includes('th-mnext');
    o.ok = !o.err && o.mobDock && o.plain && o.small !== false && o.offer && o.unknown >= 6 && o.pend && o.surveyed && o.building &&
      o.live && o.conc && o.refused && o.decl && o.keep && o.autoDone;
    return o;
  })()`);
})();
check(
  '53. 歷史性案件分階段開設：進場是一般戰術板，發現第二處現場後右側才能宣告，宣告後才有總覽；周邊空間要先派員勘查／洽借（同時兩組、其餘排隊，部分空間會被婉拒），站點進駐後要搭設時間，搭好才生效；智慧配置會先派員勘查再自動進駐',
  histPhase53.ok,
  histPhase53,
);

const zoom54 = (() => {
  const sb = createAppSandbox({ seed: 54 });
  return sb.run(`(() => {
    const o = {};
    const v = viewZoomNew('t');
    viewZoomAt(v, 2, 100, 50, 400, 300);
    const p = viewToWorld(v, 100, 50);
    o.anchor = Math.abs(p.x - 100) < 1e-6 && Math.abs(p.y - 50) < 1e-6 && v.z === 2;
    viewZoomAt(v, 10, 0, 0, 400, 300);
    o.max = v.z === VIEW_ZOOM_MAX;
    viewZoomAt(v, 1, 0, 0, 400, 300, -5000, -5000);
    o.clamp = v.x <= 400 - 400 / v.z + 1e-6 && v.y <= 300 - 300 / v.z + 1e-6 && v.x >= 0 && v.y >= 0;
    viewZoomAt(v, 0.01, 0, 0, 400, 300);
    o.reset = v.z === 1 && v.x === 0 && v.y === 0 && !viewZoomed(v);
    o.phone = typeof isPhone() === 'boolean' && PHONE_MQ.includes('pointer:coarse');
    o.ok = o.anchor && o.max && o.clamp && o.reset && o.phone;
    return o;
  })()`);
})();
check(
  '54. 雙指縮放檢視：以手指中點為中心縮放、最多 3 倍、平移不超出畫布、縮回 1 倍完全還原；手機版面判斷含手機橫放與平板',
  zoom54.ok,
  zoom54,
);

const lore55 = (() => {
  const sb = createAppSandbox({ seed: 55 });
  return sb.run(`(() => {
    const o = {};
    const all = (f) => { const a = []; for (let s = 0; s < 60; s++) { const x = f(s); if (x) a.push(x.text); } return a.join('|'); };
    S.day = 3;
    const n3 = all((s) => opLoreNews(s)), c3 = all((s) => opLoreComment(s));
    o.early = /新任局長|前消防局長|前局長/.test(n3) && /老局長|新局長/.test(c3);
    o.n3 = n3.length; o.c3 = c3.length;
    S.day = 22;
    S.cc = Object.assign({}, S.cc, { disp: 1 });
    const n22 = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.short = n22.includes('一席') && n22.includes('EMT-P') && n22.includes('入室');
    S.cc.disp = 3;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 20 } });
    const after = all((s) => opLoreNews(s)) + all((s) => opLoreComment(s));
    o.fixed = after.includes('增聘派遣員') && after.includes('重啟證照') && !after.includes('只開一席派遣台');
    S.day = 4;
    o.secLore = secChiefSay().lore === true && secChiefSay().h.includes('空桌');
    o.ok = o.early && o.short && o.fixed && o.secLore;
    return o;
  })()`);
})();
check(
  '55. 背景故事連動：上任初期新聞與貼文談老局長與新局長；勤指中心一席、證照停滯、義消不能入室會被討論，增聘派遣員與證照開班後說法改變；主秘依天數說交接閒談',
  lore55.ok,
  lore55,
);

const legacy56 = (() => {
  const sb = createAppSandbox({ seed: 56 });
  return sb.run(`(() => {
    const o = {};
    S.day = 2;
    S.cc = Object.assign({}, S.cc, { disp: 1, nurse: 0 });
    const s0 = legacyShift();
    o.start = s0 < 0.1;
    const m0 = mailLetters();
    o.mail0 = m0.length >= 2 && m0.some((m) => m.k === 'disp' && m.body.includes('老局長')) && mailHeader().includes('老局長');
    // 50 天後、做過幾件事：世界改談現任局長
    S.day = 60;
    S.cc.disp = 4;
    S.cert = Object.assign({}, S.cert, { lastOpen: { id: 'x', n: 'x', day: 30 } });
    statsEnsure().tot.tac = 6;
    const s1 = legacyShift();
    o.late = s1 >= 0.85;
    o.mail1 = !mailHeader().includes('老局長') && mailLetters().some((m) => m.k === 'tac5' || m.k === 'disp2' || m.k === 'certok');
    let oldN = 0, newN = 0;
    for (let s = 0; s < 400; s++) { const c = opLoreComment(s); if (c) { if (c.text.includes('老局長')) oldN++; if (/局長本人|現在這個局長|新的那位/.test(c.text)) newN++; } }
    o.posts = newN > oldN;
    o.oldN = oldN; o.newN = newN;
    o.chief = typeof secLegacySay === 'function' && (S.day = 60, secLegacySay().length > 0);
    o.ok = o.start && o.mail0 && o.late && o.mail1 && o.posts && o.chief;
    return o;
  })()`);
})();
check(
  '56. 交接漣漪：開局大家談老局長，局長信箱由老局長設立；隨天數與作為（增聘派遣員、證照、親自指揮）世界改談現任局長，信件、貼文與主秘台詞跟著變',
  legacy56.ok,
  legacy56,
);

const ending57 = (() => {
  const sb = createAppSandbox({ seed: 57 });
  return sb.run(`(() => {
    const o = {};
    S.day = 3;
    o.roeStd = roeLoreNote('std').includes('老局長') && roeLoreQuote('x').includes('老局長');
    o.roeMine = roeLoreNote('custom').includes('調整過');
    o.mailNoRoe = !mailLetters().some((m) => m.k === 'roe');
    const keep = ROE_GLOBAL.doorPass;
    ROE_GLOBAL.doorPass = 'open';
    S.day = 9;
    let seen = false;
    for (let d = 2; d < 20 && !seen; d++) { S.day = d; seen = mailLetters().some((m) => m.k === 'roe'); }
    o.mailRoe = seen;
    ROE_GLOBAL.doorPass = keep;
    // 結局：撤換時的送別，提到出缺牌與老局長的電話，最後是空白紙條
    S.day = 20;
    const L = secEpilogueLines();
    o.epi = L.length >= 3 && L.some((l) => l.includes('出缺牌')) && L.some((l) => l.includes('老局長打電話')) && L[L.length - 1].includes('紙條');
    S.over = true;
    o.panel = detailHTML().includes('epilogue');
    S.over = false;
    o.ok = o.roeStd && o.roeMine && o.mailNoRoe && o.mailRoe && o.epi && o.panel;
    return o;
  })()`);
})();
check(
  '57. 老局長的作戰規則與結局：ROE 面板標示沿用老局長的規則並附他的話，改過規則後信箱有分隊長來信；結局由主秘送別，提到出缺牌、老局長的電話與留給下一任的紙條',
  ending57.ok,
  ending57,
);

const stnMail58 = (() => {
  const sb = createAppSandbox({ seed: 58 });
  return sb.run(`(() => {
    const o = {};
    // 局長信箱：各種狀態組合下，所有請求或困擾的信都指向玩家能處理的地方
    const bad = [];
    const H = hrEnsure();
    const keepMor = H.morale;
    for (const disp of [1, 3, 6]) for (const mor of [40, 70, 90]) for (const day of [3, 12, 40]) {
      S.day = day; S.cc = Object.assign({}, S.cc, { disp }); H.morale = mor;
      for (const m of mailLetters()) if ((m.tone === 'ask' || m.tone === 'worry') && !m.go) bad.push(m.k);
    }
    H.morale = keepMor;
    o.mailBad = [...new Set(bad)];
    o.mailOk = o.mailBad.length === 0;
    // 分隊平面圖：點分隊座標選得到、右欄有平面圖與車輛
    const si = 3, sp = SPOT[si];
    o.hit = stnHit(sp.p[0] + 0.5, sp.p[1] + 0.5, 20) === si;
    sel = null; selU = null; selStn = si;
    const html = detailHTML();
    o.panel = html.includes('stnView') && html.includes(stnName(si)) && html.includes('配屬車輛');
    sel = S.inc.length ? S.inc[0].id : 12345;
    detailHTML();
    o.clear = selStn === null;
    o.ok = o.mailOk && o.hit && o.panel && o.clear;
    return o;
  })()`);
})();
check(
  '58. 局長信箱的請求都有處理方式（附前往處理的按鈕或提示）；地圖點分隊顯示分隊平面圖與人力車輛，選其他東西後自動關閉',
  stnMail58.ok,
  stnMail58,
);

const oldDir59 = (() => {
  const sb = createAppSandbox({ seed: 59 });
  return sb.run(`(() => {
    const o = {};
    const H = hrEnsure();
    const keep = { day: S.day, cc: S.cc, mor: H.morale };
    const first = () => mailLetters()[0] || {};
    // 老局長第 6 天起每 7 天來一封信，排在最前面；其他天沒有
    S.cc = Object.assign({}, S.cc, { disp: 2 }); H.morale = 70;
    S.day = 6; o.d6 = first().tone === 'old';
    S.day = 7; o.d7none = !mailLetters().some((m) => m.tone === 'old');
    // 派遣席還是 1 席：問勤指中心，附前往處理的按鈕
    S.cc = Object.assign({}, S.cc, { disp: 1 }); S.day = 13;
    const m13 = first();
    o.cc = m13.tone === 'old' && m13.go && m13.go.tab === 'cc' && /勤指中心/.test(m13.body);
    // 士氣低：提醒弟兄累了，指向會計人事
    S.cc = Object.assign({}, S.cc, { disp: 3 }); H.morale = 40; S.day = 20;
    const m20 = first();
    o.mor = m20.tone === 'old' && m20.go && m20.go.tab === 'acct:hr';
    H.morale = 70;
    // 署名一致、不是請求信
    o.sign = /退休的老傢伙/.test(m20.body);
    // 分隊擺設跟著士氣變
    const si = 3;
    H.morale = 85; o.poster = stnDecor(si, stnCrew(si)).poster === true;
    H.morale = 40; o.mess = stnDecor(si, stnCrew(si)).mess === true;
    S.day = keep.day; S.cc = keep.cc; H.morale = keep.mor;
    // 出勤準備：只讀，不改車輛狀態
    const u = S.units.find((v) => v.si === si && v.st === 'idle');
    const snap = JSON.stringify(u);
    const st0 = u.st, t0 = u.turn;
    u.st = 'go'; u.turn = 6;
    const snap2 = JSON.stringify(u);
    o.label = stnUnitState(u) === '整裝出勤中' && stnPrep(u);
    const p1 = stnProg(u); u.turn = 1; const p2 = stnProg(u);
    o.prog = p1 >= 0 && p2 > p1 && p2 <= 1;
    u.turn = 6; o.readonly = JSON.stringify(u) === snap2;
    u.st = st0; u.turn = t0;
    o.restored = JSON.stringify(u) === snap;
    o.ok = o.d6 && o.d7none && o.cc && o.mor && o.sign && o.poster && o.mess && o.label && o.prog && o.readonly && o.restored;
    return o;
  })()`);
})();
check(
  '59. 退休的老局長偶爾來信關心（第 6 天起每 7 天），內容看派遣席與士氣，問到能處理的事會附按鈕；分隊擺設隨士氣改變；出勤整裝進度只讀不改車輛',
  oldDir59.ok,
  oldDir59,
);

const visit60 = (() => {
  const sb = createAppSandbox({ seed: 60 });
  return sb.run(`(() => {
    const o = {};
    const si = 3;
    const H = hrEnsure();
    S.money = 500;
    // 巡視前：只讀資訊不建立紀錄
    o.noState = stnVisitInfo(si).visited === false && S.visit === undefined;
    const ev0 = H.ev, m0 = S.money;
    o.visit = stnAct('visit', si) === true && S.money === m0 - STN_VISIT_COST && H.ev > ev0;
    o.once = stnAct('visit', si) === false;
    // 第二間分隊效果較小
    const ev1 = H.ev;
    stnAct('visit', 4);
    o.dimin = H.ev - ev1 < STN_VISIT_MOR[0] + 1e-9 && H.ev - ev1 > 0;
    // 加菜金：扣 3 萬、士氣上升、7 天內同分隊不能再發，當天餐桌加菜
    const m1 = S.money, ev2 = H.ev;
    o.meal = stnAct('meal', si) === true && S.money === m1 - STN_MEAL_COST && H.ev > ev2 && stnMealInfo(si).today;
    o.mealOnce = stnAct('meal', si) === false && stnMealInfo(si).wait === STN_MEAL_DAYS;
    const d0 = S.day;
    S.day = d0 + STN_MEAL_DAYS;
    o.mealAgain = stnMealInfo(si).ok && !stnMealInfo(si).today;
    S.day = d0;
    // 巡視後聽到建言與火警感想：修繕瑣事不再出現；缺人時建言指向會計人事
    const A = stnAdvice(si), F = stnFireTalk(si);
    o.voice = !!A.txt && !!F.txt && typeof stnFinding === 'undefined';
    o.advTab = !A.tab || ['acct:hr', 'cc', 'train', 'rescue', 'rescue:gear', 'civil'].includes(A.tab);
    // 近期火警：放一筆離分隊最近的火警，感想會提到它
    const st = statsEnsure();
    st.hist.unshift({ id: 999, day: S.day, ck: 'fire', nm: '住宅火警', addr: '測試路1號', x: SPOT[si].x[0], y: SPOT[si].x[1], ok: 1, grade: 'A' });
    o.fireTalk = stnFireTalk(si).txt.includes('測試路1號') && stnFireTalk(si).txt.includes('漂亮');
    // 右欄：巡視區塊與在隊車的報停按鈕
    sel = null; selU = null; selStn = si;
    const html = detailHTML();
    o.panel = html.includes('局長巡視') && html.includes('data-oos=') && html.includes('對局務的建言') && html.includes('近期火警') && html.includes('data-stnv="meal:');
    // 交接漣漪：巡視 5 次算一件會被記住的事
    S.visit.tot = 5;
    o.deed = legacyActs().visits === 5;
    o.ok = o.noState && o.visit && o.once && o.dimin && o.meal && o.mealOnce && o.mealAgain && o.voice && o.advTab && o.fireTalk && o.panel && o.deed;
    return o;
  })()`);
})();
check(
  '60. 分隊巡視：帶便當巡視每天每分隊一次（同天越多間效果越小）、加菜金每分隊 7 天一次、巡視後聽到對局務的建言與近期火警感想（不再有修繕瑣事）、右欄可直接報停車輛',
  visit60.ok,
  visit60,
);

const life61 = (() => {
  const sb = createAppSandbox({ seed: 61 });
  return sb.run(`(() => {
    const o = {};
    const si = 3;
    const real = gameMinOfDay;
    const at = (m) => { gameMinOfDay = () => m; return stnLife(si, null); };
    const visit0 = S.visit;
    o.modes = at(450).mode === 'clean' && at(500).mode === 'brief' && at(1020).mode === 'gym' && at(1400).mode === 'night' && ['day', 'drill'].includes(at(600).mode);
    o.leadDay = (() => { gameMinOfDay = () => 1400; return stnLife(si, { id: 1 }).mode === 'day'; })();
    // 穿著：夜裡睡衣、健身運動服、白天勤務服
    o.cloth = stnCloth(at(1400), 'sit', 2) === 'pj' && stnCloth(at(1020), 'run', 1) === 'gym' && stnCloth(at(600), 'sit', 1) === 'duty';
    // 夜裡醒著的人都去睡（沒有打遊戲的晚上）或聚在電腦室
    const L = stnLayout(340, STN_H);
    const nl = at(1400);
    const r = stnLifeSeats(L, nl, 6, [], false);
    o.night = nl.gameNight ? r.seats.every((s) => s[4] === 'office') : r.seats.length === 0 && r.toBed === 6;
    o.brief = stnLifeSeats(L, at(500), 5, [], false).seats.every((s) => s[4] === 'brief');
    // 轄區近日火警：下午兩點開 AAR，洗衣間洗火場衣物
    const st = statsEnsure();
    st.hist.unshift({ id: 9999, day: S.day, ck: 'fire', nm: '住宅火警', addr: '', x: SPOT[si].x[0], y: SPOT[si].x[1], ok: 1 });
    o.aar = at(870).mode === 'aar' && at(600).afterFire;
    // 洽公事由：有火調案時會出現火災筆錄、民意高時有人送點心
    S.fi = { cases: [{ id: 1, st: 'open', x: SPOT[si].x[0], y: SPOT[si].x[1], day: S.day }], fx: [], log: [], nDone: 0, nFail: 0 };
    S.pub = Object.assign({}, S.pub, { v: 90 });
    const kinds = new Set();
    for (let m = 480; m < 1020; m += 5) { const v = stnVisitor(si, at(m)); if (v) kinds.add(v.k); }
    o.kinds = [...kinds].sort().join();
    o.visitor = kinds.has('fire') && kinds.has('snack') && kinds.size >= 4;
    o.noNight = stnVisitor(si, at(1400)) === null;
    // 義消：青壯年比例低時多是年紀大的
    const nm = SPOT[si].n;
    const key = civSectorOfStation(nm);
    civEnsure().sectors[key].youth = 0;
    const v0 = stnVols(si, at(1200));
    civEnsure().sectors[key].youth = 100;
    const v1 = stnVols(si, at(1200));
    o.vol = v0.length > 0 && v0.every((v) => v.old) && v1.every((v) => !v.old);
    // 平面圖下方的文字摘要
    gameMinOfDay = () => 500;
    STN_CACHE.key = '';
    const now = stnNowHTML(si, stnUnits(si));
    o.now = now.includes('stn-now') && (now.includes('勤前教育') || now.includes('出勤整裝中'));
    o.readonly = S.visit === visit0;
    gameMinOfDay = real;
    o.ok = o.modes && o.leadDay && o.cloth && o.night && o.brief && o.aar && o.visitor && o.noNight && o.vol && o.now && o.readonly;
    return o;
  })()`);
})();
check(
  '61. 分隊日常：依時段打掃、勤前教育、健身、夜裡只剩值宿（有時一群人打遊戲）；轄區火警後開 AAR、洗火場衣物；洽公事由隨火調與民意變化；義消年紀依青壯年比例',
  life61.ok,
  life61,
);

const mail62 = (() => {
  const sb = createAppSandbox({ seed: 62 });
  return sb.run(`(() => {
    const o = {};
    S.day = 10;
    S.visit = { day: 9, n: 1, at: {}, tot: 1, meal: { 3: 9 } };
    S.fi = { cases: [{ st: 'open' }, { st: 'open' }, { st: 'open' }], fx: [], log: [], nDone: 0, nFail: 0 };
    S.pub = Object.assign({}, S.pub, { v: 80 });
    hqGearStore().fire.suit = 'blend_drd';
    civEnsure().sectors.rural.youth = 20;
    const seen = new Set();
    for (let d = 10; d < 22; d++) { S.day = d; S.visit.meal[3] = d - 1; for (const m of mailLetters()) seen.add(m.k); }
    o.seen = ['meal', 'fi', 'snack', 'suit', 'volold'].filter((k) => seen.has(k));
    o.go = mailLetters().every((m) => (m.tone !== 'worry' && m.tone !== 'ask') || !!m.go);
    o.ok = o.seen.length === 5 && o.go;
    return o;
  })()`);
})();
check(
  '62. 局長信箱連動分隊日常：加菜金道謝、火調積案、民眾送點心、新防火衣、鄉間義消老化（有請求的信附前往按鈕）',
  mail62.ok,
  mail62,
);
