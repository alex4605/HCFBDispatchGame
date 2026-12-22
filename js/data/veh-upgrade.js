// 局本部全車系客製化改裝引擎：2D 器材櫃網格配置、載重／電力檢核、實戰效能衍生與範本持久化
'use strict';

const vehSupports = (code) => !!VEH_CLASSES[code];
const vehItemReq = (code, slot) => {
  const cls = VEH_CLASSES[code];
  if (cls && cls.optReq && slot in cls.optReq) return !!cls.optReq[slot];
  return !!(VEH_ITEMS[slot] && VEH_ITEMS[slot].req);
};
const vehTierAllowed = (code, slot, tier) => {
  const def = VEH_ITEMS[slot] && VEH_ITEMS[slot].tiers[tier];
  return !!(def && (!def.codes || def.codes.includes(code)));
};

function vehItemDim(slot, tier, rot) {
  const def = VEH_ITEMS[slot] && VEH_ITEMS[slot].tiers[tier];
  if (!def || !def.gw || !def.gh) return { w: 0, h: 0 };
  return rot ? { w: def.gh, h: def.gw } : { w: def.gw, h: def.gh };
}

function vehCloneCfg(cfg) {
  return {
    body: Object.assign({}, cfg.body),
    items: (cfg.items || []).map((x) => ({ slot: x.slot, tier: x.tier, x: x.x, y: x.y, rot: x.rot ? 1 : 0 })),
  };
}

function vehFactoryCfg(code, asCafs) {
  const cls = VEH_CLASSES[code];
  if (!cls) return null;
  const c = vehCloneCfg(cls.factory);
  if (asCafs) {
    if (cls.bodyKeys.includes('pump')) c.body.pump = 'elec_ctrl';
    if (cls.bodyKeys.includes('foam')) c.body.foam = 'cafs';
    if (cls.bodyKeys.includes('foam57')) c.body.foam57 = 'cafs';
    const ev = vehEval(code, c);
    if (ev && (ev.overWeight || ev.overPower) && !cls.noChassis) c.body.chassis = 2;
  }
  return c;
}

function vehNormalizeCfg(code, raw) {
  const cls = VEH_CLASSES[code];
  const f = vehFactoryCfg(code, false);
  if (!raw || !raw.body) return f;
  const out = { body: Object.assign({}, f.body), items: [] };
  const maxCh = cls.noChassis ? 1 : 3;
  const ch = raw.body.chassis | 0;
  out.body.chassis = ch >= 1 && ch <= maxCh ? ch : 1;
  for (const bk of cls.bodyKeys) {
    const grp = VEH_BODY[bk];
    const v = raw.body[bk];
    if (grp && grp.tiers[v]) out.body[bk] = v;
  }
  if (code === '履' && out.body.robofront === 'none' && raw.body.robovent === 'micro_mist')
    out.body.robofront = 'micro_mist';
  if (!cls.noGrid) {
    const seen = new Set();
    for (const it of raw.items || []) {
      if (!it || !cls.itemKeys.includes(it.slot) || seen.has(it.slot)) continue;
      const def = VEH_ITEMS[it.slot];
      if (!def || !def.tiers[it.tier] || it.tier === 'none' || !vehTierAllowed(code, it.slot, it.tier)) continue;
      seen.add(it.slot);
      out.items.push({
        slot: it.slot,
        tier: it.tier,
        x: Number.isFinite(it.x) ? it.x : -1,
        y: Number.isFinite(it.y) ? it.y : -1,
        rot: it.rot ? 1 : 0,
      });
    }
    for (const sk of cls.itemKeys) {
      if (vehItemReq(code, sk) && !seen.has(sk)) {
        const fi = f.items.find((x) => x.slot === sk);
        const firstValid =
          VEH_ITEMS[sk].order.find((t) => t !== 'none' && vehTierAllowed(code, sk, t)) || VEH_ITEMS[sk].order[0];
        const t = fi ? fi.tier : firstValid;
        const sp = vehFindSpot(code, out.items, sk, t, 0, null, out.body);
        out.items.push(
          sp ? { slot: sk, tier: t, x: sp.x, y: sp.y, rot: sp.rot } : { slot: sk, tier: t, x: -1, y: -1, rot: 0 },
        );
      }
    }
  }
  return out;
}

function vehFindSpot(code, items, slot, tier, prefRot, ignoreSlot, body) {
  const cls = VEH_CLASSES[code];
  if (!cls || cls.noGrid) return null;
  const G = vehGrid(code, body);
  const rots = prefRot ? [1, 0] : [0, 1];
  for (const rot of rots) {
    const d = vehItemDim(slot, tier, rot);
    if (!d.w || !d.h) return { x: -1, y: -1, rot: 0 };
    for (let y = 0; y <= G.h - d.h; y++) {
      for (let x = 0; x <= G.w - d.w; x++) {
        if (vehCanPlace(code, items, slot, tier, x, y, rot, ignoreSlot, body)) return { x, y, rot };
      }
    }
  }
  return null;
}

function vehCanPlace(code, items, slot, tier, x, y, rot, ignoreSlot, body) {
  const cls = VEH_CLASSES[code];
  if (!cls || cls.noGrid) return false;
  const d = vehItemDim(slot, tier, rot);
  if (!d.w || !d.h) return true;
  const G = vehGrid(code, body);
  if (x < 0 || y < 0 || x + d.w > G.w || y + d.h > G.h) return false;
  for (const it of items) {
    if (it.slot === ignoreSlot || it.x < 0 || it.y < 0) continue;
    const od = vehItemDim(it.slot, it.tier, it.rot);
    if (!od.w || !od.h) continue;
    if (x < it.x + od.w && x + d.w > it.x && y < it.y + od.h && y + d.h > it.y) return false;
  }
  return true;
}

function vehAutoPack(code, cfg) {
  const cls = VEH_CLASSES[code];
  if (!cls || cls.noGrid) return true;
  const list = cfg.items.slice().sort((a, b) => {
    const da = vehItemDim(a.slot, a.tier, 0),
      db = vehItemDim(b.slot, b.tier, 0);
    return db.w * db.h - da.w * da.h;
  });
  const placed = [];
  let allOk = true;
  for (const it of list) {
    const sp = vehFindSpot(code, placed, it.slot, it.tier, it.rot, null, cfg.body);
    if (sp) {
      it.x = sp.x;
      it.y = sp.y;
      it.rot = sp.rot;
      placed.push(it);
    } else {
      it.x = -1;
      it.y = -1;
      allOk = false;
    }
  }
  return allOk;
}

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
  const bAc = bDef.bus_ac || { negPress: 0, busAcBonus: 1.0 };
  const bO2 = bDef.bus_o2 || { o2Bus: 0, o2Stab: 1.0 };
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
  const us = bySlot.ultrasound || VEH_ITEMS.ultrasound.tiers.none;
  const vnt = bySlot.vent || VEH_ITEMS.vent.tiers.none;
  const tri = bySlot.triage || { triSpd: 1.0 };
  const airw = bySlot.airway || VEH_ITEMS.airway.tiers.none;
  const luc = bySlot.lucas || VEH_ITEMS.lucas.tiers.none;
  const ist = bySlot.istat || VEH_ITEMS.istat.tiers.none;
  const bld = bySlot.bloodwarmer || VEH_ITEMS.bloodwarmer.tiers.none;
  const wrm = bySlot.warmth || { warmthLv: 1, warmStab: 1.0, warmSpd: 1.0 };
  const trm = bySlot.trauma || { traumaSpd: 1.0, traumaStab: 1.0, traumaTac: 0 };
  const cpap = bySlot.cpap || VEH_ITEMS.cpap.tiers.none;
  const spn = bySlot.spine || { spineVac: 0, spineLoad: 1.0, spineStab: 1.0, bedSlowMult: 1.0 };
  const spc = bySlot.specid || { identMult: 1.0, standoffSpec: 0 };
  const lfb = bySlot.liftbag || { liftMult: 1.0, liftAuto: 0 };
  const rpk = bySlot.ropekit || { ropeMult: 1.0, ropeElec: 0 };
  const rtf = bySlot.rtfkit || VEH_ITEMS.rtfkit.tiers.none;
  const mst = bySlot.mistpack || VEH_ITEMS.mistpack.tiers.none;
  const wtk = bySlot.watertank_kit || { tankBonus: 1.0, ldh: 0 };
  const prx = bySlot.proxsuit || { heatRes: 1.0 };
  const mon = bySlot.monitor || VEH_ITEMS.monitor.tiers.none;
  const clr = bySlot.cooler || VEH_ITEMS.cooler.tiers.none;
  const bty = bySlot.bloodtype || VEH_ITEMS.bloodtype.tiers.none;
  const flw = bySlot.fluidwarmer || VEH_ITEMS.fluidwarmer.tiers.none;
  const cbx = bySlot.ctrlbox || VEH_ITEMS.ctrlbox.tiers.none;
  const aed = bySlot.aedkit || VEH_ITEMS.aedkit.tiers.none;
  const iv = bySlot.ivkit || { ivSpd: 1.0, ivStab: 1.0 };
  const aux = bySlot.auxgen || VEH_ITEMS.auxgen.tiers.none;
  const pgen = bySlot.portgen || VEH_ITEMS.portgen.tiers.none;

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
  const emsSpd = +(
    (mon.emsSpd || 1) *
    (aed.emsSpd || 1) *
    (iv.ivSpd || 1) *
    (us.usSpd || 1) *
    (vnt.ventSpd || 1) *
    (mt.tentMult || 1) *
    (tri.triSpd || 1) *
    (airw.airwaySpd || 1) *
    (luc.lucasOn ? 1.2 : 1) *
    (bld.bloodOn ? 1.25 : 1) *
    (bAc.busAcBonus || 1) *
    (bO2.o2Bus ? 1.12 : 1) *
    (wrm.warmSpd || 1) *
    (trm.traumaSpd || 1) *
    (cpap.cpapSpd || 1) *
    (clr.coolerSpd || 1) *
    (bty.btSpd || 1) *
    (flw.fwSpd || 1) *
    (cbx.cbSpd || 1)
  ).toFixed(3);
  const emsStab = +(
    (mon.emsStab || 1) *
    (aed.emsStab || 1) *
    (iv.ivStab || 1) *
    (us.usStab || 1) *
    (vnt.ventStab || 1) *
    (mt.negPress ? 0.88 : 1) *
    (bAc.negPress ? 0.84 : 1) *
    (bO2.o2Stab || 1) *
    (airw.airwayStab || 1) *
    (luc.lucasOn ? 0.78 : 1) *
    (ist.istatOn ? 0.78 : 1) *
    (bld.bloodOn ? 0.7 : 1) *
    (wrm.warmStab || 1) *
    (trm.traumaStab || 1) *
    (cpap.cpapStab || 1) *
    (spn.spineStab || 1) *
    (clr.coolerStab || 1) *
    (bty.btStab || 1) *
    (flw.fwStab || 1) *
    (cbx.cbStab || 1)
  ).toFixed(3);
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
    pumpMult: pm.pumpMult || 1.0,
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
    heatedDecon: cfg.body.decon_sys === 'heated_tent' ? 1 : 0,
    hazSpd: hzs.hazSpd || 1.0,
    hazFire: hzs.hazFire || 0,
    hazFat: hzs.hazFat || 1.0,
    detMult: Math.max(det.detMult || 1.0, d75.detMult || 1.0),
    identMult: spc.identMult || 1.0,
    standoffSpec: spc.standoffSpec || 0,
    specIdTier: bySlot.specid ? cfg.items.find((x) => x.slot === 'specid').tier : 'tube',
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
    cleanSaw: saw.clean || 0,
    saberMult: sab.saber || 1,
    winchMult: wn.winchMult || 1.0,
    airMult: scba.air || 1,
    fatMult: +((scba.fat || 1) * (hzs.hazFat || 1)).toFixed(3),
    scbaTele: scba.tele || 0 || cmdP.teleBoard || 0,
    scbaLed: scba.tele || 0, // 背架上的氣量燈：只看背架本身
    ticLv: cls.itemKeys.includes('tic') ? tic.lv : 1,
    srchMult: srchCombined,
    droneTier: bySlot.drone ? cfg.items.find((x) => x.slot === 'drone').tier : 'none',
    k9Turn: k9.k9Turn || 1.0,
    shorMult: shr.shorMult || 1.0,
    liftMult: lfb.liftMult || 1.0,
    liftAuto: lfb.liftAuto || 0,
    ropeMult: rpk.ropeMult || 1.0,
    ropeElec: rpk.ropeElec || 0,
    rtfArmor: rtf.rtfArmor || 0,
    mistPow: mst.mistPow || 0,
    // 71 / 搜 空壓機與 RIT
    compTier: cls.bodyKeys.includes('comp') ? cfg.body.comp : null,
    airRefillTime: cm.airTime || 3.0,
    fwdAirRefillTime: cm.fwdAirTime || 4.0,
    airFatBonus: cm.airFatBonus || 0,
    ritSpd: rit.ritSpd || 1.0,
    ritAir: rit.ritAir || 0.7,
    ritHp: rit.ritHp || 0.5,
    // 91 / 95 / 99 救護與醫療
    stretcherTier: cls.bodyKeys.includes('stretcher') ? cfg.body.stretcher : null,
    busLift: cfg.body.bus_lift === 'hyd_lift' ? 1 : 0,
    o2Bus: bO2.o2Bus || 0,
    loadMult: +((stB.loadMult || 1) * (bLift.loadMult || 1) * (spn.spineLoad || 1)).toFixed(3),
    handoverMult: +((stB.handoverMult || 1) * (bLift.handoverMult || 1)).toFixed(3),
    rehabBonus: +((stB.rehabBonus || 1) * (bLift.rehabBonus || 1)).toFixed(3),
    stairMult: +((stC.stairMult || 1) * (bLift.stairMult || 1)).toFixed(3),
    spineVac: spn.spineVac || 0,
    bedSlowMult: spn.bedSlowMult || 1.0,
    airwaySpd: airw.airwaySpd || 1.0,
    airwayStab: airw.airwayStab || 1.0,
    lucasOn: luc.lucasOn || 0,
    istatOn: ist.istatOn || 0,
    bloodOn: bld.bloodOn || 0,
    monitorTier: bySlot.monitor ? cfg.items.find((x) => x.slot === 'monitor').tier : 'none',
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
    tentTier: cls.bodyKeys.includes('medtent') ? cfg.body.medtent : null,
    tentMult: mt.tentMult || 1.0,
    negPress: mt.negPress || 0 || bAc.negPress || 0,
    triSpd: tri.triSpd || 1.0,
    emsSpd,
    emsStab,
    // 75 / 艇 / 履 純升級專屬
    fanTier: cls.bodyKeys.includes('fan75') ? cfg.body.fan75 : null,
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
    hasAuxGen: aux.pGen > 0 || pgen.pGen > 0 ? 1 : 0,
  };
}

// 計算組態之載重、供電／耗電、網格合法性、前置條件、價值與戰略／戰術效能
function vehEval(code, cfg) {
  const cls = VEH_CLASSES[code];
  if (!cls || !cfg) return null;
  const ch = cls.chassis[cfg.body.chassis] || cls.chassis[1];
  const lay = vehEvalLayout(cls, cfg, ch);
  const maxWeight = ch.maxW;
  const maxPower = +(ch.maxP + lay.genPower).toFixed(2);
  const effPower = +(lay.rawPower * (1 - (ch.pSave || 0))).toFixed(2);
  const overWeight = !cls.noChassis && lay.weight > maxWeight + 1e-6;
  const overPower = !cls.noChassis && effPower > maxPower + 1e-6;
  const errors = lay.reqErrors.slice();
  if (overWeight) errors.push('載重超載 +' + (lay.weight - maxWeight) + ' kg（須升級底盤或減輕裝備）');
  if (overPower)
    errors.push('電力超載 +' + (effPower - maxPower).toFixed(1) + ' kW（須升級底盤／智慧配電盤或加裝外掛發電機）');
  if (lay.unplaced.length)
    errors.push('器材櫃空間不足，尚有 ' + lay.unplaced.map((k) => VEH_ITEMS[k].label).join('、') + ' 未放入網格');
  if (lay.outOfBounds.length)
    errors.push('裝備超出器材櫃邊界：' + lay.outOfBounds.map((k) => VEH_ITEMS[k].label).join('、'));
  if (lay.overlaps.length) errors.push('器材櫃格位重疊衝突：' + lay.overlaps.map((k) => VEH_ITEMS[k].label).join('、'));
  const stats = vehEvalStats(code, cls, cfg, ch, lay.bDef, lay.bySlot);
  return {
    code,
    weight: lay.weight,
    maxWeight,
    overWeight,
    rawPower: +lay.rawPower.toFixed(2),
    effPower,
    basePower: ch.maxP,
    genPower: +lay.genPower.toFixed(2),
    maxPower,
    overPower,
    pSave: ch.pSave || 0,
    usedSlots: lay.usedSlots,
    totalSlots: cls.noGrid ? 0 : lay.grid.length * (lay.grid[0] ? lay.grid[0].length : 0),
    gridW: lay.grid[0] ? lay.grid[0].length : 0,
    gridH: lay.grid.length,
    grid: lay.grid,
    overlaps: lay.overlaps,
    outOfBounds: lay.outOfBounds,
    unplaced: lay.unplaced,
    noGrid: !!cls.noGrid,
    noChassis: !!cls.noChassis,
    valid: !errors.length,
    errors,
    value: lay.value,
    stats,
  };
}

// 計算從 fromCfg 改裝至 toCfg 的淨費用（拆舊件折抵 60%，不退現金但可抵扣新件）
function vehDiffCost(code, fromCfg, toCfg) {
  const cls = VEH_CLASSES[code];
  if (!cls) return 0;
  let add = 0,
    credit = 0;
  const ch0 = (cls.chassis[fromCfg.body.chassis] || cls.chassis[1]).cost;
  const ch1 = (cls.chassis[toCfg.body.chassis] || cls.chassis[1]).cost;
  if (ch1 > ch0) add += ch1 - ch0;
  else if (ch0 > ch1) credit += (ch0 - ch1) * 0.6;
  for (const bk of cls.bodyKeys) {
    const c0 = (VEH_BODY[bk].tiers[fromCfg.body[bk]] || { cost: 0 }).cost;
    const c1 = (VEH_BODY[bk].tiers[toCfg.body[bk]] || { cost: 0 }).cost;
    if (c1 > c0) add += c1 - c0;
    else if (c0 > c1) credit += (c0 - c1) * 0.6;
  }
  for (const sk of cls.itemKeys) {
    const i0 = fromCfg.items.find((x) => x.slot === sk),
      i1 = toCfg.items.find((x) => x.slot === sk);
    const c0 = (VEH_ITEMS[sk].tiers[i0 ? i0.tier : 'none'] || { cost: 0 }).cost;
    const c1 = (VEH_ITEMS[sk].tiers[i1 ? i1.tier : 'none'] || { cost: 0 }).cost;
    if (c1 > c0) add += c1 - c0;
    else if (c0 > c1) credit += (c0 - c1) * 0.6;
  }
  return Math.max(0, Math.round(add - credit));
}

function vehSameCfg(a, b) {
  if (!a || !b) return false;
  if (a.body.chassis !== b.body.chassis) return false;
  const bKeys = new Set(Object.keys(a.body).concat(Object.keys(b.body)));
  for (const bk of bKeys) if (a.body[bk] !== b.body[bk]) return false;
  if (a.items.length !== b.items.length) return false;
  for (const it of a.items) {
    const m = b.items.find((x) => x.slot === it.slot);
    if (!m || m.tier !== it.tier || m.x !== it.x || m.y !== it.y || !!m.rot !== !!it.rot) return false;
  }
  return true;
}

// ===== 車種範本持久化 =====
let VEH_STORE = (() => {
  const def = { templates: {}, autoApply: {} };
  for (const code of VEH_CLASS_CODES) {
    def.templates[code] = vehFactoryCfg(code, false);
    def.autoApply[code] = true;
  }
  try {
    const raw = localStorage.getItem(VEH_TPL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const code of VEH_CLASS_CODES) {
        if (parsed.templates && parsed.templates[code])
          def.templates[code] = vehNormalizeCfg(code, parsed.templates[code]);
        if (parsed.autoApply && parsed.autoApply[code] !== undefined) def.autoApply[code] = !!parsed.autoApply[code];
      }
    }
  } catch {}
  return def;
})();

function vehSaveStore() {
  try {
    localStorage.setItem(VEH_TPL_KEY, JSON.stringify(VEH_STORE));
  } catch {}
}

function vehGetTemplate(code) {
  if (!vehSupports(code)) return null;
  if (!VEH_STORE.templates[code]) VEH_STORE.templates[code] = vehFactoryCfg(code, false);
  return vehCloneCfg(VEH_STORE.templates[code]);
}

function vehSetTemplate(code, cfg) {
  if (!vehSupports(code)) return false;
  const ev = vehEval(code, cfg);
  if (!ev || !ev.valid) return false;
  VEH_STORE.templates[code] = vehCloneCfg(cfg);
  vehSaveStore();
  return true;
}

function vehApplyToUnit(u, cfg) {
  if (!u || !vehSupports(u.code)) return false;
  const norm = vehNormalizeCfg(u.code, cfg);
  const ev = vehEval(u.code, norm);
  if (!ev || !ev.valid) return false;
  u.cfg = norm;
  u.vstats = ev.stats;
  u.cafs = ev.stats.cafs ? 1 : 0;
  u.foamSys = ev.stats.foamSys ? 1 : 0;
  u._eq = null;
  return true;
}

function vehInitUnit(u, useTpl, forceCafs) {
  if (!u || !vehSupports(u.code)) return;
  let cfg = null;
  if (useTpl && VEH_STORE.autoApply[u.code]) cfg = vehGetTemplate(u.code);
  if (!cfg) cfg = vehFactoryCfg(u.code, !!forceCafs);
  if (forceCafs) {
    if (VEH_CLASSES[u.code].bodyKeys.includes('pump')) cfg.body.pump = 'elec_ctrl';
    if (VEH_CLASSES[u.code].bodyKeys.includes('foam')) cfg.body.foam = 'cafs';
    if (VEH_CLASSES[u.code].bodyKeys.includes('foam57')) cfg.body.foam57 = 'cafs';
    const ev = vehEval(u.code, cfg);
    if (ev && (ev.overWeight || ev.overPower) && !VEH_CLASSES[u.code].noChassis)
      cfg.body.chassis = Math.min(3, Math.max(2, cfg.body.chassis));
  }
  vehApplyToUnit(u, cfg);
}

function vehSummaryTags(u) {
  if (!u || !u.cfg || !vehSupports(u.code)) return [];
  const c = u.cfg,
    cls = VEH_CLASSES[u.code],
    out = [];
  if (!cls.noChassis) out.push(cls.chassis[c.body.chassis].short);
  for (const bk of cls.bodyKeys) {
    const grp = VEH_BODY[bk],
      tk = c.body[bk];
    if (!grp || !tk) continue;
    if (
      ['none', 'analog', 'std', 'afff', 'alum2', 'manual', 'rc', 'fivegas', 'cyl'].includes(tk) &&
      bk !== 'boatprop' &&
      bk !== 'robomod' &&
      bk !== 'robonoz'
    )
      continue;
    if (bk === 'pump' && tk === 'mech') continue;
    const t = grp.tiers[tk];
    if (t) out.push(t.short);
  }
  for (const it of c.items) {
    const t = VEH_ITEMS[it.slot] && VEH_ITEMS[it.slot].tiers[it.tier];
    if (t && it.tier !== 'none') out.push(t.short);
  }
  return out;
}

// 計算超出該車種出廠標配的額外選配淨值（避免出廠原配設備與空車基準價重複計價）
function vehExtraValue(code, ev) {
  if (!vehSupports(code) || !ev) return 0;
  const fac = vehFactoryCfg(code, false);
  const fev = fac ? vehEval(code, fac) : null;
  return Math.max(0, ev.value - (fev ? fev.value : 0));
}

// 計算單輛車之帳面總值（空車基準價＋超出出廠標配的選配淨值，供保險理賠計算）
function vehTotalValue(u) {
  if (!u) return 0;
  const base = (CODE[u.code] && CODE[u.code].c) || 0;
  if (!vehSupports(u.code) || !u.cfg) return base;
  const ev = vehEval(u.code, u.cfg);
  return base + vehExtraValue(u.code, ev);
}
