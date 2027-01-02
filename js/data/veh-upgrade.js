// 局本部全車系客製化改裝引擎：2D 器材櫃網格配置、售價與範本持久化（數值推算在 veh-stats.js）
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
  if (!cls || !f || !raw || !raw.body) return f;
  /** @type {{ body: any, items: any[] }} */
  const out = { body: Object.assign({}, f.body), items: [] };
  const maxCh = cls.noChassis ? 1 : 3;
  const ch = raw.body.chassis | 0;
  const old = raw.body.chassis === 0 && !cls.noChassis; // Lv.0 老車
  out.body.chassis = old ? 0 : ch >= 1 && ch <= maxCh ? ch : 1;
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
  const c = vehCloneCfg(cfg);
  c.body.chassis = Math.max(1, c.body.chassis | 0); // 範本用來買新車，不會是老車
  const ev = vehEval(code, c);
  if (!ev || !ev.valid) return false;
  VEH_STORE.templates[code] = c;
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
  if (!cfg) return;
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

/** 各種配備算過的帳面總值 @type {Map<string, number>} */
const VEH_VALUE = new Map();
// 計算單輛車之帳面總值（空車基準價＋超出出廠標配的選配淨值，供保險理賠計算）
function vehTotalValue(u) {
  if (!u) return 0;
  const base = (CODE[u.code] && CODE[u.code].c) || 0;
  if (!vehSupports(u.code) || !u.cfg) return base;
  // 每天的維護費與財主科頁面會逐車重算，同樣配備的車只算一次
  const key = u.code + JSON.stringify(u.cfg);
  let v = VEH_VALUE.get(key);
  if (v === undefined) {
    if (VEH_VALUE.size > 400) VEH_VALUE.clear();
    VEH_VALUE.set(key, (v = base + vehExtraValue(u.code, vehEval(u.code, u.cfg))));
  }
  return v;
}
