'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 特殊日：四種災害（重大等級）都能預警→發生→額外進線→結算；停電疑似火警有誤判與真火警；義消車不存檔
  const r = await p.evaluate(() => {
    const out = {};
    S.day = 21;
    S.money = 99999;
    S.rep = 300;
    for (const k of ['typhoon', 'rain', 'quake', 'outage', 'wildfire', 'resilience']) {
      const er = sdaySchedule(k, 1, true);
      sdayPrep('vol');
      sdayPrep('eoc');
      if (k === 'wildfire') {
        sdayPrep('wf_heli');
        sdayPrep('wf_crew');
        sdayPrep('wf_water');
      }
      if (k === 'resilience') {
        sdayPrep('res_opfor');
        sdayPrep('res_civ');
        sdayPrep('res_med');
      }
      let vol = 0,
        volOn = 0,
        saveTmp = -1,
        seen = 0,
        slow = 1;
      const run = () => {
        step(0.05);
        if (!TAC.open) stratAI(0.05);
      };
      let n = 0;
      while ((S.sday.sched || S.sday.cur || S.sday.wrap) && n < 30000) {
        run();
        n++;
        if (S.sday.cur && !seen) {
          seen = 1;
          slow = Math.min(...SDS);
        }
        if (n % 200 === 0) {
          const vs = S.units.filter((u) => u.vol);
          vol = Math.max(vol, vs.length);
          volOn += vs.filter((u) => u.volOn).length;
          if (vs.length && saveTmp < 0) saveTmp = saveSnapshot().units.filter((u) => u.temp || u.vol).length;
        }
      }
      for (let i = 0; i < 8000 && S.units.some((u) => u.temp); i++) run();
      const L = S.sday.log[0];
      out[k] = {
        er,
        vol,
        volOn,
        tc: S.sday.log[0].tc,
        qk: k === 'quake',
        saveTmp,
        slow,
        L,
        left: S.units.filter((u) => u.temp).length,
        sev: S.inc.filter((i) => i.sd).length,
      };
    }
    // 測試城鎮韌性演習：終止演習代價計算（有無真實急迫災情）、釋放車輛與紅軍假想敵標記
    S.inc.length = 0;
    const curR = {
      id: 998,
      k: 'resilience',
      lv: 0,
      t0: S.t,
      t1: S.t + 1e9,
      sp: 1e9,
      prep: { res_opfor: 1 },
      st: { n: 0, ok: 0, fail: 0, abort: 0, sF: 0, sR: 0 },
      area: null,
    };
    S.sday.cur = curR;
    const dOpfor = sdaySpawn(curR, 'tactical');
    const dUxo = sdaySpawn(curR, 'hazmat');
    const costIdle = dOpfor ? sdayAbortCost(dOpfor) : null;
    const realFire = window.spawnK({ k: 'mfire' });
    const costBusy = dOpfor ? sdayAbortCost(dOpfor) : null;
    const uTest = S.units.find((u) => u.st === 'idle' && u.code === '91') || S.units.find((u) => u.st === 'idle');
    if (dOpfor && uTest) send(dOpfor, uTest);
    const repBefore = S.rep;
    const polBefore = hazEnsure().rel.pol;
    const medBefore = hazEnsure().rel.med;
    // 驗證紅軍假想敵於戰術系統中設定 opfor=1，且演習期間一定比例替換為步兵班／後備步兵班＋三種軍用越野車差分
    let opforFlag = 0,
      milInf = 0,
      milRes = 0,
      milPol = 0,
      hvVars = new Set(),
      drawMilOk = false;
    if (dOpfor) {
      dOpfor.rev = 1;
      tacInit(dOpfor);
      const b = dOpfor.tac;
      opforFlag = b && b.rtf && b.rtf.opfor && b.rtf.threats.some((t) => t.opfor) ? 1 : 0;
      if (b && b.rtf) {
        for (let w = 1; w <= 60; w++) {
          const tr = tacRtfPickTier(b.rtf, (w % 9) + 1, w % 8);
          if (tr === 'infantry') milInf++;
          else if (tr === 'reserve') milRes++;
          else milPol++;
        }
        for (let j = 0; j < 24; j++) {
          hvVars.add(tacRtfPickHmmwv('infantry'));
          hvVars.add(tacRtfPickHmmwv('reserve'));
        }
        // 測試繪製步兵班、後備步兵班與開頂／硬頂／機槍盾三種軍用越野車無錯誤
        const cv = document.createElement('canvas');
        cv.width = 240;
        cv.height = 160;
        const gg = cv.getContext('2d');
        for (const tr of ['infantry', 'reserve']) {
          tacRtfOfficer(gg, tr, 6, { gun: 'rifle', step: 0.4, lead: 1, saw: tr === 'infantry' });
          tacRtfOfficer(gg, tr, 6, { gun: 'rifle', kneel: 1, flash: 1, rec: 0.5 });
          for (const vv of ['open', 'hardtop', 'turret']) tacRtfCar(gg, tr, 44, 21, 1, 1, 3, 2.5, vv, 1);
        }
        drawMilOk = true;
      }
    }
    const aborted = dOpfor ? sdayAbortDrill(dOpfor) : false;
    const resCheck = {
      uxoKind: dUxo ? dUxo.drillKind : null,
      opforInc: dOpfor ? !!dOpfor.drillOpfor : false,
      opforFlag,
      milInf,
      milRes,
      milPol,
      hvVars: [...hvVars].sort(),
      drawMilOk,
      costIdle,
      costBusy,
      aborted,
      released: uTest ? uTest.inc === null : false,
      removed: dOpfor ? !S.inc.includes(dOpfor) : false,
      abortCnt: curR.st.abort,
      repDelta: Math.round((S.rep - repBefore) * 10) / 10,
      polDelta: hazEnsure().rel.pol - polBefore,
      medDelta: hazEnsure().rel.med - medBefore,
    };
    if (dUxo && S.inc.includes(dUxo)) S.inc.splice(S.inc.indexOf(dUxo), 1);
    if (realFire && S.inc.includes(realFire)) S.inc.splice(S.inc.indexOf(realFire), 1);
    // 驗證電腦派遣員（stepCC）對電線掉落（powerline）會自動通報電力公司斷電，不再卡死
    const prevCC = Object.assign({}, S.cc);
    S.cc = { disp: 2, nurse: 0, dispOn: 1, nurseOn: 0, t: 0 };
    const plInc = window.spawnK({ k: 'powerline' });
    let plPow1 = false,
      plDone = false;
    if (plInc) {
      plInc.addrAt = 0;
      // 抽到偏遠地點時，等帶絕緣工具的救助車就要 5 分多鐘，所以給 9 分鐘
      for (let i = 0; i < 10800 && S.inc.includes(plInc); i++) {
        step(0.05);
        if (plInc.pow >= 1) plPow1 = true;
      }
      plDone = !S.inc.includes(plInc);
    }
    S.cc = prevCC;
    const plCheck = { spawned: !!plInc, plPow1, plDone };
    let fake = 0,
      real = 0;
    S.sday.cur = {
      id: 999,
      k: 'outage',
      lv: 0,
      t0: S.t,
      t1: S.t + 1e9,
      sp: 1e9,
      prep: {},
      st: { n: 0, ok: 0, fail: 0, sF: 0, sR: 0 },
      area: null,
    };
    for (let i = 0; i < 150; i++) {
      const inc = sdaySpawn(S.sday.cur);
      if (!inc) continue;
      if (inc.k !== 'smokerep') {
        S.inc.splice(S.inc.indexOf(inc), 1);
        continue;
      }
      const n0 = inc.need.reduce((a, g) => a + g.n, 0);
      reveal(inc, { cs: '測試' });
      const n1 = inc.need.reduce((a, g) => a + g.n, 0);
      if (inc.pm.real) {
        if (n1 > n0) real++;
      } else if (inc.dur <= 6) fake++;
      S.inc.splice(S.inc.indexOf(inc), 1);
    }
    // 驗證歷史性案件分類、一般案件 ICS 更名「檢傷區／醫療區」、主動演訓按鈕、模擬演練預設收合、分隊數比例進線頻率與國軍救災支援班
    const prevSimFold = !!UI_FOLD.sdaySim;
    UI_FOLD.sdaySim = false;
    const hqHtml = sdayHQHTML();
    UI_FOLD.sdaySim = true;
    const hqHtmlOpen = sdayHQHTML();
    UI_FOLD.sdaySim = prevSimFold;
    const prevNst = S.nst;
    const prevCur = S.sday.cur;
    const freqDuringSday = spawnFreq();
    S.sday.cur = null;
    // S.nst 含 2 個港務分隊；進線頻率只看一般分隊數（14／28／51）
    S.nst = NST0;
    const freq14 = spawnFreq();
    S.nst = NST0 + 14;
    const freq28 = spawnFreq();
    S.nst = NST0 + 37;
    const freq51 = spawnFreq();
    S.nst = prevNst;
    S.sday.cur = prevCur;
    const budD1 = econDailyBudget(1, 100, 14);
    const budD40 = econDailyBudget(40, 100, 14);
    const budD90 = econDailyBudget(90, 250, 51);
    const lblGenTri = tacStnLabel('triage', { k: 'mfire' }, null);
    const lblGenTrt = tacStnLabel('treat', { k: 'mfire' }, null);
    const lblHistTri = tacStnLabel('triage', { k: 'mci' }, null);
    const lblHistTrt = tacStnLabel('treat', { k: 'mci' }, null);
    let milSpawned = 0,
      milFoot = 0,
      milVeh = 0,
      milBlockAtk = false,
      milRookieEq = false;
    for (let i = 0; i < 40; i++) {
      const mi = window.spawnK({ k: 'mfire' });
      if (!mi) continue;
      mi.drill = 1;
      mi.rev = 1;
      tacInit(mi);
      const mb = mi.tac;
      if (mb && mb.mil) {
        milSpawned++;
        if (mb.mil.veh) milVeh++;
        else milFoot++;
        const mq = mb.sq.find((x) => x.mil);
        if (mq) {
          milBlockAtk = !!tacTcertCan(mb, mq, 'attack', 0, 0);
          milRookieEq =
            TAC_SKL[mq.sk].t === TAC_SKL.rookie.t &&
            TAC_SKL[mq.sk].w === TAC_SKL.rookie.w &&
            TAC_SKL[mq.sk].fat === TAC_SKL.rookie.fat;
        }
      }
      S.inc.splice(S.inc.indexOf(mi), 1);
    }
    const newFeatCheck = {
      hqOptIn: hqHtml.includes('參與全國城鎮韌性防空演習'),
      hqSimFoldBtn: hqHtml.includes('data-fold="sdaySim"'),
      hqSimHiddenClosed: !hqHtml.includes('data-hlaunch=') && !hqHtml.includes('data-sdgo="typhoon:0"'),
      hqSimShownOpen: hqHtmlOpen.includes('data-hlaunch=') && hqHtmlOpen.includes('data-sdgo="typhoon:0"'),
      freqDuringSday,
      freq14,
      freq28,
      freq51,
      budD1Base: budD1.base,
      budD40Base: budD40.base,
      budD90Gross: budD90.gross - budD90.recur,
      budD90Cap: budD90.cap,
      budD90Capped: budD90.capped,
      lblGenTri,
      lblGenTrt,
      lblHistTri,
      lblHistTrt,
      histMci: tacIsHistoric({ k: 'mci' }, null),
      histMfire: tacIsHistoric({ k: 'mfire' }, null),
      milSpawned,
      milFoot,
      milVeh,
      milBlockAtk,
      milRookieEq,
    };
    S.sday.cur = null;
    SDS = null;
    return { out, fake, real, resCheck, plCheck, newFeatCheck };
  });
  const ev = Object.values(r.out);
  ok(
    '特殊日：颱風／豪雨／地震／停電／山林大火／城鎮韌性演習皆完成並結算',
    ev.every(
      (e) =>
        !e.er &&
        e.L &&
        e.L.n >= 5 &&
        e.L.ok >= e.L.n * 0.6 &&
        (e.qk ? e.vol === 0 : e.vol > 0 && e.volOn > 0 && e.saveTmp === 0) &&
        e.left === 0,
    ) && !errs.length,
    { out: r.out, errs: errs.slice(0, 3) },
  );
  ok(
    '特殊日：城鎮韌性演習（UXO／紅軍假想敵／步兵與後備越野車替換／終止演習與真實災情代價減免）',
    r.resCheck.uxoKind === 'uxo' &&
      r.resCheck.opforInc &&
      r.resCheck.opforFlag === 1 &&
      r.resCheck.milInf > 0 &&
      r.resCheck.milRes > 0 &&
      r.resCheck.milPol > 0 &&
      r.resCheck.hvVars.length === 3 &&
      r.resCheck.drawMilOk &&
      r.resCheck.costIdle &&
      !r.resCheck.costIdle.realBusy &&
      r.resCheck.costIdle.pol < -2 &&
      r.resCheck.costBusy &&
      r.resCheck.costBusy.realBusy &&
      r.resCheck.costBusy.med > 0 &&
      r.resCheck.aborted &&
      r.resCheck.released &&
      r.resCheck.removed &&
      r.resCheck.abortCnt === 1 &&
      r.resCheck.repDelta === -0.5 &&
      !errs.length,
    r.resCheck,
  );
  ok(
    '電腦派遣員：電線掉落案件自動通報電力公司斷電並順利結案不卡住',
    r.plCheck.spawned && r.plCheck.plPow1 && r.plCheck.plDone && !errs.length,
    r.plCheck,
  );
  ok(
    '歷史性案件分層、一般戰術「檢傷區／醫療區」、災管科模擬演練預設收合、分隊比例進線頻率、公務預算上限與國軍救災支援班',
    r.newFeatCheck.hqOptIn &&
      r.newFeatCheck.hqSimFoldBtn &&
      r.newFeatCheck.hqSimHiddenClosed &&
      r.newFeatCheck.hqSimShownOpen &&
      r.newFeatCheck.freqDuringSday === 1 &&
      r.newFeatCheck.freq14 === 1 &&
      r.newFeatCheck.freq28 === 2 &&
      Math.abs(r.newFeatCheck.freq51 - 51 / 14) < 1e-9 &&
      // 日常預算縮緊：300 起、前 20 天每天 +8、之後每天 +1、上限 600；滿編 51 隊也碰不到市府上限（更多經費靠特別預算）
      r.newFeatCheck.budD1Base === 380 &&
      r.newFeatCheck.budD40Base === 479 &&
      r.newFeatCheck.budD90Gross < r.newFeatCheck.budD90Cap &&
      r.newFeatCheck.budD90Capped === false &&
      r.newFeatCheck.lblGenTri === '檢傷區' &&
      r.newFeatCheck.lblGenTrt === '醫療區' &&
      r.newFeatCheck.lblHistTri === '檢傷站' &&
      r.newFeatCheck.lblHistTrt === '醫療站' &&
      r.newFeatCheck.histMci &&
      !r.newFeatCheck.histMfire &&
      r.newFeatCheck.milSpawned > 5 &&
      r.newFeatCheck.milFoot > 0 &&
      r.newFeatCheck.milVeh > 0 &&
      r.newFeatCheck.milBlockAtk &&
      r.newFeatCheck.milRookieEq &&
      !errs.length,
    r.newFeatCheck,
  );
  ok(
    '特殊日：義消到場支援、T-CERT 先行處置',
    ev.some((e) => e.vol > 0) && ev.reduce((a, e) => a + (e.L.tc || 0), 0) > 0,
    ev.map((e) => [e.vol, e.volOn, e.L.tc]),
  );
  ok(
    '特殊日：道路減速（淹水、橋梁檢查、號誌停擺、演訓交管）',
    ev.every((e) => e.slow < 1),
    ev.map((e) => e.slow),
  );
  const m = await p.evaluate(() => {
    const mk = (k) => {
      const d = KIND[k];
      return { k, rev: 1, pm: { lvl: d.fire ? 1 : undefined }, ma: {} };
    };
    const ks = ['forest', 'mci', 'collapse', 'hifire', 'buscrash'],
      r = {};
    for (const k of ks) r[k] = Object.keys(MA_DEF).filter((x) => maOK(mk(k), x));
    const f3 = mk('hifire');
    f3.pm.lvl = 3;
    r.hifire3 = Object.keys(MA_DEF).filter((x) => maOK(f3, x));
    return r;
  });
  ok(
    '跨縣市支援分類型：山林→山林火警、大傷→救護量能、倒塌→救助量能、三級火警→大型火警',
    m.forest.includes('tnw') &&
      !m.forest.includes('tn') &&
      m.mci.includes('tne') &&
      m.mci.includes('pte') &&
      m.collapse.includes('tnr') &&
      m.collapse.includes('nfa') &&
      !m.hifire.length &&
      m.hifire3.includes('tn') &&
      m.hifire3.includes('pt') &&
      !m.hifire3.includes('tne') &&
      m.buscrash.includes('tne') &&
      m.buscrash.includes('ptr'),
    m,
  );
  ok('停電疑似火警：多數為發電機白煙、少數真火警增派', r.fake >= 10 && r.real >= 1 && r.fake > r.real * 2, {
    fake: r.fake,
    real: r.real,
  });
  await p.close();
};
