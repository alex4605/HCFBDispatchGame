// 改裝後的實戰數值：由車體、裝備與擺放推算
'use strict';
// 檢核車體前置條件、2D 器材櫃擺放、載重與電力預算
function vehEvalLayout(cls, cfg, ch) {
  const bDef = {};
  let weight = cls.baseWeight,
    rawPower = 0,
    genPower = 0,
    value = ch.cost,
    usedSlots = 0;
  const reqErrors = [];
  for (const bk of cls.bodyKeys) {
    const grp = VEH_BODY[bk],
      tk = cfg.body[bk];
    const t = (grp && grp.tiers[tk]) || grp.tiers[grp.order[0]];
    bDef[bk] = t;
    weight += t.w || 0;
    rawPower += t.p || 0;
    value += t.cost || 0;
    if (t.reqPump && cls.bodyKeys.includes('pump') && cfg.body.pump !== t.reqPump)
      reqErrors.push(t.n + '須先將主幫浦升級為「電腦穩壓幫浦」');
    if (t.reqFoam && cls.bodyKeys.includes('foam') && cfg.body.foam === 'none')
      reqErrors.push(t.n + '須先加裝「車載泡沫系統」或「壓縮空氣泡沫（CAFS）」');
  }
  const G = vehGrid(cls.code, cfg.body);
  const grid = cls.noGrid ? [] : Array.from({ length: G.h }, () => Array(G.w).fill(null));
  const overlaps = [],
    outOfBounds = [],
    unplaced = [],
    bySlot = {};
  if (!cls.noGrid) {
    for (const it of cfg.items) {
      const def = VEH_ITEMS[it.slot] && VEH_ITEMS[it.slot].tiers[it.tier];
      if (!def || it.tier === 'none') continue;
      if (!vehTierAllowed(cls.code, it.slot, it.tier)) reqErrors.push(def.n + '僅限指定車系裝配');
      bySlot[it.slot] = def;
      weight += def.w;
      rawPower += def.p || 0;
      genPower += def.pGen || 0;
      value += def.cost || 0;
      const d = vehItemDim(it.slot, it.tier, it.rot);
      if (it.x < 0 || it.y < 0) {
        unplaced.push(it.slot);
        continue;
      }
      if (it.x + d.w > G.w || it.y + d.h > G.h) {
        outOfBounds.push(it.slot);
        continue;
      }
      let hit = false;
      for (let dy = 0; dy < d.h; dy++)
        for (let dx = 0; dx < d.w; dx++) {
          const gx = it.x + dx,
            gy = it.y + dy;
          if (grid[gy][gx]) {
            hit = true;
            if (!overlaps.includes(it.slot)) overlaps.push(it.slot);
          } else {
            grid[gy][gx] = it.slot;
            usedSlots++;
          }
        }
      if (hit && !overlaps.includes(it.slot)) overlaps.push(it.slot);
    }
  }
  return {
    bDef,
    bySlot,
    weight,
    rawPower,
    genPower,
    value,
    usedSlots,
    grid,
    overlaps,
    outOfBounds,
    unplaced,
    reqErrors,
  };
}

// 依車體與器材組態推導戰略與戰術效能參數
function vehEvalStats(code, cls, cfg, ch, bDef, bySlot) {
  const pm = bDef.pump || { pumpMult: 1.0 };
  const sub = bDef.subpump || bDef.subpump61 || { supplyMult: 1.0 };
  const fm = bDef.foam || bDef.foam57 || VEH_BODY.foam.tiers.none;
  const flq = bDef.foamliq_chem || bDef.foamliq_cafs || { foamChemMult: 1.0, ecoBonus: 0 };
  const l11 = bDef.ladder11 || bDef.ladder16 || { lad11F: 0, ladInsul: 0 };
  const arffT = bDef.arff_turret || { arffPow: 1.0, hret: 0 };
  const lad = bDef.lad21 || bDef.lad31 || null;
  const ladN = bDef.ladnozzle || { ladPow: 1.0, ladShield: 0 };
  const dcn = bDef.decon_sys || { deconMult: 1.0 };
  const cmdP = bDef.cmd41 || bDef.cmdmcv || { icpBonus: 1.0, teleBoard: 0, cmdWall: 0 };
  const rd = bDef.cmdradio || bDef.radio || VEH_BODY.radio.tiers.analog;
  const sat = bDef.satcom || { satcom: 0 };
  const mt = bDef.medtent || { tentMult: 1.0, negPress: 0 };
  const wn = bDef.winch || { winchMult: 1.0 };
  const f75 = bDef.fan75 || { ventMult: 1.0, ventCool: 0 };
  const d75 = bDef.det75 || { detMult: 1.0 };
  const bp = bDef.boatprop || { boatSpd: 1.0, boatSafe: 1.0 };
  const bg = bDef.boatgear || { boatSrch: 1.0 };
  const rm = bDef.robomod || { roboEndure: 1.0, roboSens: 0 };
  const rn = bDef.robonoz || { roboPow: 1.0, roboCafs: 0 };
  const rf = bDef.robofront || { roboFront: 0, roboVent: 0 };
  const rc = bDef.robocomm || { roboComm: 0 };
  const cm = bDef.comp || VEH_BODY.comp.tiers.mech;
  const stB = bDef.stretcher || VEH_BODY.stretcher.tiers.std;
  const stC = bDef.stairchair || { stairMult: 1.0 };
  const bLift = bDef.bus_lift || { loadMult: 1.0, handoverMult: 1.0, stairMult: 1.0, rehabBonus: 1.0 };
  const bAc = bDef.bus_ac || { negPress: 0 };
  const bO2 = bDef.bus_o2 || { o2Bus: 0 };
  const lt = bDef.light || VEH_BODY.light.tiers.std;
  const sft = bDef.safety_sm || bDef.safety_md || bDef.safety_lg || { crashMult: 1.0, crashSev: 1.0 };

  const cut = bySlot.cutter || VEH_ITEMS.cutter.tiers.none;
  const spr = bySlot.spreader || VEH_ITEMS.spreader.tiers.none;
  const saw = bySlot.saw || VEH_ITEMS.saw.tiers.none;
  const sab = bySlot.saber || VEH_ITEMS.saber.tiers.none;
  const chn = bySlot.chainsaw || VEH_ITEMS.chainsaw.tiers.none;
  const pfn = bySlot.portfan || VEH_ITEMS.portfan.tiers.none;
  const scba = bySlot.scba || VEH_ITEMS.scba.tiers.trad;
  const rit = bySlot.ritpack || VEH_ITEMS.ritpack.tiers.std;
  const tic = bySlot.tic || VEH_ITEMS.tic.tiers.none;
  const cush = bySlot.cushion || { cushSpd: 1.0, cushFire: 0 };
  const hzs = bySlot.hazsuit || { hazSpd: 1.0, hazFire: 0, hazFat: 1.0 };
  const det = bySlot.detector || { detMult: 1.0 };
  const drn = bySlot.drone || VEH_ITEMS.drone.tiers.none;
  const k9 = bySlot.k9 || { k9Srch: 1.0, k9Turn: 1.0 };
  const ldt = bySlot.lifedet || { lifeMult: 1.0 };
  const shr = bySlot.shoring || { shorMult: 1.0 };
  const tri = bySlot.triage || { triSpd: 1.0 };
  const luc = bySlot.lucas || VEH_ITEMS.lucas.tiers.none;
  const ist = bySlot.istat || VEH_ITEMS.istat.tiers.none;
  const bld = bySlot.bloodwarmer || VEH_ITEMS.bloodwarmer.tiers.none;
  const wrm = bySlot.warmth || { warmthLv: 1 };
  const trm = bySlot.trauma || { traumaTac: 0 };
  const cpap = bySlot.cpap || VEH_ITEMS.cpap.tiers.none;
  const spn = bySlot.spine || { spineVac: 0, spineLoad: 1.0, bedSlowMult: 1.0 };
  const spc = bySlot.specid || { identMult: 1.0, standoffSpec: 0 };
  const lfb = bySlot.liftbag || { liftMult: 1.0, liftAuto: 0 };
  const rpk = bySlot.ropekit || { ropeMult: 1.0, ropeElec: 0 };
  const rtf = bySlot.rtfkit || VEH_ITEMS.rtfkit.tiers.none;
  const mst = bySlot.mistpack || VEH_ITEMS.mistpack.tiers.none;
  const wtk = bySlot.watertank_kit || { tankBonus: 1.0, ldh: 0 };
  const prx = bySlot.proxsuit || { heatRes: 1.0 };
  const clr = bySlot.cooler || VEH_ITEMS.cooler.tiers.none;
  const bty = bySlot.bloodtype || VEH_ITEMS.bloodtype.tiers.none;
  const flw = bySlot.fluidwarmer || VEH_ITEMS.fluidwarmer.tiers.none;
  const cbx = bySlot.ctrlbox || VEH_ITEMS.ctrlbox.tiers.none;
  const aux = bySlot.auxgen || VEH_ITEMS.auxgen.tiers.none;
  const pgen = bySlot.portgen || VEH_ITEMS.portgen.tiers.none;
  /** 這一格器材升到第幾級（0 起），只給人員俯視圖用 @param {string} k */
  const lookLv = (k) =>
    Math.max(
      0,
      VEH_ITEMS[k].order.findIndex((t) => VEH_ITEMS[k].tiers[t] === bySlot[k]),
    );

  const extrMult = +(
    (cut.extr || 1) *
    (spr.extr || 1) *
    Math.pow(sab.saber || 1, 0.65) *
    (wn.winchMult || 1) *
    (shr.shorMult || 1) *
    (lfb.liftMult || 1)
  ).toFixed(3);
  // 電池式破壞器材：小客車與油壓相同加成；大客車、大貨車只有油壓的 0.8 倍
  const elecTool =
    (bySlot.cutter === VEH_ITEMS.cutter.tiers.elec ? 1 : 0) +
    (bySlot.spreader === VEH_ITEMS.spreader.tiers.elec ? 1 : 0);
  const extrHyd = +(extrMult / ((cut.extr || 1) * (spr.extr || 1))).toFixed(3);
  const extrHeavy = elecTool ? +(extrHyd * 0.8).toFixed(3) : extrMult;
  const breakMult = +((cut.brk || 1) * (spr.brk || 1)).toFixed(3);
  const sawMult = +((saw.saw || 1) * (sab.saber || 1) * Math.pow(chn.chainMult || 1, 0.6)).toFixed(3);
  const srchCombined = +(
    (cls.itemKeys.includes('tic') ? tic.srch : 1) *
    (drn.droneSrch || 1) *
    (k9.k9Srch || 1) *
    (ldt.lifeMult || 1) *
    (bg.boatSrch || 1)
  ).toFixed(3);
  const cmdCombined = +(
    (rd.cmdBonus || 1) *
    (cmdP.icpBonus || 1) *
    (sat.satcom ? 1.08 : 1) *
    (drn.droneRelay ? 1.06 : 1)
  ).toFixed(3);
  const speedMult = +(ch.spd * (lt.spdBonus || 1) * (lad ? lad.ladSpd : 1) * (code === '艇' ? bp.boatSpd : 1)).toFixed(
    3,
  );
  const crashMult = +((sft.crashMult || 1) * (lt.crashMult || 1) * (ch.crashMult || 1)).toFixed(3);
  const crashSevMult = +((sft.crashSev || 1) * (ch.crashSev || 1)).toFixed(3);
  const safetyTier = cfg.body.safety_sm || cfg.body.safety_md || cfg.body.safety_lg || 'std';
  const foamActive = fm.foam || 0 || (rn.roboCafs ? 1 : 0) || (code === '機' ? 1 : 0);

  return {
    chassisLv: cls.noChassis ? 1 : cfg.body.chassis,
    speedMult,
    crashMult,
    crashSevMult,
    safetyTier,
    pumpMult: +((pm.pumpMult || 1) * (ch.pumpK || 1)).toFixed(3),
    supplyMult: +((sub.supplyMult || 1) * (wtk.tankBonus || 1)).toFixed(3),
    // 大口徑供水帶：到場時供水鏈改用 LDH 摩擦係數
    ldh: wtk.ldh ? 1 : 0,
    foamSys: fm.foam || 0 || (rn.roboCafs ? 1 : 0),
    cafs: fm.cafs || 0 || (rn.roboCafs ? 1 : 0),
    foamPow: fm.foamPow || 1.0,
    foamLiq: cfg.body.foamliq_chem || cfg.body.foamliq_cafs || null,
    foamChemMult: foamActive ? flq.foamChemMult || 1.0 : 1.0,
    ecoBonus: foamActive ? flq.ecoBonus || 0 : 0,
    waterSave: rn.roboCafs ? 0.65 : fm.waterSave || 1,
    arffPow: arffT.arffPow || 1.0,
    hret: arffT.hret || 0,
    heatRes: prx.heatRes || 1.0,
    // 11 / 16 掛梯與隨車排煙／鏈鋸
    lad11F: l11.lad11F || 0,
    ladInsul: l11.ladInsul || 0,
    chainMult: chn.chainMult || 1.0,
    hasPortFan: bySlot.portfan ? 1 : 0,
    portFanMult: pfn.portFanMult || 1.0,
    portFanQuiet: pfn.portFanQuiet || 0,
    // 21 / 31 雲梯專屬
    ladH: lad ? lad.ladH : 0,
    ladMaxF: lad ? lad.ladF : 0,
    ladLen: lad ? lad.ladLen : 0,
    ladPow: ladN.ladPow || 1.0,
    ladShield: ladN.ladShield || 0,
    cushSpd: cush.cushSpd || 1.0,
    cushFire: cush.cushFire || 0,
    // 51 / 75 / 機 化災偵檢專屬
    deconMult: dcn.deconMult || 1.0,
    hazSpd: hzs.hazSpd || 1.0,
    hazFire: hzs.hazFire || 0,
    hazFat: hzs.hazFat || 1.0,
    detMult: Math.max(det.detMult || 1.0, d75.detMult || 1.0),
    identMult: spc.identMult || 1.0,
    standoffSpec: spc.standoffSpec || 0,
    // 41 / 指 指揮通訊
    cmdBonus: cmdCombined,
    repeater: (rd.repeater || 0) + (drn.droneRelay ? 1 : 0) + (rc.roboComm ? 1 : 0),
    satcom: sat.satcom || 0,
    teleBoard: cmdP.teleBoard || 0,
    cmdWall: cmdP.cmdWall || 0,
    strobe: cfg.body.light === 'strobe' ? 1 : 0,
    // 破拆／搜救／USAR／RTF／43
    breakMult,
    cutMult: cut.cut || 1,
    extrMult,
    extrHyd,
    extrHeavy,
    elecTool,
    sawMult,
    winchMult: wn.winchMult || 1.0,
    airMult: +((scba.air || 1) * (ch.airK || 1)).toFixed(3),
    fatMult: +((scba.fat || 1) * (hzs.hazFat || 1)).toFixed(3),
    scbaTele: scba.tele || 0 || cmdP.teleBoard || 0,
    scbaLed: scba.tele || 0, // 背架上的氣量燈：只看背架本身
    // 外觀：氣瓶、化災防護衣材質 0–2；近火防護衣 0 沒有、1 傳統鍍鋁、2 輕量複合
    lookCyl: lookLv('scba'),
    lookHaz: lookLv('hazsuit'),
    lookProx: bySlot.proxsuit ? 1 + lookLv('proxsuit') : 0,
    ticLv: cls.itemKeys.includes('tic') ? tic.lv : 1,
    srchMult: srchCombined,
    k9Turn: k9.k9Turn || 1.0,
    shorMult: shr.shorMult || 1.0,
    liftAuto: lfb.liftAuto || 0,
    ropeMult: rpk.ropeMult || 1.0,
    ropeElec: rpk.ropeElec || 0,
    rtfArmor: rtf.rtfArmor || 0,
    mistPow: mst.mistPow || 0,
    // 71 / 搜 空壓機與 RIT
    airRefillTime: cm.airTime || 8,
    fwdAirRefillTime: cm.fwdAirTime || 9,
    airFill: cm.airFill || 300,
    airFatBonus: cm.airFatBonus || 0,
    ritSpd: rit.ritSpd || 1.0,
    ritAir: rit.ritAir || 0.7,
    ritHp: rit.ritHp || 0.5,
    // 91 / 95 / 99 救護與醫療
    busLift: cfg.body.bus_lift === 'hyd_lift' ? 1 : 0,
    o2Bus: bO2.o2Bus || 0,
    loadMult: +((stB.loadMult || 1) * (bLift.loadMult || 1) * (spn.spineLoad || 1)).toFixed(3),
    handoverMult: +((stB.handoverMult || 1) * (bLift.handoverMult || 1)).toFixed(3),
    rehabBonus: +((stB.rehabBonus || 1) * (bLift.rehabBonus || 1)).toFixed(3),
    stairMult: +((stC.stairMult || 1) * (bLift.stairMult || 1)).toFixed(3),
    spineVac: spn.spineVac || 0,
    bedSlowMult: spn.bedSlowMult || 1.0,
    lucasOn: luc.lucasOn || 0,
    istatOn: ist.istatOn || 0,
    bloodOn: bld.bloodOn || 0,
    hasPortableMonitor: bySlot.monitor && cfg.items.find((x) => x.slot === 'monitor').tier === 'portable' ? 1 : 0,
    ultrasoundOn: bySlot.ultrasound ? 1 : 0,
    ventTier: bySlot.vent ? cfg.items.find((x) => x.slot === 'vent').tier : 'none',
    ventOn: bySlot.vent ? 1 : 0,
    coolerOn: clr.coolerOn || 0,
    bloodTypeOn: bty.bloodTypeOn || 0,
    fluidWarmerOn: flw.fluidWarmerOn || 0,
    ctrlBoxOn: cbx.ctrlBoxOn || 0,
    warmthLv: wrm.warmthLv || 1,
    traumaTac: trm.traumaTac || 0,
    cpapOn: cpap.cpapOn || 0,
    tentMult: mt.tentMult || 1.0,
    negPress: mt.negPress || 0 || bAc.negPress || 0,
    triSpd: tri.triSpd || 1.0,
    // 器材對症（js/sim/ems-gear.js）
    kit: emsGearKitOf(cfg),
    // 75 / 艇 / 履 純升級專屬
    ventMult: Math.max(f75.ventMult || 1.0, pfn.portFanMult || 1.0),
    ventCool: f75.ventCool || 0,
    boatSpd: bp.boatSpd || 1.0,
    boatSafe: bp.boatSafe || 1.0,
    boatJet: cfg.body.boatprop === 'jet' ? 1 : 0,
    roboEndure: rm.roboEndure || 1.0,
    roboSens: rm.roboSens || 0,
    roboPow: rn.roboPow || 1.0,
    roboFront: rf.roboFront || 0,
    roboComm: rc.roboComm || 0,
    roboVent: rf.roboVent || 0,
    hasAed: bySlot.aedkit ? 1 : 0,
    dutyGear: dutyGearOf(cfg),
    hasAuxGen: aux.pGen > 0 || pgen.pGen > 0 ? 1 : 0,
  };
}
