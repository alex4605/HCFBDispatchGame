'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 規則與裝備聯動快測：大車窄巷防呆、軌道傷患分流、戰術頁二／三級火警升級、救護編組與頭盔防護、抽水幫浦聯動、ADAS 特殊日聯動
  const r = {
    ...(await p.evaluate(require('./rules-probe-ops'))),
    ...(await p.evaluate(require('./rules-probe-crew'))),
    ...(await p.evaluate(require('./rules-probe-tac'))),
  };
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
