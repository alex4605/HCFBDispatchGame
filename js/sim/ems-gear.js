// 救護器材對症：每件器材只在用得上的病情才有效果（不看案件代號，看現場判讀後的病情標籤）
// - 對症：處置變快、評核加分；關鍵器材缺件（只有危急個案才算）：處置變慢、評核扣分；用不上的病情完全沒有影響
// - 同案多件器材的效果相加（不相乘），所以不需要上限；到場各車的器材合併計算，可以加派有裝配的救護車補上
// - 速度倍率 = 1 + 總和（總和為負時 1 ÷ (1 − 總和)）；戰術畫面傷患惡化速度為其倒數
// 新增器材只要在這裡加規則，改裝畫面說明、案件面板、評核理由都由同一張表產生。不使用亂數
'use strict';

/**
 * @typedef {{ slot: string, on: string, tags: string[], fx: Record<string, number> }} EmsGearRule
 * 同一格器材有多條規則時，取第一條符合病情的（關鍵用途寫前面）；沒寫到的等級視為 0（堪用）
 */
/** @type {EmsGearRule[]} */
const EMS_GEAR_RULES = [
  {
    slot: 'monitor',
    on: '心律不整、心搏過緩（同步電擊／體外節律）',
    tags: ['avbHigh', 'arrhythmia', 'wct', 'preex', 'svt', 'brady'],
    fx: { none: -0.35, aed12: -0.15, portable: 0.5 },
  },
  { slot: 'monitor', on: 'OHCA', tags: ['ohca'], fx: { none: -0.5, portable: 0.35 } },
  {
    slot: 'monitor',
    on: '心肌梗塞、休克、高血鉀、昏厥',
    tags: ['acs', 'shock', 'hyperk', 'pe', 'syncope'],
    fx: { none: -0.35, portable: 0.3 },
  },
  {
    slot: 'ivkit',
    on: '休克、大出血、敗血症、燒燙傷',
    tags: ['shock', 'hemorrhage', 'medBleed', 'crush', 'traumaArrest', 'sepsis', 'burn'],
    fx: { ivio: 0.3, ivio_bag: 0.6 },
  },
  {
    slot: 'ivkit',
    on: 'OHCA、過敏性休克、抽搐、低血糖、熱傷害',
    tags: ['ohca', 'anaphylaxis', 'seizure', 'hypogly', 'heat', 'heatstroke'],
    fx: { ivio: 0.2, ivio_bag: 0.2 },
  },
  {
    slot: 'airway',
    on: '呼吸道阻塞、需插管、OHCA、吸入性傷害',
    tags: ['airway', 'rsi', 'ohca', 'toxInhal', 'anaphylaxis'],
    fx: { none: -0.35, video: 0.4 },
  },
  {
    slot: 'cpap',
    on: '急性肺水腫',
    tags: ['pulmEdema'],
    fx: { none: -0.3, cpap_hfnc: 0.7 },
  },
  {
    slot: 'cpap',
    on: '氣喘、肺炎、吸入性傷害、減壓症',
    tags: ['asthma', 'pneumonia', 'toxInhal', 'dcs'],
    fx: { cpap_hfnc: 0.4 },
  },
  {
    slot: 'vent',
    on: '需插管、呼吸麻痺',
    tags: ['rsi', 'snNeuro', 'opPest'],
    fx: { none: -0.15, cmv: 0.3, multi: 0.5 },
  },
  {
    slot: 'vent',
    on: 'OHCA、肺水腫、肺炎',
    tags: ['ohca', 'pulmEdema', 'pneumonia'],
    fx: { cmv: 0.15, multi: 0.25 },
  },
  { slot: 'lucas', on: 'OHCA', tags: ['ohca'], fx: { lucas: 0.4 } },
  {
    slot: 'trauma',
    on: '大出血、胸部穿刺傷、氣胸',
    tags: ['hemorrhage', 'chest', 'chestShock', 'openFx', 'traumaArrest'],
    fx: { std: -0.15, tactical: 0.5 },
  },
  {
    slot: 'trauma',
    on: '骨折、燒燙傷、一般外傷',
    tags: ['traumaMajor', 'fracture', 'burn', 'minorTrauma'],
    fx: { tactical: 0.1 },
  },
  {
    slot: 'spine',
    on: '重大創傷、骨折',
    tags: ['traumaMajor', 'fracture', 'fractureMajor', 'crush'],
    fx: { vacuum: 0.3 },
  },
  { slot: 'warmth', on: '失溫', tags: ['hypotherm'], fx: { foil: 0.3, foil_lamp: 0.6 } },
  {
    slot: 'warmth',
    on: '休克、重大創傷、燒燙傷、新生兒',
    tags: ['shock', 'traumaMajor', 'hemorrhage', 'burn', 'crush', 'ob'],
    fx: { foil: 0.1, foil_lamp: 0.25 },
  },
  {
    slot: 'ultrasound',
    on: '內出血、氣胸、主動脈急症、休克、OHCA',
    tags: [
      'hemorrhage',
      'medBleed',
      'chest',
      'chestShock',
      'aortic',
      'traumaMajor',
      'pe',
      'shock',
      'pulmEdema',
      'ohca',
    ],
    fx: { tablet: 0.2, handheld: 0.3 },
  },
  {
    slot: 'istat',
    on: '高血鉀、壓砸傷、敗血症、代謝急症',
    tags: ['crush', 'hyperk', 'sepsis', 'hhs', 'adrenal', 'thyroid', 'altered'],
    fx: { istat: 0.35 },
  },
  {
    slot: 'bloodwarmer',
    on: '大出血',
    tags: ['hemorrhage', 'medBleed', 'pph'],
    fx: { wholeblood: 0.8 },
  },
  {
    slot: 'fluidwarmer',
    on: '大出血、重大創傷、失溫',
    tags: ['hemorrhage', 'medBleed', 'traumaMajor', 'hypotherm'],
    fx: { warmer39: 0.15 },
  },
  { slot: 'aedkit', on: 'OHCA', tags: ['ohca'], fx: { aed: 0.15 } },
  // 車體設備：大量傷病患
  { slot: 'bus_o2', on: '吸入性傷害、肺炎', tags: ['toxInhal', 'pneumonia'], fx: { manifold: 0.3 } },
  { slot: 'bus_ac', on: '傳染病、大量傷病患', tags: ['infx', 'mci'], fx: { neg_iso: 0.2 } },
  { slot: 'medtent', on: '大量傷病患', tags: ['mci'], fx: { tent: 0.22, neg_tent: 0.45 } },
];

/** 車體設備（不佔器材格）也算器材的欄位 */
const EMS_GEAR_BODY = ['bus_ac', 'bus_o2', 'medtent'];

/** 一輛車的器材清單 { 器材格: 等級 }；vehEval 算好放在 vstats.kit */
function emsGearKitOf(cfg) {
  /** @type {Record<string, string>} */
  const kit = {};
  for (const it of cfg.items || []) kit[it.slot] = it.tier;
  for (const b of EMS_GEAR_BODY) if (cfg.body && cfg.body[b]) kit[b] = cfg.body[b];
  return kit;
}

const emsGearName = (slot, tier) => {
  const G = VEH_ITEMS[slot] || VEH_BODY[slot];
  const T = G && G.tiers[tier];
  return T && tier !== 'none' ? T.short || T.n : G ? G.label : slot;
};

/** 這條規則缺件時，補哪個等級有效（最便宜的有效等級） */
const emsGearNeed = (R) => Object.keys(R.fx).find((t) => R.fx[t] > 0) || '';

/**
 * 依病情標籤與到場車輛計算器材效果
 * @param {Set<string>} tags 病情標籤（現場判讀結果）
 * @param {Unit[]} units
 * @param {boolean} crit 危急個案才計缺件
 * @returns {{ sum: number, mult: number, hit: Array<{ slot: string, tier: string, v: number }>, miss: Array<{ slot: string, need: string, v: number }> }}
 */
function emsGearFor(tags, units, crit) {
  const out = {
    sum: 0,
    mult: 1,
    hit: /** @type {Array<{ slot: string, tier: string, v: number }>} */ ([]),
    miss: /** @type {Array<{ slot: string, need: string, v: number }>} */ ([]),
  };
  if (!tags.size) return out;
  const kits = [];
  let med = false;
  for (const u of units) {
    if (!u.vstats || !u.vstats.kit) continue;
    kits.push(u.vstats.kit);
    if (isEmsUnit(u)) med = true;
  }
  if (!kits.length) return out;
  const done = new Set();
  for (const R of EMS_GEAR_RULES) {
    if (done.has(R.slot) || !R.tags.some((t) => tags.has(t))) continue;
    done.add(R.slot);
    let best = -Infinity,
      tier = 'none';
    for (const kit of kits) {
      const t = kit[R.slot] || 'none';
      const v = R.fx[t] || 0;
      if (v > best) {
        best = v;
        tier = t;
      }
    }
    if (best > 0) out.hit.push({ slot: R.slot, tier, v: best });
    else if (best < 0 && crit && med) out.miss.push({ slot: R.slot, need: emsGearNeed(R), v: best });
    else continue;
    out.sum += best;
  }
  out.mult = out.sum >= 0 ? 1 + out.sum : 1 / (1 - out.sum);
  out.hit.sort((a, b) => b.v - a.v);
  out.miss.sort((a, b) => a.v - b.v);
  return out;
}

const emsGearPct = (v) => (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%';

/** 改裝畫面說明：這個等級對哪些病情有效（沒有規則時回空字串） */
function emsGearText(slot, tier) {
  const bits = [];
  for (const R of EMS_GEAR_RULES) {
    const v = R.slot === slot ? R.fx[tier] || 0 : 0;
    if (v) bits.push(R.on + ' ' + emsGearPct(v));
  }
  return bits.length ? '對症處置：' + bits.join('；') : '';
}

/** 救護案件：依現場判讀的病情標籤計算（emsAppliedOrders 呼叫） */
function emsGearCase(inc, readTags, units, lv) {
  const d = KIND[inc.k];
  const tags = d && d.mci ? new Set(readTags).add('mci') : readTags;
  return emsGearFor(tags, units, lv >= 1 || !!inc.pm.ohca);
}

/** 評核用：對症加分（最多 +6）、危急個案缺關鍵器材扣分（每項 -4，最多 -8） */
function emsGearScore(G, factors) {
  let d = 0;
  if (G.hit.length) {
    d += Math.min(6, Math.round(G.hit.reduce((a, h) => a + h.v, 0) * 5));
    factors.push(
      '器材對症：' +
        G.hit
          .slice(0, 3)
          .map((h) => emsGearName(h.slot, h.tier))
          .join('、'),
    );
  }
  if (G.miss.length) {
    d -= Math.min(8, G.miss.length * 4);
    factors.push(
      '危急個案缺關鍵器材：' +
        G.miss
          .slice(0, 2)
          .map((m) => emsGearName(m.slot, m.need))
          .join('、'),
    );
  }
  return d;
}

/** 缺件時，最近一輛待命中、裝有該器材的救護車（給案件面板提示加派） */
function emsGearLender(inc, slot) {
  let bu = null,
    bd = Infinity;
  const ok = EMS_GEAR_RULES.filter((R) => R.slot === slot);
  for (const u of S.units) {
    if (u.st !== 'idle' || !isEmsUnit(u) || !u.vstats || !u.vstats.kit) continue;
    const t = u.vstats.kit[slot] || 'none';
    if (!ok.some((R) => (R.fx[t] || 0) > 0)) continue;
    const d = (u.x - inc.ax) ** 2 + (u.y - inc.ay) ** 2;
    if (d < bd) {
      bd = d;
      bu = u;
    }
  }
  return bu;
}

/** 戰術畫面的傷患沒有個別診斷：依災害型態推定常見傷情 */
const EMS_SCENE_WATER = /^(drown|swift|mob|kayak|flood|diveacc|ship)$/;
const EMS_SCENE_CRUSH = /^(collapse|gasblast|dustexp|crane|scaffold|machine|train|derail|slide)$/;
const EMS_SCENE_MVC = /^(rtc|hiway|pileup|buscrash)$/;
function emsSceneTags(inc) {
  const d = KIND[inc.k] || {};
  const tags = new Set(inc.pm && inc.pm.cc !== undefined ? emsCaseTags(inc).tags : []);
  if (EPA_K(inc.k)) tags.add('toxInhal');
  if (d.cls === '火警') tags.add('toxInhal').add('burn');
  if (EMS_SCENE_WATER.test(inc.k)) tags.add('hypotherm');
  if (EMS_SCENE_CRUSH.test(inc.k)) tags.add('crush').add('hemorrhage');
  if (EMS_SCENE_MVC.test(inc.k)) tags.add('traumaMajor').add('fracture');
  if (d.tac) tags.add('hemorrhage');
  if (d.mci) tags.add('mci');
  return tags;
}

/** 傷患搬運階段（擔架、樓梯椅、尾門升降只在這些階段省時間） */
const EMS_MOVE_PH = /車內照護|搬運|上車|推送|下機/;
/** 搬運倍率：到場救護車中最快的一輛 */
function emsMoveMult(inc) {
  if (!EMS_MOVE_PH.test(inc.phs[inc.ph] || '')) return 1;
  const g = hqGearStats().ems;
  let m = 1;
  for (const u of onScene(inc))
    if (onDuty(u) && isEmsUnit(u) && u.vstats)
      m = Math.max(m, 1 / ((u.vstats.loadMult || 1) * (u.vstats.stairMult || 1)));
  return m / (g.loadMult * g.stairMult);
}
