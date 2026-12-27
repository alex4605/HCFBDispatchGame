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
const hose52 = [60, 62, 52, 53, 57].reduce((r, seed) => (r && r.got && r.steady ? r : hoseTry52(seed)), null);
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
      // 看得出規模還不夠：待救人數沒到宣告門檻就不給宣告（情境本身傷患多，先壓到門檻以下）
      inc.tac.vtot = HIST_MIN_VIC - 1;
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
