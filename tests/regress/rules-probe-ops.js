'use strict';
// 規則探針：現場配置、升級派車、救護裝備、車輛聯動、局處頁、警笛與派遣；在頁面內執行，結果由 rules.js 判定

module.exports = () => {
  const badPoolB = [];
  for (const z in POOLB)
    for (const lv in POOLB[z]) for (const k of POOLB[z][lv]) if (kindNeedsBig(k)) badPoolB.push(z + ':' + lv + ':' + k);
  const bigCell = SPOT[0].x;
  let seq = 9000;
  const mkInc = (k, extra) =>
    Object.assign(
      {
        id: ++seq,
        k,
        n: KIND[k].n,
        addr: '測試路1號',
        x: bigCell[0],
        y: bigCell[1],
        ax: bigCell[0],
        ay: bigCell[1],
        z: 'city',
        bigOK: true,
        rev: 1,
        al: 0,
        need: [],
        pm: {},
        log: [],
        t: S.t,
        dur: 60,
        work: 0,
      },
      extra || {},
    );
  let heightOk = 0;
  for (let i = 0; i < 20; i++) {
    const inc = mkInc('height');
    tacInit(inc);
    const B = inc.tac;
    const o = B && B.L.N[B.oc];
    if (o && o.wins && o.wins.some((w) => B.sd[w] && B.sd[w].road && B.sd[w].big)) heightOk++;
  }
  // 報案內容決定軌道現場（月台／平交道／軌道旁），明確指定，不靠亂數抽到哪一種
  const railStats = (k, sc) => {
    const inc = mkInc(k, sc ? { pm: { sc } } : undefined);
    tacInit(inc);
    const B = inc.tac;
    const carVic = B.cells
      .filter((c) => {
        const n = B.L.N[c.c];
        return n && (n.kind === 'rcar' || n.kind === 'loco');
      })
      .reduce((a, c) => a + c.vic, 0);
    return { vtot: B.vtot, carVic };
  };
  const mrt = railStats('transit'),
    lrt = railStats('train', ['平交道有車被撞，人還在車上', '柵欄斷掉了，車頭整個變形']),
    sub = railStats('subchem'),
    der = railStats('derail');
  // 戰術頁內直接升級二／三級火警
  S.inc = [];
  const incF = mkInc('mfire', { rev: 1, al: 0 });
  S.inc.push(incF);
  sendLv(incF, 1);
  reindex();
  const n1 = onScene(incF).length;
  tacInit(incF);
  tacOpen(incF);
  // 升級火警的按鈕在「現場車輛」面板的「呼叫支援」
  document.querySelector('#tacSide [data-tmpane="fleet"]').click();
  document.querySelector('[data-tftab="call"]').click();
  const btn2 = document.querySelector('[data-tlv="2"]');
  if (btn2) btn2.click();
  const al2 = incF.al,
    n2 = onScene(incF).length;
  const btn3 = document.querySelector('[data-tlv="3"]');
  if (btn3) btn3.click();
  const al3 = incF.al,
    n3 = onScene(incF).length;
  tacClose();
  // 救護編組白名單與頭盔防護
  const fullOk = ['mrescue', 'search'].every((k) => TAC_EMS_FULL.has(k));
  const condOk = [
    'tactical',
    'hiway',
    'train',
    'transit',
    'derail',
    'forced',
    'lift',
    'kidcar',
    'machine',
    'stuck',
    'airlanding',
    'crane',
    'majorind',
    'brawl',
    'polinj',
    'tree',
  ].every((k) => TAC_EMS_COND.has(k));
  const gs = hqGearStore(),
    prevEmsH = gs.ems.helmet,
    prevResH = gs.rescue.helmet;
  const rubCell = (shore) => ({ s: 0, h: 0, gh: 0, hz: 0, o2: 21, fuel: 0, rub: 1, shore });
  gs.ems.helmet = 'cap';
  const capDmg = tacHelmetDmgMult({ ty: 'ems' }, false),
    capShored = tacEmsSafe(rubCell(1));
  gs.ems.helmet = 'abs';
  const absBluntDmg = tacHelmetDmgMult({ ty: 'ems' }, false),
    absBladeDmg = tacHelmetDmgMult({ ty: 'ems' }, true),
    absBluntHit = tacHelmetHitMult({ ty: 'ems' }, false);
  const absShored = tacEmsSafe(rubCell(1)),
    absUnshored = tacEmsSafe(rubCell(0));
  gs.rescue.helmet = 'pchdpe';
  const pcDmg = tacHelmetDmgMult({ ty: 'resc' }, false);
  gs.rescue.helmet = 'kevlar';
  const kevDmg = tacHelmetDmgMult({ ty: 'resc' }, false);
  gs.ems.helmet = prevEmsH;
  gs.rescue.helmet = prevResH;
  // 抽水幫浦與淹水地下道／豪雨聯動
  const incFl = mkInc('flood');
  S.inc.push(incFl);
  const u11 = S.units.find((u) => u.code === '11'),
    u61 = S.units.find((u) => u.code === '61');
  const c11 = vehCloneCfg(u11.cfg),
    c61 = vehCloneCfg(u61.cfg);
  const setBody = (u, patch) => {
    const c = vehFactoryCfg(u.code);
    Object.assign(c.body, patch);
    vehApplyToUnit(u, c);
  };
  u11.inc = incFl.id;
  u11.st = 'work';
  u61.inc = null;
  u61.st = 'idle';
  reindex();
  setBody(u11, { subpump: 'none' });
  const drainBase = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
  setBody(u11, { subpump: 'elec' });
  const drainElec = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
  u61.inc = incFl.id;
  u61.st = 'work';
  setBody(u61, { subpump61: 'elec' });
  reindex();
  const drainWith61 = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
  if (!S.sday) S.sday = { cur: null };
  S.sday.cur = { k: 'rain' };
  const drainRain = tacFloodDrainMult(incFl, { vcfg: u11.vstats });
  S.sday.cur = null;
  vehApplyToUnit(u11, c11);
  vehApplyToUnit(u61, c61);
  u11.inc = null;
  u11.st = 'idle';
  u61.inc = null;
  u61.st = 'idle';
  reindex();
  // 主動安全（ADAS／V2X）與特殊日減速／事故率聯動
  const mkU = (safety) => {
    const c = vehFactoryCfg('11');
    c.body.safety_md = safety;
    return { code: '11', cfg: c, vstats: vehEval('11', c).stats };
  };
  const uStd = mkU('std'),
    uAdas = mkU('adas'),
    uPro = mkU('adas_pro');
  SDS = new Float32Array(N * N).fill(1);
  const tk = K(bigCell[0], bigCell[1]);
  S.sday.cur = { k: 'rain' };
  SDS[tk] = 0.5;
  const rainSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uAdas, tk), sdayUnitSlow(uPro, tk)];
  const rainCrash = [sdayCrashFactor(uStd), sdayCrashFactor(uAdas), sdayCrashFactor(uPro)];
  S.sday.cur = { k: 'outage' };
  SDS[tk] = 0.8;
  const outSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uAdas, tk), sdayUnitSlow(uPro, tk)];
  const outCrash = [sdayCrashFactor(uStd), sdayCrashFactor(uAdas), sdayCrashFactor(uPro)];
  S.sday.cur = { k: 'quake' };
  SDS[tk] = 0.3;
  const quakeSlow = [sdayUnitSlow(uStd, tk), sdayUnitSlow(uPro, tk)];
  S.sday.cur = null;
  SDS = null;
  return {
    badPoolB,
    heightOk,
    mrt,
    lrt,
    sub,
    der,
    al2,
    al3,
    n1,
    n2,
    n3,
    fullOk,
    condOk,
    capDmg,
    capShored,
    absBluntDmg,
    absBladeDmg,
    absBluntHit,
    absShored,
    absUnshored,
    pcDmg,
    kevDmg,
    drainBase,
    drainElec,
    drainWith61,
    drainRain,
    rainSlow,
    rainCrash,
    outSlow,
    outCrash,
    quakeSlow,
    deptOk: (() => {
      const st = statsEnsure();
      const prevHeat = st.heat.slice();
      st.heat.push(
        { x: 10, y: 12, cls: 'fire', fail: 0, day: 1 },
        { x: 11, y: 13, cls: 'ems', fail: 1, day: 1 },
        { x: NaN, y: undefined, cls: 'resc', fail: 0, day: 1 },
      );
      const cv = document.createElement('canvas');
      cv.width = 480;
      cv.height = 240;
      const g = cv.getContext('2d');
      const fns = [
        drawDeptStats,
        drawDeptSec,
        drawDeptAcct,
        drawDeptCivil,
        drawDeptEms,
        drawDeptRescue,
        drawDeptMgmt,
        drawDeptPrev,
        drawDeptInsp,
      ];
      for (const fn of fns) fn(g, 480, 240, 1.5);
      st.heat = prevHeat;
      return fns.length;
    })(),
    siren: (() => {
      const h = SIREN_TYPE.hilo,
        y = SIREN_TYPE.yelp;
      let voiceOk = true,
        dutyRatio = 0;
      try {
        const v1 = sirenVoice('hilo', 1),
          v2 = sirenVoice('yelp', 2);
        if (v1 && !v1.osc2) voiceOk = false;
        if (v2 && !v2.osc2) voiceOk = false;
        if (v1 && v1.lfo && v1.lfo.buffer) {
          const ch = v1.lfo.buffer.getChannelData(0);
          let pos = 0;
          for (let i = 0; i < ch.length; i++) if (ch[i] > 0) pos++;
          dutyRatio = +(pos / ch.length).toFixed(3);
        } else if (v1) {
          voiceOk = false;
        }
        sirenStopAll();
      } catch {
        voiceOk = false;
      }
      const sp = 3 * (h.spread || 0);
      return {
        hiloLo: h.f - h.dev,
        hiloLoMin: h.f - sp - h.dev,
        hiloLoMax: h.f + sp - h.dev,
        hiloHi: h.f + h.dev,
        hiloHiMin: h.f - sp + h.dev,
        hiloHiMax: h.f + sp + h.dev,
        hiloHiDur: h.hiDur,
        hiloLoDur: h.loDur,
        dutyRatio,
        yelpLo: y.f - y.dev,
        yelpHi: y.f + y.dev,
        yelpLf: y.lf,
        mixOk: h.wave === 'square' && h.wave2 === 'triangle' && y.wave === 'square' && y.wave2 === 'triangle',
        voiceOk,
      };
    })(),
    emsGear: (() => {
      const prevTv = TAC.tv;
      TAC.tv = { 9999: { x: 100, y: 100, len: 30, wid: 14, s: 's', vert: 0 } };
      const gm = tacGearMember({ st: {} }, { u: 9999, ty: 'ems', rdy: S.t + 4 }, 0, 2, 5, 1.2);
      TAC.tv = prevTv;
      return { ok: !!gm, scba: gm && gm.scba, cyl: gm && gm.cyl };
    })(),
    airportPool: (() => {
      const ap = POOL.airport[3] || [];
      const banned = ['dv', 'farmfire', 'grassfire', 'bee', 'snake', 'search', 'birth', 'doa', 'psych', 'crisis'];
      const bad = banned.filter((k) => ap.includes(k));
      const hasCore = ['aircraft', 'airlanding', 'fact', 'lift', 'ems'].every((k) => ap.includes(k));
      return { len: ap.length, bad, hasCore };
    })(),
    passkey: (() => {
      const P = SFX_PASSKEY_SPEC;
      let callOk = true;
      try {
        SFX.unlocked = true;
        sfxPasskey();
      } catch {
        callOk = false;
      }
      return {
        bloopDur: P.bloop.dur,
        bloopF: [P.bloop.f0, P.bloop.f1],
        gap1: P.gap1,
        c1Dur: P.chirp1.dur,
        c1F: [P.chirp1.f0, P.chirp1.f1],
        gap2: P.gap2,
        c2Dur: P.chirp2.dur,
        c2F: [P.chirp2.f0, P.chirp2.f1],
        total: P.totalDur,
        callOk,
      };
    })(),
    lodFlow: (() => {
      const prevLod = S.lod ? JSON.parse(JSON.stringify(S.lod)) : null;
      const prevMoney = S.money,
        prevRep = S.rep,
        prevDay = S.day;
      const H = hazEnsure();
      const prevRel = Object.assign({}, H.rel),
        prevOldLen = H.old.length;
      S.lod = null;
      S.money = 1000;
      S.rep = 80;
      H.rel = { pol: 50, med: 50 };
      // 1) 因公受傷：外部聯合調查 → 報告出爐 → 從優慰問＋全文公開
      const c1 = lodRegister(
        { id: 8801, k: 'mfire', nm: '住宅火警', addr: '測試路88號' },
        { viol: { noRit: 1 }, st: { icp: 1 } },
        { u: 501, cs: '成德11', ty: 'pump', n: 3, downWhy: '遭遇閃燃' },
        'injury',
      );
      const pend1 = lodPending();
      const started1 = lodStartInv(c1.id, 'ext');
      S.day++;
      lodDaily();
      const rep1Ready = c1.st === 'report' && c1.report && c1.report.opts.length === 3;
      const html1 = hqLodHTML();
      const dec1 = lodDecide(c1.id, 'full');
      const afterInj = { money: S.money, pol: H.rel.pol, med: H.rel.med, rep: S.rep };
      // 2) 因公殉職：內部調查 → 報告出爐 → 封存歸責（省經費但扣評鑑／媒體並寫入舊案 lodhide）
      const c2 = lodRegister(
        { id: 8802, k: 'fact', nm: '工廠火警', addr: '工業路99號' },
        { viol: { noRit: 1, noAcc: 1 }, st: {} },
        { u: 502, cs: '成德16', ty: 'pump', n: 3, downWhy: '樓板坍塌' },
        'lodd',
      );
      lodStartInv(c2.id, 'int');
      S.day++;
      lodDaily();
      const rep2Ready = c2.st === 'report' && c2.report && c2.report.opts.length === 4;
      const dec2 = lodDecide(c2.id, 'cover');
      const hasLodHide = H.old.some((o) => o.t === 'lodhide');
      const tot = Object.assign({}, lodEnsure().tot);
      const acctComp = S.acct && S.acct.tot ? S.acct.tot.comp || 0 : 0;
      // 還原測試狀態
      S.lod = prevLod;
      S.money = prevMoney;
      S.rep = prevRep;
      S.day = prevDay;
      H.rel = prevRel;
      H.old.length = prevOldLen;
      return {
        pend1,
        started1,
        rep1Ready,
        dec1,
        afterInj,
        rep2Ready,
        dec2,
        hasLodHide,
        tot,
        acctComp,
        htmlOk: html1.includes('data-loddec='),
      };
    })(),
    policeAndDoa: (() => {
      const roleCheck = {
        doa: polRoleOf({ k: 'doa', pm: {} }),
        doacrime: polRoleOf({ k: 'doacrime', pm: {} }),
        odor: polRoleOf({ k: 'odor', pm: {} }),
        emsDead: polRoleOf({ k: 'ems', pm: { dead: 1 } }),
        rtc: polRoleOf({ k: 'rtc', pm: {} }),
        hiway: polRoleOf({ k: 'hiway', pm: {} }),
        pileup: polRoleOf({ k: 'pileup', pm: {} }),
        crowd: polRoleOf({ k: 'crowd', pm: {} }),
        mci: polRoleOf({ k: 'mci', pm: {} }),
        dv: polRoleOf({ k: 'dv', pm: {} }),
        overdose: polRoleOf({ k: 'overdose', pm: {} }),
        campus: polRoleOf({ k: 'campus', pm: {} }),
      };
      const autoKinds = [
        'doa',
        'doacrime',
        'odor',
        'forced',
        'dv',
        'psych',
        'crisis',
        'overdose',
        'campus',
        'crowd',
        'mci',
        'hazmat',
        'rtc',
        'hiway',
        'pileup',
        'buscrash',
        'train',
        'derail',
        'sinkhole',
        'nightmkt',
        'subchem',
      ];
      const autoMissing = autoKinds.filter((k) => !polNeedsAuto({ k, pm: {} }));
      // 確認首車到場（reveal）自動通報 110 並經 stepAgencies 到場（pol 0 -> 1 -> 2）
      const ic = window.spawnK({ k: 'doa' });
      const u0 = S.units.find((u) => isAmb(u)) || S.units[0];
      const polBefore = ic.pol;
      reveal(ic, u0);
      const polAfterReveal = ic.pol;
      stepAgencies(ic, KIND[ic.k], (ic.polT || 50) + 5, u0);
      const polAfterWait = ic.pol;
      const doaSvg = portraitDoaHTML(ic);
      const idx = S.inc.indexOf(ic);
      if (idx >= 0) S.inc.splice(idx, 1);
      // 確認畫布繪製 DOA 與警方支援圖層無錯誤
      let drawOk = true;
      try {
        const cv = document.createElement('canvas');
        cv.width = 160;
        cv.height = 160;
        const g2 = cv.getContext('2d');
        tacVicDraw(g2, 80, 80, 12, 0.1, { pose: 'doa', pol: 1, seed: 1, T: 1 });
        tacMan(g2, 40, 40, 6, '#f3c43b', 0, { role: 'tcert', step: 0.4, t: 1 });
      } catch {
        drawOk = false;
      }
      return {
        roleCheck,
        autoMissing,
        polBefore,
        polAfterReveal,
        polAfterWait,
        doaSvgOk: doaSvg.includes('<svg') && doaSvg.includes('明顯死亡'),
        drawOk,
      };
    })(),
    tcertCheck: (() => {
      const skTc = TAC_SKL.tcert,
        skRk = TAC_SKL.rookie,
        skVl = TAC_SKL.vol;
      const weakerThanBoth =
        !!skTc &&
        skTc.t > skRk.t &&
        skTc.t > skVl.t &&
        skTc.w < skRk.w &&
        skTc.w < skVl.w &&
        skTc.fat > skRk.fat &&
        skTc.fat > skVl.fat;
      const hotTc = tacHotLim({ tcert: 1, sk: 'tcert', ty: 'crew' });
      const hotRk = tacHotLim({ rookie: 1, sk: 'rookie', ty: 'pump' });
      const hotVl = tacHotLim({ vol: 1, sk: 'vol', ty: 'crew' });
      // 建立帶 T-CERT 的災情並進戰術板：驗證玩家剛到時即已在進行輕搜救
      const ic = window.spawnK({ k: 'mfire' });
      ic.tcert = 1;
      ic.tcertN = '光華里';
      tacInit(ic);
      const B = ic.tac;
      tacSync(ic);
      const q = B.sq.find((x) => x.tcert);
      const activeOnArrival = !!(q && (q.task === 'search' || q.task === 'clear' || B.tcert.act.length > 0));
      const refuseAtk = q ? tacCan(B, q, 'attack', B.bf, 1) : '';
      const refuseForce = q ? tacCan(B, q, 'force', B.bf, 1) : '';
      const smokeCell = B.cells.find((x) => x.s >= 0.2 || x.h >= 0.1);
      const refuseSmoke = q && smokeCell ? tacRefuse(B, q, 'search', smokeCell.f, smokeCell.c) : 'ok';
      const tcSvg = portraitTcertHTML(ic);
      const noTic = !!(q && !tacTIC(q) && tacGear(B, q).includes('無 TIC'));
      const idx = S.inc.indexOf(ic);
      if (idx >= 0) S.inc.splice(idx, 1);
      // DOA 詳情面板不顯示「後送 XX醫院」，改顯示不後送與警方保全
      const doaIc = window.spawnK({ k: 'doa' });
      doaIc.pm.cc = doaIc.pm.cc !== undefined ? doaIc.pm.cc : 0;
      const doaHtml = dMedRescue(doaIc, KIND[doaIc.k]);
      const doaNoHosp = !doaHtml.includes('後送 ') && doaHtml.includes('不後送');
      const dIdx = S.inc.indexOf(doaIc);
      if (dIdx >= 0) S.inc.splice(dIdx, 1);
      return {
        weakerThanBoth,
        hotTc,
        hotRk,
        hotVl,
        hasSq: !!q,
        activeOnArrival,
        refuseAtk: !!refuseAtk,
        refuseForce: !!refuseForce,
        refuseSmoke: !!refuseSmoke,
        noTic,
        doaNoHosp,
        tcSvgOk: tcSvg.includes('<svg') && tcSvg.includes('T-CERT'),
      };
    })(),
    polSirenSlide: (() => {
      // 1) 非 RTF 警方倒數 < 20s 應有接近中的 yelp 警笛聲，到場後消失
      const w1 = sirenWanted({ id: 9901, pol: 1, polT: 8, tac: {} });
      const w2 = sirenWanted({ id: 9901, pol: 2, polT: 0, tac: {} });
      const hasYelp = w1.some((x) => x[0] === 'pol-9901' && x[1] === 'yelp' && x[2] > 0.2);
      const offAfter = !w2.some((x) => x[0] === 'pol-9901');
      // 2) CIT 情境警方與衛生局車輛到場時皆標記 arrT 並可正常繪製滑入
      let ic = null,
        B = null;
      for (let tries = 0; tries < 10; tries++) {
        ic = window.spawnK({ k: 'psych' });
        ic.pol = 0;
        tacInit(ic);
        B = ic.tac;
        if (B.psych && (B.psych.vehsPlan || []).some((v) => v.kind === 'health')) break;
        const ii = S.inc.indexOf(ic);
        if (ii >= 0) S.inc.splice(ii, 1);
      }
      B.psych.polArrived = 0;
      ic.pol = 2;
      tacPsychArrivePolHealth(ic, B);
      const vehs = (B.psych && B.psych.vehs) || [];
      const allHaveArrT = vehs.length > 0 && vehs.every((v) => typeof v.arrT === 'number' && Number.isFinite(v.arrT));
      const hasHealth = vehs.some((v) => v.kind === 'health');
      const hasPolVeh = vehs.some((v) => v.kind === 'patrol' || v.kind === 'moto');
      let drawOk = true;
      try {
        const cv = document.createElement('canvas');
        cv.width = 480;
        cv.height = 360;
        const g2 = cv.getContext('2d');
        const G = tacGeo(B);
        tacPsychDrawStreet(g2, G, B, B.psych, S.t);
      } catch {
        drawOk = false;
      }
      const idx = S.inc.indexOf(ic);
      if (idx >= 0) S.inc.splice(idx, 1);
      return { hasYelp, offAfter, vehN: vehs.length, allHaveArrT, hasHealth, hasPolVeh, drawOk };
    })(),
  };
};
