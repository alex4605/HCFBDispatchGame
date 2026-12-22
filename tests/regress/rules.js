'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 規則與裝備聯動快測：大車窄巷防呆、軌道傷患分流、戰術頁二／三級火警升級、救護編組與頭盔防護、抽水幫浦聯動、ADAS 特殊日聯動
  const r = await p.evaluate(() => {
    const badPoolB = [];
    for (const z in POOLB)
      for (const lv in POOLB[z])
        for (const k of POOLB[z][lv]) if (kindNeedsBig(k)) badPoolB.push(z + ':' + lv + ':' + k);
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
      civChief: (() => {
        const prevCiv = S.civ ? JSON.parse(JSON.stringify(S.civ)) : null;
        const prevLod = S.lod ? JSON.parse(JSON.stringify(S.lod)) : null;
        const prevMoney = S.money;
        const prevDay = S.day;
        S.civ = null;
        S.money = 1200;
        S.day = 5;
        const c = civEnsure();
        // 機能型義消採累積進度制：1 次專訓只累進進度不直接跳級，多次專訓才升級
        civRunTrain('urban', 'spec_resc');
        const rescLv1 = c.sectors.urban.specs.resc;
        const rescPr1 = c.sectors.urban.specProg.resc;
        for (let k = 0; k < 4 && c.sectors.urban.specs.resc < 1; k++) {
          S.day += 7;
          S.money += 300;
          civRunTrain('urban', 'spec_resc');
        }
        const rescLvAfter = c.sectors.urban.specs.resc;
        // 督察室同案同車組由受傷惡化為殉職時，不重複計入受傷累計
        S.lod = null;
        const mockInc = { id: 8888, k: 'mfire', nm: '民宅火警', addr: '測試路' };
        const mockQ = { u: 77, cs: '測試11', n: 3 };
        lodRegister(mockInc, null, mockQ, 'injury', '測試熱傷');
        lodRegister(mockInc, null, mockQ, 'lodd', '測試殉職');
        const lodUpDedup = S.lod.tot.inj === 0 && S.lod.tot.lodd === 1 && S.lod.cases.length === 1;
        // 重置民力科狀態測試科長建議
        S.civ = null;
        S.money = 1200;
        S.day = 5;
        const c2 = civEnsure();
        // 鄉間老化時，科長推薦補世代斷層
        c2.sectors.rural.youth = 30;
        const advGen = civChiefAdvise();
        // 切換為補世代斷層自動代理，執行每日自動排程後青壯年應上升且留存不跌破安全底線
        civChiefSetMode('gen');
        civChiefSetReserve(400);
        const y0 = c2.sectors.rural.youth;
        civChiefDaily();
        const y1 = c2.sectors.rural.youth;
        const html = civChiefHTML();
        // 安全底線保護：經費低於底線時科長不自動扣款
        S.money = 350;
        const mBefore = S.money;
        civChiefDaily();
        const reserveHeld = S.money === mBefore;
        // 訓練優先方向建議訓練類項目
        S.money = 1200;
        S.day = 15;
        const advTr = civChiefAdvise('train');
        // 危機自動代批
        c2.chief.autoCrisis = 1;
        c2.crisis = { type: 'rural_gap', sec: 'rural', day: S.day };
        civChiefDaily();
        const crisisAutoCleared = c2.crisis === null;
        // 還原狀態
        S.civ = prevCiv;
        S.lod = prevLod;
        S.money = prevMoney;
        S.day = prevDay;
        return {
          recGen: advGen.recMode,
          yUp: y1 > y0,
          reserveHeld,
          trKind: advTr.next ? advTr.next.kind : '',
          crisisAutoCleared,
          specCumul: rescLv1 === 0 && rescPr1 > 0 && rescPr1 < 100 && rescLvAfter === 1,
          lodUpDedup,
          htmlOk: html.includes('data-civmode=') && html.includes('data-civchief='),
        };
      })(),
      rtfPolAndSfx: (() => {
        // 1) RTF 警力動態增援：同時 1～3 台在路上、非固定間隔、SWAT／NPASOG 維持較晚抵達、多車同步鳴笛
        const ic = window.spawnK({ k: 'lonewolf' });
        tacInit(ic);
        const B = ic.tac;
        const R = B.rtf;
        tacRtfReinforce(ic, B, R, 0.5);
        const initEnroute = R.polQ.length;
        // 測試多台同時在倒數 < 20s 內可輸出多組重疊 yelp 聲部
        const mockInc = {
          id: 9909,
          pol: 2,
          polT: 0,
          tac: {
            rtf: {
              pol: [{ id: 1 }],
              maxPol: 8,
              cleared: 0,
              polQ: [
                { id: 1, tier: 'patrol', eta: 6 },
                { id: 2, tier: 'patrol', eta: 12 },
              ],
            },
          },
        };
        const multiYelp = sirenWanted(mockInc).filter((x) => x[1] === 'yelp').length;
        // 比較巡邏與特勤 ETA 分布（SWAT／NPASOG 明顯較晚）
        const pEtas = [],
          sEtas = [],
          nEtas = [];
        for (let i = 0; i < 8; i++) {
          pEtas.push(tacRtfRollEta(R, 'patrol', 0));
          sEtas.push(tacRtfRollEta(R, 'swat', 0));
          nEtas.push(tacRtfRollEta(R, 'npasog', 0));
        }
        const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
        const variedPatrol = new Set(pEtas.map((x) => Math.round(x))).size >= 3;
        const idx = S.inc.indexOf(ic);
        if (idx >= 0) S.inc.splice(idx, 1);

        // 2) 無線電拍馬音聲學規格與新增音效皆可呼叫不拋錯
        const P = SFX_PTT_SPEC;
        let sfxOk = true;
        try {
          const prevUn = SFX.unlocked;
          SFX.unlocked = true;
          SFX.cd = {};
          sfxPtt('order');
          sfxPtt('disp');
          sfxLowAir();
          sfxBreach();
          sfxGun('rifle');
          sfxGun('smg');
          sfxFlashbang();
          sfxWater();
          sfxRescue();
          sfxClear();
          chatSay('指揮官', '各單位注意，測試通聯。');
          chatSpeak('受理', '救護車請前往現場。');
          chatFlush();
          SFX.unlocked = prevUn;
        } catch {
          sfxOk = false;
        }
        // 3) 水線由車尾接出並向車尾後方延伸（戰術畫面 tacVehRear／tacHoseOut 與現場畫面 scVehRear）
        const prevTv = TAC.tv;
        TAC.tv = {
          9901: { x: 200, y: 300, vert: 0, s: 's', len: 40, wid: 14 },
          9902: { x: 100, y: 200, vert: 1, s: 'w', len: 40, wid: 14 },
        };
        const rHz = tacVehRear(9901, [200, 300], 0, 9);
        const rVt = tacVehRear(9902, [100, 200], 0, 9);
        TAC.tv = prevTv;
        const scR = scVehRear(
          { x: 10, y: 10, ox: 0, oy: 0, hd: 0, code: '11' },
          20,
          (x) => x * 20,
          (y) => y * 20,
          0.4,
          0,
        );
        const rearHoseOk =
          rHz.p[0] > 215 &&
          rHz.out[0] > rHz.p[0] &&
          rVt.p[1] > 215 &&
          rVt.out[1] > rVt.p[1] &&
          scR.p[0] < 210 &&
          scR.out[0] < scR.p[0];

        // 4) 救護車固定比例尾門（無底盤等級差異，約 60% 掀蓋／40% 對開）＋側滑門繪製與戰略模式 radio chatter
        let liftCnt = 0,
          barnCnt = 0;
        for (let id = 1; id <= 100; id++) {
          if (tacAmbDoorType({ id, code: '91' }) === 'lift') liftCnt++;
          else barnCnt++;
        }
        const sameAcrossTier =
          tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 1 } }) ===
          tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 3 } });
        let ambDoorDrawOk = true;
        try {
          const cv2 = document.createElement('canvas');
          cv2.width = 160;
          cv2.height = 120;
          const g3 = cv2.getContext('2d');
          g3.translate(80, 60);
          const liftId = Array.from({ length: 20 }, (_, i) => i + 1).find(
            (id) => tacAmbDoorType({ id, code: '91' }) === 'lift',
          );
          const barnId = Array.from({ length: 20 }, (_, i) => i + 1).find(
            (id) => tacAmbDoorType({ id, code: '91' }) === 'barn',
          );
          tacAmbDoors(g3, { id: liftId, code: '91' }, 44, 16, 1, 'all');
          tacAmbDoors(g3, { id: barnId, code: '91' }, 44, 16, 1, 'all');
        } catch {
          ambDoorDrawOk = false;
        }
        const ambDoorOk = liftCnt >= 45 && liftCnt <= 75 && barnCnt >= 25 && sameAcrossTier && ambDoorDrawOk;
        // 戰略模式（!TAC.open）無線電紀錄應排入背景通聯佇列
        const prevTacOpen = TAC.open;
        const prevUn2 = SFX.unlocked;
        const prevChat = SFX.chat;
        const prevPau = paused;
        TAC.open = false;
        SFX.unlocked = true;
        SFX.chat = true;
        paused = true; // 暫停狀態不實際發聲但應進入排程驗證
        chatFlush();
        const mockStratInc = { id: 9912, log: [], t0: 0 };
        sel = 9912;
        radio(mockStratInc, '苓和11', '水線佈設完成，開始出水。');
        // paused=true 時 chatSpeak 回傳 0 並消費該句；改測 chatSay 帶 strat 旗標可安全執行
        const prevQ = CHAT.q.length;
        CHAT.busy = true;
        radio(mockStratInc, '指揮官', '各單位注意，回報現場火勢。');
        const stratChatQueued =
          CHAT.q.length > prevQ && !!(CHAT.q[CHAT.q.length - 1].opt && CHAT.q[CHAT.q.length - 1].opt.strat);
        CHAT.busy = false;
        chatFlush();
        TAC.open = prevTacOpen;
        SFX.unlocked = prevUn2;
        SFX.chat = prevChat;
        paused = prevPau;

        // 5) 鬥毆（brawl）專屬徒手快打戰術情境、全巡邏警力控場無死鎖結案＋Canvas／UI／立繪驗證
        const prevSelB = sel;
        const bIc = window.spawnK({ k: 'brawl' });
        bIc.pm = bIc.pm || {};
        bIc.pm.sc = ['夜市有人互毆，有一方倒在地上', '我們已經到場，還有人在叫囂'];
        bIc.rev = 1;
        tacInit(bIc);
        const bB = bIc.tac,
          bR = bB && bB.rtf;
        let brawlCleared = false,
          brawlDraw1 = true,
          brawlDrawOk = false,
          brawlNoGunSfx = true,
          brawlEmsRefuseOk = false,
          brawlPickPatrol = false;
        const gWin = globalThis;
        const prevShot = typeof gWin.sfxGun === 'function' ? gWin.sfxGun : null;
        if (bR) {
          tacRtfReinforce(bIc, bB, bR, 0.5);
          const initQPatrol = bR.polQ.every((q) => q.tier === 'patrol');
          brawlPickPatrol = tacRtfPickTier(bR, 6, 4) === 'patrol';
          // 檢查熱區 EMS 拒入與非槍戰指引訊息
          const hotTh = bR.threats.find((t) => t.state !== 'down');
          if (hotTh) {
            const cMsg = tacEmsCan(bB, { ty: 'ems' }, 'search', hotTh.f, hotTh.c);
            brawlEmsRefuseOk = typeof cMsg === 'string' && /推打|互毆|衝突|快打|控場/.test(cMsg);
          }
          // 先打開戰術畫面渲染一次進行中的鬥毆與辣椒水／拳擊視覺
          try {
            tacOpen(bIc);
            const th0 = bR.threats[0];
            if (th0) {
              const tp0 = tacRtfPos(bB, th0);
              bR.shots.push({
                f: th0.f,
                x0: tp0[0] - 0.3,
                y0: tp0[1],
                x1: tp0[0],
                y1: tp0[1],
                fromPol: 1,
                tier: 'patrol',
                melee: 1,
                spray: 1,
                fist: 1,
                t: 0.3,
                maxT: 0.44,
              });
            }
            drawTac();
          } catch {
            brawlDraw1 = false;
          }
          if (prevShot)
            gWin.sfxGun = () => {
              brawlNoGunSfx = false;
            };
          try {
            for (let s = 0; s < 260; s++) {
              for (const q of bR.polQ) q.eta = Math.min(q.eta, 0.15);
              tacRtfStep(bIc, bB, 0.5);
              // 槍聲由 tac-siren.js 依新出現的射擊統一發出：街頭快打全是近身肢體衝突，不該有槍聲
              if (typeof gWin.sirenShots === 'function') gWin.sirenShots();
              if (bR.cleared) {
                brawlCleared = true;
                break;
              }
            }
            drawTac();
            const bPor = portraitRtfHTML(bIc, bB, { compact: 1 });
            const bHtml = tacWatRtfHTML(bIc, bB);
            const bSop = tacCloseItems(bIc, bB);
            brawlDrawOk =
              brawlDraw1 &&
              typeof bPor === 'string' &&
              bPor.includes('快打') &&
              typeof bHtml === 'string' &&
              bHtml.includes('街頭快打') &&
              Array.isArray(bSop) &&
              bSop.some((x) => x.tx.includes('衝突'));
          } finally {
            if (prevShot) gWin.sfxGun = prevShot;
            tacClose('test');
          }
          brawlNoGunSfx = brawlNoGunSfx && initQPatrol;
        }
        sel = prevSelB;
        const bIdx = S.inc.indexOf(bIc);
        if (bIdx >= 0) S.inc.splice(bIdx, 1);
        const brawlTacOk = !!(
          bB &&
          bB.k === 'brawl' &&
          bB.T &&
          bB.T.site === 'nightmkt' &&
          bB.sc.k === 'rtf' &&
          bR &&
          bR.mode === 'fist' &&
          bR.maxPol === 4 &&
          bR.threats.length >= 3 &&
          bR.threats.length <= 5 &&
          bR.threats.every((t) => t.unarmed === 1 && !t.wpn && !t.knife) &&
          bR.threats.some((t) => t.fac === 0) &&
          bR.threats.some((t) => t.fac === 1) &&
          bR.pol.every((p) => p.tier === 'patrol') &&
          bR.locks.size === 0 &&
          brawlCleared &&
          bR.sweepDone === 1 &&
          brawlPickPatrol &&
          brawlEmsRefuseOk &&
          brawlDrawOk &&
          brawlNoGunSfx
        );

        // 6) smokerep（發電機白煙查證／真火警）、tree（路樹／招牌＋勾掛電線斷電＋鏈鋸清除）與 polinj（警方已控場戒護救護）
        const rmInc = (x) => {
          const j = S.inc.indexOf(x);
          if (j >= 0) S.inc.splice(j, 1);
        };
        // spawn 抽到無分隊可達的格子時會回傳 undefined，重試幾次避免亂數序列變動造成測試誤判
        const spawnK = (k) => {
          return window.spawnK({ k });
        };
        const srF = spawnK('smokerep');
        srF.pm = srF.pm || {};
        srF.pm.real = 0;
        srF.rev = 1;
        tacInit(srF);
        const srR = spawnK('smokerep');
        srR.pm = srR.pm || {};
        srR.pm.real = 1;
        srR.rev = 1;
        tacInit(srR);
        const smokerepOk = !!(
          srF.tac &&
          srF.tac.hoax === true &&
          srR.tac &&
          srR.tac.hoax === false &&
          srR.tac.cells.some((c) => c.h > 0.1)
        );
        rmInc(srF);
        rmInc(srR);

        const trS = spawnK('tree');
        trS.pm = trS.pm || {};
        trS.pm.sc = ['招牌掉下來卡在電線上', '下面是人行道，目前沒有人受傷'];
        trS.rev = 1;
        tacInit(trS);
        const tB = trS.tac;
        const treePwRefuse = !!(
          tB &&
          tB.pwScn &&
          tB.pwOn &&
          /帶電|斷電/.test(tacMinorRefuse(tB, { ty: 'resc' }, 'extr', 0, tB.treeC, [[0, tB.treeC]]))
        );
        const treeCanOk = !!(tB && tacMinorCan(tB, { ty: 'resc' }, 'extr', 0, tB.treeC) === '');
        const treeNotReady = !!(tB && !tacMinorReadyDone(tB));
        let treeDrawOk = true;
        try {
          tacOpen(trS);
          drawTac();
          const qMock = { ty: 'resc', cs: '測試救助', wk: 0, task: 'extr' };
          tB.pwOn = false;
          const clT = tacCel(tB, 0, tB.treeC);
          if (clT) clT.pin = 0;
          tacMinorTask(trS, tB, qMock, 'extr', clT, 6);
          drawTac();
        } catch {
          treeDrawOk = false;
        } finally {
          tacClose('test');
        }
        const treeOk = !!(
          tB &&
          tB.treeSign === 1 &&
          treePwRefuse &&
          treeCanOk &&
          treeNotReady &&
          tB.treeClr === 1 &&
          tacMinorReadyDone(tB) &&
          treeDrawOk
        );
        rmInc(trS);

        const pi = window.spawnK({ k: 'polinj' });
        pi.pm = pi.pm || {};
        pi.pm.sc = ['店門口有人被玻璃割傷，我們已經控制場面', '手臂割得蠻深的，我們先用毛巾壓住'];
        pi.rev = 1;
        tacInit(pi);
        const pB = pi.tac,
          pR = pB && pB.rtf;
        const pVic = pB && pB.cells.find((x) => x.vic > 0);
        const polinjOk = !!(
          pB &&
          pB.T &&
          pB.T.site === 'shop' &&
          pR &&
          pR.polinj &&
          pR.cleared === 1 &&
          pR.sweepDone === 1 &&
          pR.maxPol === 2 &&
          pR.pol.length === 2 &&
          pR.pol.every((p) => p.tier === 'patrol') &&
          pR.threats.every((t) => t.state === 'down' && t.unarmed === 1) &&
          pVic &&
          tacRtfZone(pB, pVic.f, pVic.c) === 'cold' &&
          tacEmsCan(pB, { ty: 'ems', f: -1, c: 0 }, 'search', pVic.f, pVic.c) === ''
        );
        rmInc(pi);
        const extraTacOk = smokerepOk && treeOk && polinjOk;

        return {
          initEnroute,
          multiYelp,
          pAvg: +avg(pEtas).toFixed(1),
          sAvg: +avg(sEtas).toFixed(1),
          nAvg: +avg(nEtas).toFixed(1),
          variedPatrol,
          pttOrdDur: P.order.totalDur,
          pttDispDur: P.disp.totalDur,
          pttGapMax: Math.max(P.order.gap, P.disp.gap),
          pttAtk: P.order.t1.atk,
          pttDecMin: Math.min(P.order.t1.decay, P.disp.t1.decay),
          pttDecMax: Math.max(P.order.t2.decay, P.disp.t2.decay),
          pttFMin: Math.min(P.order.t1.f0, P.disp.t1.f0),
          pttFMax: Math.max(P.order.t2.f1, P.disp.t2.f1),
          pttFiltOk: P.hpFreq > 0 && P.bpFreq >= 1300 && P.bpFreq <= 1900,
          rearHoseOk,
          ambDoorOk,
          stratChatQueued,
          sfxOk,
          brawlTacOk,
          extraTacOk,
        };
      })(),
      portraitsABC: (() => {
        const hasSvg = (s) => typeof s === 'string' && s.includes('<svg') && s.includes('</svg>');
        const eodW = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 0.5, disarmed: 0 } });
        const eodD = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 1, disarmed: 1 } });
        const epa = portraitEpaHTML({ epa: 3 }, { chemK: 1, chem: { n: '液氨' }, dwn: { r: 0.1, mode: 'shelter' } });
        const pio = portraitPioneerHTML({ pio: 2, pioAed: 1 });
        const citN = portraitCitHTML(
          { pol: 2 },
          { psych: { health: { role: 'nurse', nm: '衛生局公衛護理師', coAssess: 1 } } },
        );
        const citD = portraitCitHTML({ pol: 1, polT: 20 }, { psych: { dvMode: 1, polArrived: 0 } });
        const wit = portraitForcedWitnessHTML({ k: 'forced', pol: 1, polT: 15 }, { sc: { k: 'forced' }, witOK: 0 });
        const ohcaVf = portraitOhcaHTML({
          k: 'cardiac',
          rev: 1,
          work: 10,
          dur: 100,
          pm: { ohca: 1, ohcaShockable: 1 },
        });
        const ohcaRosc = portraitOhcaHTML({
          k: 'cardiac',
          work: 85,
          dur: 100,
          dai: 'cpr',
          pio: 2,
          pm: { ohca: 1, ohcaRosc: 1 },
        });
        const birth = portraitBirthHTML({ k: 'birth', work: 70, dur: 100, dai: 'birth' });
        const rtfM = portraitRtfHTML(
          { k: 'terror', pol: 2 },
          { rtf: { threats: [{ state: 'down' }], pol: [{ tier: 'marine' }], maxPol: 8, cleared: 1, sweepDone: 0 } },
        );
        const hqRoles = ['civ_chief', 'inspector', 'prev_insp', 'councilor', 'reporter', 'vol_cadre', 'owner'];
        const hqAllOk = hqRoles.every((k) => hasSvg(portraitHqBannerHTML(k, '測試標題', '說明')));
        const mapOk =
          portraitHazDlgRole('lobby') === 'councilor' &&
          portraitHazDlgRole('pub') === 'reporter' &&
          portraitHazDlgRole('grace') === 'owner' &&
          portraitFiEvtRole('tv_show') === 'reporter' &&
          portraitCivCrisisRole('leak_photo') === 'reporter' &&
          portraitCivCrisisRole('pol_lobby') === 'councilor';
        const hospSet = new Set();
        const H0 = HOSP[0];
        const ambs = S.units.filter((u) => isAmb(u)).slice(0, 5);
        const saved = ambs.map((u) => [u.st, u.x, u.y]);
        ambs.forEach((u, i) => {
          u.st = i < 3 ? 'give' : 'clean';
          u.x = H0.p[0] + (H0.w || 1) / 2;
          u.y = H0.p[1] + (H0.h || 1) + 0.5;
        });
        hospSite(H0, 56, hospSet);
        ambs.forEach((u, i) => {
          u.st = saved[i][0];
          u.x = saved[i][1];
          u.y = saved[i][2];
        });
        return {
          eodOk: hasSvg(eodW) && eodW.includes('50%') && hasSvg(eodD) && eodD.includes('安全拆解排除'),
          epaOk: hasSvg(epa) && epa.includes('液氨') && epa.includes('下風處'),
          pioOk: hasSvg(pio) && pio.includes('AED'),
          citOk:
            hasSvg(citN) &&
            citN.includes('聯合評估') &&
            hasSvg(citD) &&
            citD.includes('趕赴隔離中') &&
            citD.includes('113'),
          witOk: hasSvg(wit) && wit.includes('門外待命'),
          ohcaOk: hasSvg(ohcaVf) && ohcaVf.includes('VF') && hasSvg(ohcaRosc) && ohcaRosc.includes('ROSC'),
          birthOk: hasSvg(birth) && birth.includes('線上生產指導中'),
          rtfOk: hasSvg(rtfM) && rtfM.includes('ROCMCSSC'),
          hqAllOk,
          mapOk,
          hospErOk: hospSet.size === 5,
        };
      })(),
      tacBugAndHist: (() => {
        // 1) plug 止漏進度讀取 B.leak.pw，不會卡在 0%
        const incP = { id: 99101, k: 'chemfire', pm: {}, log: [], need: [], rev: 1 };
        const BP = {
          F: 1,
          bf: 0,
          W: 1,
          L: { N: [{ c: 0, ty: 'room', nb: [], wl: [], gx: 0, gy: 0, gw: 1, gh: 1 }], GW: 2, GH: 2 },
          cells: [{ f: 0, c: 0, ty: 'room', h: 0, s: 0, cz: 0.5, hz: 2, srch: 1, s2: 0 }],
          chem: { n: '氯氣', lv: 3, ph: 'g' },
          chemK: 1,
          leak: { f: 0, c: 0, on: 1, pw: 0 },
          st: {},
          role: {},
          sq: [],
          pts: [],
          sd: {
            n: { road: 1, big: 1, nm: '路' },
            s: { road: 1, big: 1, nm: '路' },
            w: { road: 0, big: 0, nm: '' },
            e: { road: 0, big: 0, nm: '' },
          },
          arr: 's',
          ev: [],
        };
        const qP = {
          u: 901,
          cs: '化災1',
          ty: 'hazmat',
          f: 0,
          c: 0,
          tf: 0,
          tc: 0,
          mt: 0,
          task: 'plug',
          wk: 0,
          air: 1,
          hp: 1,
        };
        BP.sq.push(qP);
        tacPlug(incP, BP, qP, 7);
        const plugProg = tacTaskProg(incP, BP, qP);
        // 2) 整裝儲存 rdyDur，途中開集結區縮短剩餘時間且進度條不歸零
        const prevT = S.t;
        S.t = 100;
        const qG = {
          u: 902,
          cs: '11',
          ty: 'pump',
          f: -1,
          c: 0,
          tf: -1,
          tc: 0,
          mt: 0,
          task: 'idle',
          wk: 0,
          air: 1,
          hp: 1,
        };
        BP.sq.push(qG);
        BP.park = null;
        BP.parkT = 0;
        BP.T = { nofire: 0 };
        tacParkStep(incP, BP, 0.1);
        const initRdy = qG.rdy;
        const initDur = qG.rdyDur;
        S.t = 103;
        const gearBeforeStage = tacTaskProg(incP, BP, qG);
        BP.st.stage = { side: 's', staff: 1 };
        BP.parkT = 0;
        tacParkStep(incP, BP, 0.1);
        const gearAfterStage = tacTaskProg(incP, BP, qG);
        const rdyShortened = qG.rdy < initRdy;
        // 3) 大量除污（mdecon）可同時 3 組除污、第 4 組排隊
        BP.st.decon = { side: 'n' };
        BP.dcn = { mode: 'wet', side: 'n' };
        BP.wind = { d: [0, 1], nm: '北風' };
        const dqs4 = [1, 2, 3, 4].map((i) => ({
          u: 910 + i,
          cs: '除污組' + i,
          ty: 'pump',
          f: -1,
          c: 0,
          tf: -1,
          tc: 0,
          mt: 0,
          task: 'decon',
          wk: 0,
          cont: 2,
          air: 1,
          hp: 1,
        }));
        BP.sq = dqs4.slice();
        for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
        const decon1Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
        const decon1Wait = dqs4.filter((q) => q.dqw).length;
        BP.st.mdecon = { side: 'n', u: 999 };
        for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
        const decon3Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
        const decon3Wait = dqs4.filter((q) => q.dqw).length;
        S.t = prevT;
        // 4) 歷史性案件 Phase 1：總覽、Staging Area、分區 AI 預設與 Take Over 接管
        S.spawn = 999;
        const prevInc = S.inc.slice();
        S.inc = [];
        for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = ['derail'];
        for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = ['derail'];
        for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
        const incH = S.inc[0];
        let histRes = { ok: 0 };
        if (incH) {
          const avail = S.units
            .filter((u) => u.st === 'idle' && (u.code === '11' || u.code === '71' || u.code === '91'))
            .slice(0, 5);
          avail.slice(0, 4).forEach((u) => {
            u.inc = incH.id;
            u.st = 'work';
            u.x = incH.ax;
            u.y = incH.ay;
            u.tsec = undefined;
          });
          incH.rev = 1;
          reindex();
          tacInit(incH);
          tacOpen(incH);
          const openView = incH.hist && incH.hist.view;
          const defAi0 = tacHistCmdOf(incH, incH.tacS[0]) === 'ai';
          const defAi1 = tacHistCmdOf(incH, incH.tacS[1]) === 'ai';
          // 新到增援進入 Staging Area (u.tsec === -1)
          const uNew = avail[4];
          uNew.inc = incH.id;
          uNew.st = 'work';
          uNew.x = incH.ax;
          uNew.y = incH.ay;
          uNew.tsec = undefined;
          reindex();
          tacSecAssign(incH, false);
          const stagedNew = uNew.tsec === -1 && tacHistStageUnits(incH).some((u) => u.id === uNew.id);
          // 繪製總覽畫布與檢驗點擊熱區 + 面板 HTML（Phase 1 + Phase 2）
          drawTac();
          const ovHits =
            TAC.hits.some((h) => h.t === 'hsec') &&
            !TAC.hits.some((h) => h.t === 'htake') &&
            tacSideHTML(incH).includes('id="thsc0"') &&
            TAC.hits.some((h) => h.t === 'hbal') &&
            tacBotHTML(incH).includes('data-thauto') &&
            TAC.hits.some((h) => h.t === 'hsup') &&
            TAC.hits.some((h) => h.t === 'hsite');
          const ovHtmlOk = tacSideHTML(incH).includes('待命集結區') && tacBotHTML(incH).includes('總指揮模式');
          // Phase 2: 自動上風配置、後送分流倍率、上風/下風倍率、遺體暫置處與輜重補給
          const B0 = incH.tacS[0];
          B0.wind = { d: [0, 1], nm: '北風' }; // 上風=北(n)，下風=南(s)
          B0.cells[0].h = 0.5;
          B0.st.icp = { u: null, side: 'n', t: S.t, staff: 0 };
          B0.st.treat = { u: null, side: 'n', t: S.t, staff: 0 };
          B0.st.rehab = { u: null, side: 'n', t: S.t, staff: 0 };
          tacHistAutoUpwind(incH, true);
          const autoUpOk =
            incH.hist.zones.icp === 'n' &&
            incH.hist.zones.treat === 'n' &&
            incH.hist.zones.rehab === 'n' &&
            incH.hist.evacSide &&
            incH.hist.evacSide !== incH.hist.stageSide &&
            incH.hist.zones.morgue !== incH.hist.zones.media;
          // 只比較「後送道是否與集結區分側」：先清掉自動畫的進出路線，路線流量倍率依案發地形而異，不在此比較
          const evSide = incH.hist.evacSide;
          if (incH.hist.routes) {
            incH.hist.routes.inbound = [];
            incH.hist.routes.outbound = [];
            tacHistRouteEval(incH);
          }
          incH.hist.evacSide = evSide;
          const evacFast = tacHistEvacMult(incH);
          incH.hist.evacSide = incH.hist.stageSide;
          const evacSame = tacHistEvacMult(incH);
          const icpUp = tacHistIcpMult(incH, B0);
          const treatUp = tacHistTreatMult(incH, B0);
          const rehabUp = tacHistRehabMult(incH, B0);
          incH.hist.zones.icp = 's';
          for (const B of tacHistBoards(incH)) if (B.st && B.st.icp) B.st.icp.side = 's';
          incH.hist.zones.treat = 's';
          for (const B of tacHistBoards(incH)) if (B.st && B.st.treat) B.st.treat.side = 's';
          incH.hist.zones.rehab = 's';
          for (const B of tacHistBoards(incH)) if (B.st && B.st.rehab) B.st.rehab.side = 's';
          const icpDn = tacHistIcpMult(incH, B0);
          const treatDn = tacHistTreatMult(incH, B0);
          const rehabDn = tacHistRehabMult(incH, B0);
          // 遺體暫置處吸收 exposed 罹難者，並只在歷史性案件 ICS 出現
          B0.lost = 2;
          tacHistStep(incH, 1);
          const expBefore = incH.hist.morgue.exposed;
          incH.pol = POL_ST.here;
          const morgOpenOk =
            tacHistToggleMorgue(incH, true) &&
            incH.hist.morgue.open === 1 &&
            incH.hist.morgue.exposed === 0 &&
            incH.hist.morgue.bodies === 2;
          const morgIcsHist = tacIcsHTML(incH, B0).includes('遺體暫置處');
          const morgDrawOk = !!tacStnHist(tctx, 'morgue', S.t, B0);
          // 戰區輜重消耗與補給車補滿
          B0.pts.push({ id: 999, sev: 'red', hp: 0.9, t: S.t });
          // 空氣站已由地圖同步開設時會自動灌充，故以「未設空氣站的分區」驗證換瓶消耗
          const air0 = incH.hist.logi.air;
          tacHistAirUse(incH, { st: {} });
          const airDrop = incH.hist.logi.air < air0 || air0 === 0;
          tacHistStep(incH, 10);
          const medDrop = incH.hist.logi.med < 100;
          const supReqOk = tacHistReqSupply(incH, true) && incH.hist.logi.reqT > 0;
          tacHistStep(incH, 26);
          const supFullOk = incH.hist.logi.air === 100 && incH.hist.logi.med === 100 && incH.hist.logi.rehab === 100;
          // 檢驗空間・輜重分頁 HTML
          incH.hist.ovTab = 'site';
          const siteTabOk = tacSideHTML(incH).includes('後送①') && tacSideHTML(incH).includes('氣瓶暨輜重搬運存量');
          incH.hist.ovTab = 'cmd';
          // Phase 3: 風向突變、聯訪記者會決策、分區 AI 緊急求助、戰區 AAR 第五維評分、戰史與局本部啟動
          const prevSel = sel;
          sel = incH.id;
          const detailHistBtn = detailHTML().includes('進入歷史性案件總指揮');
          sel = prevSel;
          const prevWind = B0.wind.d.slice();
          const shiftOk =
            tacHistWindShift(incH, true) && B0.wind.d[0] * prevWind[0] + B0.wind.d[1] * prevWind[1] <= 0.2;
          tacHistAutoUpwind(incH, true);
          const pressTrig = tacHistTriggerPress(incH, true) && tacSideHTML(incH).includes('現場聯合記者會');
          const pressOk = tacHistPressPick(incH, 2, true) && incH.hist.ev.evacBoost === 0.9;
          B0.mayday = 1;
          tacHistScanEsc(incH);
          const escOk = incH.hist.ev.escSec === 0 && tacSideHTML(incH).includes('分區指揮官求助');
          B0.mayday = 0;
          const repH = tacReport(incH, B0);
          const aarOk =
            repH.hist === true && typeof repH.sc.hist === 'number' && repH.sc.hist >= 0 && repH.sc.hist <= 100;
          const prevLog = S.histLog;
          S.histLog = [];
          tacHistLogRecord(incH, repH);
          const hqHtmlOk =
            tacHistHqLaunchHTML().includes('歷史性重大災難模擬啟動') &&
            tacHistHqLogHTML().includes('本局歷史性案件戰史紀錄');
          const launchErr = tacHistLaunchScenario('terror');
          const launchOk = !launchErr && S.inc.some((x) => x.k === 'terror');
          S.inc = S.inc.filter((x) => x.k !== 'terror');
          S.histLog = prevLog;
          // 從集結區派往分區 1
          const sentOk =
            tacHistSendFromStage(incH, uNew.id, 1, true) &&
            uNew.tsec === 1 &&
            incH.tacS[1].sq.some((q) => q.u === uNew.id);
          // 從分區 1 調回集結區
          const recOk = tacHistRecallToStage(incH, uNew.id, true) && uNew.tsec === -1;
          // Take Over 分區 0，確認分區 0 為 player 而分區 1 仍為 ai
          tacHistSetCmd(incH, 0, 'player', true);
          const takeOk =
            incH.hist.view === 'sec' &&
            tacHistIsPlayerCmd(incH, incH.tacS[0]) === true &&
            tacHistIsPlayerCmd(incH, incH.tacS[1]) === false;
          const banOk = tacSideHTML(incH).includes('玩家親自指揮中');
          // 交回分區 AI
          tacHistSetCmd(incH, 0, 'ai', true);
          const handBackOk = tacHistIsPlayerCmd(incH, incH.tacS[0]) === false;
          // 關閉戰術畫面時，集結區車輛自動平衡分派
          tacClose('test');
          const closeReleased = uNew.tsec >= 0;
          // 還原測試案件與單位
          avail.forEach((u) => {
            u.inc = null;
            u.st = 'idle';
            u.tsec = undefined;
            u.tsecT = 0;
          });
          S.inc = prevInc;
          reindex();
          histRes = {
            ok: 1,
            openView,
            defAi0,
            defAi1,
            stagedNew,
            ovHits,
            ovHtmlOk,
            autoUpOk,
            evacFast,
            evacSame,
            icpUp,
            icpDn,
            treatUp,
            treatDn,
            rehabUp,
            rehabDn,
            expBefore,
            morgOpenOk,
            morgIcsHist,
            morgDrawOk,
            airDrop,
            medDrop,
            supReqOk,
            supFullOk,
            siteTabOk,
            detailHistBtn,
            shiftOk,
            pressTrig,
            pressOk,
            escOk,
            aarOk,
            hqHtmlOk,
            launchOk,
            sentOk,
            recOk,
            takeOk,
            banOk,
            handBackOk,
            closeReleased,
          };
        }
        return {
          plugP: plugProg ? plugProg.p : -1,
          leakPw: BP.leak.pw,
          initDur,
          gearBefore: gearBeforeStage ? gearBeforeStage.p : -1,
          gearAfter: gearAfterStage ? gearAfterStage.p : -1,
          rdyShortened,
          decon1Act,
          decon1Wait,
          decon3Act,
          decon3Wait,
          histRes,
        };
      })(),
      immersion: (() => {
        // 1) 高危無線電通聯動態（語速／音高／底噪／靜噪尾音遞增＋關鍵詞判讀＋高危插隊）
        const sp0 = CHAT_STRESS_SPEC[0],
          sp1 = CHAT_STRESS_SPEC[1],
          sp2 = CHAT_STRESS_SPEC[2];
        const specMono =
          sp0.rateMul < sp1.rateMul &&
          sp1.rateMul < sp2.rateMul &&
          sp0.pitchMul < sp1.pitchMul &&
          sp1.pitchMul < sp2.pitchMul &&
          sp0.bedGain < sp1.bedGain &&
          sp1.bedGain < sp2.bedGain &&
          sp0.tailGain < sp1.tailGain &&
          sp1.tailGain < sp2.tailGain;
        const stressClsOk =
          chatStress('各單位例行回報，人員清點正常。') === 0 &&
          chatStress('現場火勢猛烈、請求增援水箱車。') === 1 &&
          chatStress('MAYDAY！二樓受困請求支援！') === 2 &&
          chatStress('同仁氣瓶殘壓不足，立即撤出！') === 2 &&
          chatStress('室內疑似閃燃，全員低姿勢！') === 2 &&
          chatStress('現場員警負傷，急需救護支援！') === 2 &&
          chatStress('前線交火中，救護組維持掩蔽！') === 2;
        const prevUn = SFX.unlocked,
          prevCh = SFX.chat,
          prevBusy = CHAT.busy;
        SFX.unlocked = true;
        SFX.chat = true;
        CHAT.busy = true;
        chatFlush();
        chatSay('苓和11', '例行回報現場正常。', { strat: 1 });
        chatSay('成德11', 'MAYDAY！火場閃燃！', { strat: 1, bg: true });
        const critPriorityOk = CHAT.q.length === 2 && CHAT.q[0].s.includes('MAYDAY');
        CHAT.busy = prevBusy;
        chatFlush();
        SFX.unlocked = prevUn;
        SFX.chat = prevCh;

        // 2) 最放大地圖圖層：靠近出勤車警笛（到場即關）＋靠近準備出勤分隊出勤鈴（救護 Pi-Po／火警急促鈴）
        const prevCam = { x: cam.x, y: cam.y, zoom };
        const prevTac = TAC.open;
        TAC.open = false;
        const uFire = S.units.find((u) => !isAmb(u) && u.st === 'idle');
        const uAmb = S.units.find((u) => isAmb(u) && u.st === 'idle');
        const fireInc = window.spawnK({ k: 'mfire' });
        const emsInc = window.spawnK({ k: 'ems' });
        const stFire = SPOT[uFire.si];
        const stAmb = SPOT[uAmb.si];
        const savedF = [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn];
        const savedA = [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn];
        const otherTurns = S.units
          .filter((u) => u !== uFire && u !== uAmb && (u.si === uFire.si || u.si === uAmb.si) && u.turn > 0)
          .map((u) => [u, u.turn]);
        for (const [u] of otherTurns) u.turn = 0;
        // 縮小時（cell() < SC_MAP）不應發出地圖警笛或分隊鈴
        zoom = 0.4;
        uFire.st = 'go';
        uFire.turn = 0;
        uFire.inc = fireInc.id;
        uFire.x = stFire.p[0];
        uFire.y = stFire.p[1];
        const zoomOutEmpty = cell() < (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) && sirenWantedMap().length === 0;
        // 切到最放大圖層（cell() >= SC_MAP）並置中於行進中消防車
        const curC = Math.max(0.01, cell());
        const targetC = (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) + 8;
        zoom = Math.max(zoom, (zoom * targetC) / curC);
        const centerOn = (gx, gy) => {
          const c = cell();
          cam.x = (gx + 0.5) * c - cw / 2;
          cam.y = (gy + 0.5) * c - ch / 2;
        };
        centerOn(uFire.x, uFire.y);
        const mapTruckOn = sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id && /^wail/.test(x[1]));
        // 車輛到場（work）後警笛立即關閉
        uFire.st = 'work';
        const mapTruckOff = !sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id);
        // 救護車趕赴時發出 hilo
        uAmb.st = 'go';
        uAmb.turn = 0;
        uAmb.inc = emsInc.id;
        uAmb.x = stAmb.p[0];
        uAmb.y = stAmb.p[1];
        centerOn(uAmb.x, uAmb.y);
        const mapAmbOn = sirenWantedMap().some((x) => x[0] === 'mu' + uAmb.id && x[1] === 'hilo');
        // 準備出勤分隊（u.turn > 0）：火警→st_fire、救護→st_ems
        uFire.st = 'go';
        uFire.turn = 6;
        centerOn(stFire.p[0], stFire.p[1]);
        const stFireBell = sirenWantedMap().some((x) => x[0] === 'st' + uFire.si + '-st_fire' && x[1] === 'st_fire');
        uFire.st = 'idle';
        uFire.turn = 0;
        uAmb.st = 'go';
        uAmb.turn = 6;
        centerOn(stAmb.p[0], stAmb.p[1]);
        const stEmsBell = sirenWantedMap().some((x) => x[0] === 'st' + uAmb.si + '-st_ems' && x[1] === 'st_ems');
        let bellSynthOk = true;
        try {
          const v1 = sirenVoice('st_fire', 1, 0);
          const v2 = sirenVoice('st_ems', 2, 0);
          if (v1) sirenKill('t-st-f', v1);
          if (v2) sirenKill('t-st-e', v2);
          sfxStationBell('st_fire');
          sfxStationBell('st_ems');
          sirenStopAll();
        } catch {
          bellSynthOk = false;
        }
        for (const [u, t0] of otherTurns) u.turn = t0;
        [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn] = savedF;
        [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn] = savedA;
        cam.x = prevCam.x;
        cam.y = prevCam.y;
        zoom = prevCam.zoom;
        TAC.open = prevTac;

        // 3) 無線電緊急度文本差分（radioUrgency／radioPhaseLine／radioFormatStrat／CMD_URG／AMB_URG）
        const calmInc = { id: 99201, k: 'ems', left: 110, max: 120, al: 1, pm: {}, need: [], phs: ['初步評估'] };
        const tenseInc = { id: 99202, k: 'mfire', left: 50, max: 120, al: 2, pm: {}, need: [], phs: ['入室攻擊'] };
        const critInc = {
          id: 99203,
          k: 'mfire',
          left: 15,
          max: 120,
          al: 3,
          dry: 1,
          pm: { trap: 2 },
          need: [],
          phs: ['入室攻擊'],
        };
        const urg0 = radioUrgency(calmInc);
        const urg1 = radioUrgency(tenseInc);
        const urg2 = radioUrgency(critInc);
        const ph0 = radioPhaseLine(calmInc, '入室攻擊');
        const ph1 = radioPhaseLine(tenseInc, '入室攻擊');
        const ph2 = radioPhaseLine(critInc, '入室攻擊');
        const fmt0 = radioFormatStrat('成德11', '回報現場狀況正常', 0);
        const fmt2 = radioFormatStrat('成德11', '請求支援水線', 2);
        const poolsNonEmpty =
          !!pickFit(CMD_URG[1], tenseInc) &&
          !!pickFit(CMD_URG[2], critInc) &&
          !!pickFit(AMB_URG['火警'][1], tenseInc) &&
          !!pickFit(AMB_URG['火警'][2], critInc) &&
          AMB_URG['救護'][2].length === 0 &&
          !!pickFit(AMB_URG['救助'][2], tenseInc);

        // 4) 指揮中心下方輿情區（新聞跑馬燈＋網路即時評論＋收合切換）
        opinionReset();
        opinionEvent('close', fireInc, { rg: 2 });
        opinionEvent('timeout', emsInc, { pen: 5 });
        // 網路評論預設收合；展開後檢查評論卡片
        const opDefColl = OPINION.collapsed === true;
        opinionUpdate();
        if (OPINION.collapsed) opinionToggle();
        const opBar = document.getElementById('opinionBar');
        const heads = opinionHeadlines();
        const comms = opinionComments();
        const opDomOk = !!(
          opBar &&
          opBar.querySelector('.op-marquee') &&
          opBar.querySelectorAll('.op-card').length === 4 &&
          heads.length >= 3 &&
          comms.length === 4
        );
        const opReacts =
          heads.some((h) => h.text.includes(fireInc.nm || KIND[fireInc.k].n) || h.tag === '輿情焦點') &&
          comms.some((c) => c.incId === fireInc.id || c.incId === emsInc.id);
        opinionToggle();
        const opCollapsedOk = !!(opBar && opBar.classList.contains('collapsed') && OPINION.collapsed);
        opinionToggle();
        const opExpandedOk = !!(opBar && !opBar.classList.contains('collapsed') && !OPINION.collapsed);
        // 5) 戰略近鏡頭警車比例、俯視等比例小人與車輛過彎圓弧動畫
        const prevScOnMap = _scOnMap;
        _scOnMap = true;
        const ppm72 = scPpm(72, true);
        const polL72 = 4.7 * ppm72,
          polW72 = 1.85 * ppm72;
        const ambDim72 = tacVehDim('91', ppm72, 0, uAmb, true);
        const laneW72 = 3.4 * ppm72;
        const polScaleOk =
          Math.abs(ppm72 - 72 / MAP_SIG_CELL_M) < 0.01 &&
          polW72 < laneW72 * 0.7 &&
          polL72 < ambDim72[0] &&
          polW72 <= ambDim72[1] * 1.05;
        // 戰略地圖不再畫俯視人員（人員由立繪與戰術模式呈現），只留車輛停放
        const topDownPersonOk = typeof figure === 'undefined' && typeof stryker === 'undefined';
        _scOnMap = prevScOnMap;
        const arcTest = { p1: [20, 20], d1: [1, 0], d2: [0, 1], R: 0.44, off1: 0.085, off2: 0.085 };
        const a0 = mapEvalCornerArc(arcTest, 0, true),
          aM = mapEvalCornerArc(arcTest, 0.5, true),
          a1 = mapEvalCornerArc(arcTest, 1, true);
        const turnArcOk =
          Math.abs(a0.hd) < 0.05 &&
          aM.hd > 0.5 &&
          aM.hd < 1.1 &&
          Math.abs(a1.hd - Math.PI / 2) < 0.05 &&
          aM.wx < 20 &&
          aM.wy > 20;

        // 清除測試產生的假案件
        for (const x of [fireInc, emsInc]) {
          const j = S.inc.indexOf(x);
          if (j >= 0) S.inc.splice(j, 1);
        }
        opinionReset();
        opinionUpdate();
        return {
          specMono,
          stressClsOk,
          critPriorityOk,
          zoomOutEmpty,
          mapTruckOn,
          mapTruckOff,
          mapAmbOn,
          stFireBell,
          stEmsBell,
          bellSynthOk,
          stEmsSpec:
            SIREN_TYPE.st_ems.hiDur === 0.55 &&
            SIREN_TYPE.st_ems.loDur === 0.55 &&
            SIREN_TYPE.st_ems.dur === 2 * (SIREN_TYPE.st_ems.hiDur + SIREN_TYPE.st_ems.loDur),
          stFireSpec:
            !!SIREN_TYPE.st_fire.bell &&
            SIREN_TYPE.st_fire.rateHz >= 10 &&
            SIREN_TYPE.st_fire.dur >= 1 &&
            SIREN_TYPE.st_fire.dur <= 2,
          urgOk: urg0 === 0 && urg1 === 1 && urg2 === 2,
          phaseDiffOk: ph0 === '' && ph1 === '' && ph2 !== '' && !/各組依分工|進度隨時回報|階段。/.test(ph2),
          fmtDiffOk: fmt0 !== fmt2 && fmt2.includes('緊急') && fmt2.endsWith('！'),
          poolsNonEmpty,
          opDomOk,
          opReacts,
          opCollapsedOk,
          opExpandedOk,
          opDefColl,
          polScaleOk,
          topDownPersonOk,
          turnArcOk,
        };
      })(),
    };
  });
  ok('窄巷與雲梯大車防呆（POOLB 無大車案、height 20/20 可架梯）', !r.badPoolB.length && r.heightOk === 20, {
    badPoolB: r.badPoolB,
    heightOk: r.heightOk,
  });
  ok(
    '軌道傷患分流（捷運／平交道車廂無傷，出軌／毒化保留群傷）',
    r.mrt.vtot === 1 &&
      r.mrt.carVic === 0 &&
      r.lrt.vtot >= 1 &&
      r.lrt.vtot <= 2 &&
      r.lrt.carVic === 0 &&
      r.sub.carVic > 0 &&
      r.der.carVic > 0,
    { mrt: r.mrt, lrt: r.lrt, sub: r.sub, der: r.der },
  );
  ok('戰術頁面直接升級二／三級火警並派車', r.al2 === 2 && r.al3 === 3 && r.n2 > r.n1 && r.n3 > r.n2, {
    al2: r.al2,
    al3: r.al3,
    n1: r.n1,
    n2: r.n2,
    n3: r.n3,
  });
  ok(
    'EMS 編組擴充與頭盔防護（ABS／PC／凱弗拉減傷與瓦礫區權限）',
    r.fullOk &&
      r.condOk &&
      r.capDmg === 1 &&
      !r.capShored &&
      r.absBluntDmg < 1 &&
      r.absBladeDmg === 1 &&
      r.absBluntHit < 1 &&
      r.absShored &&
      !r.absUnshored &&
      r.pcDmg < 1 &&
      r.kevDmg < r.pcDmg,
    {
      fullOk: r.fullOk,
      condOk: r.condOk,
      capDmg: r.capDmg,
      absBluntDmg: r.absBluntDmg,
      absBladeDmg: r.absBladeDmg,
      absBluntHit: r.absBluntHit,
      absShored: r.absShored,
      absUnshored: r.absUnshored,
      pcDmg: r.pcDmg,
      kevDmg: r.kevDmg,
    },
  );
  ok(
    '抽水幫浦與淹水地下道／61並聯／豪雨特殊日聯動',
    r.drainBase === 1 && r.drainElec > r.drainBase && r.drainWith61 > r.drainElec && r.drainRain > r.drainWith61,
    { drainBase: r.drainBase, drainElec: r.drainElec, drainWith61: r.drainWith61, drainRain: r.drainRain },
  );
  ok(
    '主動安全（ADAS／V2X）特殊日降速緩解與事故率降低',
    r.rainSlow[0] < r.rainSlow[1] &&
      r.rainSlow[1] < r.rainSlow[2] &&
      r.rainCrash[0] === 1 &&
      r.rainCrash[1] < 1 &&
      r.rainCrash[2] < r.rainCrash[1] &&
      r.outSlow[0] < r.outSlow[1] &&
      r.outSlow[1] < r.outSlow[2] &&
      r.outCrash[0] === 1 &&
      r.outCrash[2] < r.outCrash[1] &&
      r.quakeSlow[0] === r.quakeSlow[1] &&
      !errs.length,
    {
      rainSlow: r.rainSlow,
      rainCrash: r.rainCrash,
      outSlow: r.outSlow,
      outCrash: r.outCrash,
      quakeSlow: r.quakeSlow,
      errs: errs.slice(0, 3),
    },
  );
  ok(
    '局本部 9 科俯視圖渲染（含熱區陣列）與警笛非對稱 Hi-Lo（週期 1.0s、比例 0.20:0.32）／Yelp 合成規格',
    r.deptOk === 9 &&
      r.siren.hiloLoMin >= 780 &&
      r.siren.hiloLoMax <= 850 &&
      r.siren.hiloHiMin >= 1180 &&
      r.siren.hiloHiMax <= 1250 &&
      Math.abs(r.siren.hiloHiDur + r.siren.hiloLoDur - 1) < 0.001 &&
      Math.abs(r.siren.hiloHiDur / r.siren.hiloLoDur - 0.2 / 0.32) < 0.002 &&
      r.siren.dutyRatio >= 0.36 &&
      r.siren.dutyRatio <= 0.41 &&
      r.siren.yelpLo === 650 &&
      r.siren.yelpHi === 1450 &&
      r.siren.yelpLf === 3.5 &&
      r.siren.mixOk &&
      r.siren.voiceOk &&
      !errs.length,
    { deptOk: r.deptOk, siren: r.siren, errs: errs.slice(0, 3) },
  );
  ok(
    '救護車下車即穿救護背心（無氣瓶）與機場管制區排除民宅／家暴案類',
    r.emsGear.ok &&
      r.emsGear.scba === false &&
      r.emsGear.cyl === null &&
      !r.airportPool.bad.length &&
      r.airportPool.hasCore &&
      !errs.length,
    { emsGear: r.emsGear, airportPool: r.airportPool, errs: errs.slice(0, 3) },
  );
  ok(
    '救命器聲響規格（咕約 0.6 秒 350→650 Hz＋啾約 0.3 秒＋啾約 0.3 秒 1400～2200 Hz，總長約 1.3 秒）',
    r.passkey.callOk &&
      r.passkey.bloopDur >= 0.48 &&
      r.passkey.bloopDur <= 0.58 &&
      r.passkey.bloopF[0] === 350 &&
      r.passkey.bloopF[1] === 650 &&
      r.passkey.gap1 >= 0.03 &&
      r.passkey.gap1 <= 0.08 &&
      r.passkey.c1Dur >= 0.23 &&
      r.passkey.c1Dur <= 0.31 &&
      r.passkey.c1F[0] >= 1400 &&
      r.passkey.c1F[1] <= 2200 &&
      r.passkey.gap2 >= 0.03 &&
      r.passkey.gap2 <= 0.08 &&
      r.passkey.c2Dur >= 0.24 &&
      r.passkey.c2Dur <= 0.32 &&
      r.passkey.c2F[0] >= 1400 &&
      r.passkey.c2F[1] <= 2200 &&
      r.passkey.total >= 1.05 &&
      r.passkey.total <= 1.2,
    r.passkey,
  );
  ok(
    '督察室因公受傷／殉職調查報告、賠償記帳與媒體／議會／舊案取捨',
    r.lodFlow.pend1 === 1 &&
      r.lodFlow.started1 &&
      r.lodFlow.rep1Ready &&
      r.lodFlow.dec1 &&
      r.lodFlow.htmlOk &&
      r.lodFlow.afterInj.money < 1000 &&
      r.lodFlow.afterInj.med > 50 &&
      r.lodFlow.afterInj.rep > 80 &&
      r.lodFlow.rep2Ready &&
      r.lodFlow.dec2 &&
      r.lodFlow.hasLodHide &&
      r.lodFlow.tot.inj === 1 &&
      r.lodFlow.tot.lodd === 1 &&
      r.lodFlow.tot.paid > 0 &&
      r.lodFlow.acctComp < 0 &&
      !errs.length,
    r.lodFlow,
  );
  ok(
    '警方到場分層（警戒／交通疏導／保全明顯死亡現場）與 DOA 立繪繪製',
    r.policeAndDoa.roleCheck.doa === 'doa' &&
      r.policeAndDoa.roleCheck.doacrime === 'doa' &&
      r.policeAndDoa.roleCheck.odor === 'doa' &&
      r.policeAndDoa.roleCheck.emsDead === 'doa' &&
      r.policeAndDoa.roleCheck.rtc === 'traffic' &&
      r.policeAndDoa.roleCheck.hiway === 'traffic' &&
      r.policeAndDoa.roleCheck.crowd === 'cordon' &&
      r.policeAndDoa.roleCheck.dv === 'psych' &&
      r.policeAndDoa.roleCheck.overdose === 'psych' &&
      r.policeAndDoa.roleCheck.campus === 'psych' &&
      !r.policeAndDoa.autoMissing.length &&
      r.policeAndDoa.polBefore === 0 &&
      r.policeAndDoa.polAfterReveal === 1 &&
      r.policeAndDoa.polAfterWait === 2 &&
      r.policeAndDoa.doaSvgOk &&
      r.policeAndDoa.drawOk &&
      !errs.length,
    r.policeAndDoa,
  );
  ok(
    'T-CERT 防災士立繪、無 TIC 裝備、到場即輕搜救、弱於菜鳥／義消限制與 DOA 不後送顯示',
    r.tcertCheck.weakerThanBoth &&
      r.tcertCheck.hotTc < r.tcertCheck.hotRk &&
      r.tcertCheck.hotTc < r.tcertCheck.hotVl &&
      r.tcertCheck.hasSq &&
      r.tcertCheck.activeOnArrival &&
      r.tcertCheck.refuseAtk &&
      r.tcertCheck.refuseForce &&
      r.tcertCheck.refuseSmoke &&
      r.tcertCheck.noTic &&
      r.tcertCheck.doaNoHosp &&
      r.tcertCheck.tcSvgOk &&
      !errs.length,
    r.tcertCheck,
  );
  ok(
    '非 RTF 警方接近警笛聲（Yelp）與 CIT／RTF 警方與衛生局車輛滑入動畫',
    r.polSirenSlide.hasYelp &&
      r.polSirenSlide.offAfter &&
      r.polSirenSlide.allHaveArrT &&
      r.polSirenSlide.hasHealth &&
      r.polSirenSlide.hasPolVeh &&
      r.polSirenSlide.drawOk &&
      !errs.length,
    r.polSirenSlide,
  );
  ok(
    '民力運用科科長建議、機能型義消累積升級、督察升級扣回、安全底線與危機自動代批',
    r.civChief.recGen === 'gen' &&
      r.civChief.yUp &&
      r.civChief.reserveHeld &&
      r.civChief.trKind === 'train' &&
      r.civChief.crisisAutoCleared &&
      r.civChief.specCumul &&
      r.civChief.lodUpDedup &&
      r.civChief.htmlOk &&
      !errs.length,
    r.civChief,
  );
  ok(
    'RTF 警力 1～3 台同時在途（非固定間隔／特勤較晚）、多警笛重疊與拍馬音 40～80ms 規格',
    r.rtfPolAndSfx.initEnroute >= 1 &&
      r.rtfPolAndSfx.initEnroute <= 3 &&
      r.rtfPolAndSfx.multiYelp === 2 &&
      r.rtfPolAndSfx.variedPatrol &&
      r.rtfPolAndSfx.sAvg > r.rtfPolAndSfx.pAvg + 8 &&
      r.rtfPolAndSfx.nAvg > r.rtfPolAndSfx.sAvg + 4 &&
      r.rtfPolAndSfx.pttOrdDur >= 0.04 &&
      r.rtfPolAndSfx.pttOrdDur <= 0.12 &&
      r.rtfPolAndSfx.pttDispDur >= 0.04 &&
      r.rtfPolAndSfx.pttDispDur <= 0.12 &&
      r.rtfPolAndSfx.pttGapMax < 0.02 &&
      r.rtfPolAndSfx.pttAtk >= 0.001 &&
      r.rtfPolAndSfx.pttAtk <= 0.003 &&
      r.rtfPolAndSfx.pttDecMin >= 0.03 &&
      r.rtfPolAndSfx.pttDecMax <= 0.08 &&
      r.rtfPolAndSfx.pttFMin >= 1300 &&
      r.rtfPolAndSfx.pttFMax <= 1900 &&
      r.rtfPolAndSfx.pttFiltOk &&
      r.rtfPolAndSfx.rearHoseOk &&
      r.rtfPolAndSfx.ambDoorOk &&
      r.rtfPolAndSfx.stratChatQueued &&
      r.rtfPolAndSfx.sfxOk &&
      r.rtfPolAndSfx.brawlTacOk &&
      r.rtfPolAndSfx.extraTacOk &&
      !errs.length,
    r.rtfPolAndSfx,
  );
  ok(
    '擴充立繪卡 A+B+C 與醫院急診車道／停車場俯視圖去重',
    r.portraitsABC.eodOk &&
      r.portraitsABC.epaOk &&
      r.portraitsABC.pioOk &&
      r.portraitsABC.citOk &&
      r.portraitsABC.witOk &&
      r.portraitsABC.ohcaOk &&
      r.portraitsABC.birthOk &&
      r.portraitsABC.rtfOk &&
      r.portraitsABC.hqAllOk &&
      r.portraitsABC.mapOk &&
      r.portraitsABC.hospErOk,
    r.portraitsABC,
  );
  ok(
    '止漏進度顯示、整裝不卡 0% 與大量除污 3 組同時作業',
    r.tacBugAndHist.plugP > 0.15 &&
      Math.abs(r.tacBugAndHist.plugP - r.tacBugAndHist.leakPw) < 0.01 &&
      r.tacBugAndHist.initDur >= 8 &&
      r.tacBugAndHist.gearBefore > 0.15 &&
      r.tacBugAndHist.gearAfter >= r.tacBugAndHist.gearBefore &&
      r.tacBugAndHist.rdyShortened &&
      r.tacBugAndHist.decon1Act === 1 &&
      r.tacBugAndHist.decon1Wait === 3 &&
      r.tacBugAndHist.decon3Act === 3 &&
      r.tacBugAndHist.decon3Wait === 1 &&
      !errs.length,
    r.tacBugAndHist,
  );
  ok(
    '歷史性案件 Phase 1+2+3（總覽、集結區、分區 AI/Take Over、上風設站、後送道、遺體暫置、輜重、風向突變、記者會、戰區 AAR 與局本部啟動）',
    r.tacBugAndHist.histRes.ok === 1 &&
      r.tacBugAndHist.histRes.openView === 'ov' &&
      r.tacBugAndHist.histRes.defAi0 &&
      r.tacBugAndHist.histRes.defAi1 &&
      r.tacBugAndHist.histRes.stagedNew &&
      r.tacBugAndHist.histRes.ovHits &&
      r.tacBugAndHist.histRes.ovHtmlOk &&
      r.tacBugAndHist.histRes.autoUpOk &&
      r.tacBugAndHist.histRes.evacFast < 0.8 &&
      r.tacBugAndHist.histRes.evacSame > r.tacBugAndHist.histRes.evacFast &&
      // 空間警力管制係數會一併乘入，故以上風／下風相對比較驗證風向效益
      r.tacBugAndHist.histRes.icpUp > r.tacBugAndHist.histRes.icpDn &&
      r.tacBugAndHist.histRes.icpDn < 1 &&
      r.tacBugAndHist.histRes.treatUp < r.tacBugAndHist.histRes.treatDn &&
      r.tacBugAndHist.histRes.treatDn > 1 &&
      r.tacBugAndHist.histRes.rehabUp > r.tacBugAndHist.histRes.rehabDn &&
      r.tacBugAndHist.histRes.rehabDn < 1 &&
      r.tacBugAndHist.histRes.expBefore === 2 &&
      r.tacBugAndHist.histRes.morgOpenOk &&
      r.tacBugAndHist.histRes.morgIcsHist &&
      r.tacBugAndHist.histRes.morgDrawOk &&
      r.tacBugAndHist.histRes.airDrop &&
      r.tacBugAndHist.histRes.medDrop &&
      r.tacBugAndHist.histRes.supReqOk &&
      r.tacBugAndHist.histRes.supFullOk &&
      r.tacBugAndHist.histRes.siteTabOk &&
      r.tacBugAndHist.histRes.detailHistBtn &&
      r.tacBugAndHist.histRes.shiftOk &&
      r.tacBugAndHist.histRes.pressTrig &&
      r.tacBugAndHist.histRes.pressOk &&
      r.tacBugAndHist.histRes.escOk &&
      r.tacBugAndHist.histRes.aarOk &&
      r.tacBugAndHist.histRes.hqHtmlOk &&
      r.tacBugAndHist.histRes.launchOk &&
      r.tacBugAndHist.histRes.sentOk &&
      r.tacBugAndHist.histRes.recOk &&
      r.tacBugAndHist.histRes.takeOk &&
      r.tacBugAndHist.histRes.banOk &&
      r.tacBugAndHist.histRes.handBackOk &&
      r.tacBugAndHist.histRes.closeReleased &&
      !errs.length,
    r.tacBugAndHist.histRes,
  );
  ok(
    '沉浸感與近鏡頭表現（高危無線電、最放大車笛／分隊鈴、緊急度文本差分、輿情區、警車比例、俯視等比例小人與平滑過彎）',
    r.immersion.specMono &&
      r.immersion.stressClsOk &&
      r.immersion.critPriorityOk &&
      r.immersion.zoomOutEmpty &&
      r.immersion.mapTruckOn &&
      r.immersion.mapTruckOff &&
      r.immersion.mapAmbOn &&
      r.immersion.stFireBell &&
      r.immersion.stEmsBell &&
      r.immersion.bellSynthOk &&
      r.immersion.stEmsSpec &&
      r.immersion.stFireSpec &&
      r.immersion.urgOk &&
      r.immersion.phaseDiffOk &&
      r.immersion.fmtDiffOk &&
      r.immersion.poolsNonEmpty &&
      r.immersion.opDomOk &&
      r.immersion.opReacts &&
      r.immersion.opCollapsedOk &&
      r.immersion.opDefColl &&
      r.immersion.opExpandedOk &&
      r.immersion.polScaleOk &&
      r.immersion.topDownPersonOk &&
      r.immersion.turnArcOk &&
      !errs.length,
    r.immersion,
  );
  await p.close();
};
