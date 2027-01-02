// @ts-check
// 預立醫囑適應症：案件標籤對應、器材與醫囑的加成、本案實際套用哪些醫囑
'use strict';
// ═══════════════════════════════════════════════════════════════
// 預立醫囑適應症：病況標籤 → 醫囑（取代關鍵字粗分類，避免「發燒」被當燒燙傷、「血壓」被當壓砸傷）
// 主訴標籤、差分禁忌與初判誤讀見 ems-diagnosis.js
// ═══════════════════════════════════════════════════════════════
/** 病況標籤 → 預立醫囑分科（決定吃哪一項分科加成） */
const EMS_TAG_CAT = {
  acs: 'cardiac',
  brady: 'cardiac',
  svt: 'cardiac',
  arrhythmia: 'cardiac',
  afib: 'cardiac',
  wct: 'cardiac',
  preex: 'cardiac',
  avbHigh: 'cardiac',
  wellens: 'cardiac',
  pe: 'cardiac',
  ccbOd: 'cardiac',
  bbOd: 'cardiac',
  bradykinin: 'resp',
  eps: 'neuro',
  bzd: 'neuro',
  shock: 'cardiac',
  pulmEdema: 'cardiac',
  asthma: 'resp',
  anaphylaxis: 'resp',
  allergy: 'resp',
  airway: 'resp',
  croup: 'resp',
  pneumonia: 'resp',
  toxInhal: 'resp',
  rsi: 'resp',
  traumaMajor: 'trauma',
  fracture: 'trauma',
  fractureMajor: 'trauma',
  hemorrhage: 'trauma',
  medBleed: 'trauma',
  chest: 'trauma',
  chestShock: 'trauma',
  crush: 'trauma',
  burn: 'trauma',
  pain: 'trauma',
  traumaArrest: 'trauma',
  stroke: 'stroke',
  seizure: 'neuro',
  hypogly: 'neuro',
  opioid: 'neuro',
  agitation: 'neuro',
  altered: 'neuro',
  hyperk: 'neuro',
  ohca: 'cardiac',
  shockable: 'cardiac',
  rosc: 'cardiac',
  crit: 'cardiac',
  eclampsia: 'neuro',
  opPest: 'neuro',
  paraquat: 'resp',
  snHemo: 'trauma',
  snNeuro: 'resp',
  heatstroke: 'neuro',
  dcs: 'resp',
  age: 'stroke',
  sympath: 'neuro',
  thyroid: 'cardiac',
  adrenal: 'cardiac',
  hhs: 'neuro',
  withdrawal: 'neuro',
  infx: 'resp',
  mening: 'resp',
  icp: 'neuro',
  openFx: 'trauma',
  pph: 'trauma',
  htn: 'cardiac',
  refractoryVf: 'cardiac',
  ecprCand: 'cardiac',
  stemi: 'cardiac',
  unstTachy: 'cardiac',
  asthmaSev: 'resp',
  cellTox: 'resp',
  longHold: 'trauma',
};

/**
 * 預立醫囑適應症：tags 任一符合才給；minLv 為最低病況等級；bls 為中級救護技術員即可執行（其餘須 EMT-P）
 * @type {Record<string, { tags: string[], minLv?: number, bls?: boolean }>}
 */
const EMS_ORDER_IND = {
  epi_ohca: { tags: ['ohca'] },
  amio_arr: { tags: ['shockable'] },
  manual_defib: { tags: ['shockable'] },
  ecpr: { tags: ['ecprCand'] },
  norepi: { tags: ['rosc', 'sepsis'], minLv: 1 },
  vent_train: { tags: ['ohca', 'rsi'] },
  rocuronium: { tags: ['rsi'], minLv: 1 },
  stemi_read: { tags: ['acs'] },
  aspirin_po: { tags: ['acs'] },
  ntg_sl: { tags: ['acs', 'pulmEdema'] },
  prasugrel: { tags: ['stemi'], minLv: 1 },
  atropine_iv: { tags: ['brady', 'opPest'] },
  adenosine_iv: { tags: ['svt'] },
  sync_cardio: { tags: ['unstTachy'], minLv: 1 },
  tcp: { tags: ['brady'], minLv: 1 },
  magnesium_sulfate: { tags: ['asthmaSev', 'eclampsia'] },
  rush_pocus: { tags: ['shock'], minLv: 1 },
  combivent: { tags: ['asthma', 'pneumonia'], bls: true },
  epi_im: { tags: ['anaphylaxis'] },
  dexamethasone: { tags: ['asthma', 'anaphylaxis', 'allergy', 'croup', 'adrenal'] },
  cpap_bipap: { tags: ['pulmEdema', 'pneumonia'] },
  hfnc: { tags: ['pulmEdema', 'pneumonia', 'toxInhal'] },
  blue_pocus: { tags: ['pulmEdema', 'pneumonia', 'chest'] },
  efast: { tags: ['traumaMajor', 'chest'] },
  txa: { tags: ['hemorrhage', 'traumaArrest'], minLv: 1 },
  needle_decomp: { tags: ['chest', 'traumaArrest'], minLv: 1 },
  finger_decomp: { tags: ['chestShock', 'traumaArrest'], minLv: 1 },
  ltowb: { tags: ['hemorrhage', 'medBleed', 'traumaArrest'], minLv: 1 },
  calcium_gluconate: { tags: ['hyperk', 'ccbOd', 'bbOd'] },
  ri_d50w: { tags: ['hyperk', 'ccbOd', 'bbOd'] },
  tramadol: { tags: ['fracture', 'pain'] },
  ketamine: { tags: ['fractureMajor', 'traumaMajor', 'burn', 'crush'], minLv: 1 },
  pfc_care: { tags: ['longHold'], minLv: 1 },
  acetaminophen: { tags: ['fever', 'pain', 'burn'] },
  d50w_gluc: { tags: ['hypogly', 'altered'], bls: true },
  naloxone: { tags: ['opioid'] },
  midazolam: { tags: ['seizure', 'agitation'] },
  haloperidol: { tags: ['agitation'] },
  alteplase: { tags: ['stroke'], minLv: 1 },
  metoclopramide: { tags: ['gi'] },
  needle_cric: { tags: ['airway'], minLv: 1 },
  surgical_cric: { tags: ['airway'], minLv: 1 },
  reboa: { tags: ['hemorrhage', 'traumaArrest'], minLv: 1 },
  drone_aed: { tags: ['ohca'], bls: true },
  ondansetron: { tags: ['gi'] },
  hts: { tags: ['icp'], minLv: 1 },
  fentanyl: { tags: ['fracture', 'fractureMajor', 'traumaMajor', 'burn', 'crush'] },
  ceftriaxone: { tags: ['sepsis', 'mening'], minLv: 1 },
  cefazolin: { tags: ['openFx'] },
  prehosp_md: { tags: ['crit'] },
  oxytocin: { tags: ['pph'] },
  sodium_bicarb: { tags: ['hyperk', 'crush'], minLv: 1 },
  push_epi: { tags: ['shock', 'rosc'], minLv: 1 },
  glucagon: { tags: ['bbOd', 'hypogly'] },
  hydroxocobalamin: { tags: ['cellTox'], minLv: 1 },
  nicardipine: { tags: ['htn', 'aortic'], minLv: 1 },
  labetalol: { tags: ['htn', 'eclampsia', 'aortic'], minLv: 1 },
  dsed: { tags: ['refractoryVf'] },
  intub: { tags: ['ohca'] },
  ecpr_alert: { tags: ['ecprCand'] },
};

/** 線上醫療指導：每項請示醫師造成的處置效率損失（現場等醫師回電） */
const EMS_OLMC_SLOW = 0.03;
/** 線上醫療指導：能力不足（低於建議門檻）時，醫師把關讓失誤率降為幾成 */
const EMS_OLMC_ERR = 0.35;
/** 單案預立醫囑處置加成上限、系統訓練加成上限與 ROSC 加成上限 */
const EMS_ORDER_SPD_CAP = 0.25;
const EMS_SYS_SPD_CAP = 0.15;
const EMS_ROSC_CAP = 0.2;

/** 無 MED 診斷時的保守分類（整詞比對，不用「燒／壓／傷」單字，避免誤判） */
/** @type {Array<[RegExp, string]>} */
const EMS_TAG_FALLBACK = [
  [/心肌梗塞|胸痛|冠心症/, 'acs'],
  [/中風|偏癱|口齒不清/, 'stroke'],
  [/氣喘|哮喘/, 'asthma'],
  [/過敏性休克|蜂螫/, 'anaphylaxis'],
  [/肺水腫/, 'pulmEdema'],
  [/異物梗塞|噎/, 'airway'],
  [/癲癇|抽搐/, 'seizure'],
  [/低血糖/, 'hypogly'],
  [/藥物過量|鴉片/, 'opioid'],
  [/燒燙傷|燙傷|燒傷/, 'burn'],
  [/骨折/, 'fracture'],
  [/壓砸|重物壓/, 'crush'],
  [/大出血|出血性休克/, 'hemorrhage'],
  [/氣胸/, 'chest'],
  [/敗血/, 'sepsis'],
  [/發燒|高燒|發熱/, 'fever'],
  [/嘔吐|腹痛|腸胃/, 'gi'],
  [/躁動|精神|情緒激動/, 'agitation'],
  [/一氧化碳|硫化氫|中毒/, 'toxInhal'],
];

/** 由生命徵象與現場狀況推得的標籤：不因誤讀病名而看不見 */
const EMS_PHYS_TAGS = ['unstTachy', 'asthmaSev', 'cellTox', 'longHold'];

/** 不穩定頻脈、重度氣喘、細胞窒息性毒氣、長時間受困 @param {any} inc @param {Set<string>} tags @param {string} txt */
function emsPhysTags(inc, tags, txt) {
  const pm = inc.pm,
    Kd = KIND[inc.k] || {};
  const vs = pm.vs2 || pm.vs1 || (pm.cc !== undefined ? MED[pm.cc] : null) || {};
  // 預激合併心房顫動隨時會變成 VF，一律視為不穩定
  if (
    tags.has('preex') ||
    ((tags.has('arrhythmia') || tags.has('svt')) && !tags.has('burn') && (tags.has('shock') || emsCaseSbp(inc) < 90))
  )
    tags.add('unstTachy');
  if (tags.has('asthma') && vs.sp && vs.sp < 92) tags.add('asthmaSev');
  if (tags.has('toxInhal') && (Kd.fire || /濃煙|氰|硫化氫/.test(txt))) tags.add('cellTox');
  if (tags.has('crush') || ((tags.has('traumaMajor') || tags.has('burn')) && Kd.trap && (pm.lvl || 0) >= 2))
    tags.add('longHold');
}

/** 依 MED 診斷與 OHCA 狀態推定病況等級與標籤（零 rng() 呼叫） */
function emsCaseTags(inc) {
  /** @type {Set<string>} */
  const tags = new Set();
  if (!inc || !inc.pm) return { lv: 0, tags, dead: false };
  const pm = inc.pm;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const Kd = KIND[inc.k];
  const dead = !!(pm.dead || (M && M.dead && /明顯死亡/.test(M.imp || '')) || inc.k === 'doa' || inc.k === 'doacrime');
  let lv = M ? M.lv || 0 : (Kd && Kd.lv) || 0;
  if (pm.als && lv < 1) lv = 1;
  if (dead) return { lv: 0, tags, dead: true };
  if (pm.ohca) {
    lv = 2;
    tags.add('ohca');
    if (pm.ohcaShockable) tags.add('shockable');
    if (pm.ohcaRosc) tags.add('rosc');
    // 頑固性 VF：電擊 3 次以上仍未恢復；ECPR 候選：依救活度分級（ems-ohca.js）
    if (pm.ohcaShockable && (pm.ohcaShocks || 0) >= 3 && !pm.ohcaRosc) tags.add('refractoryVf');
    if (!pm.ohcaRosc && emsOhcaEcprCand(inc)) tags.add('ecprCand');
    if (inc.k === 'traumaohca' || (M && /創傷/.test(M.imp || ''))) tags.add('traumaArrest');
    for (const t of emsOhcaCauseTags(inc)) tags.add(t);
  } else if (M && EMS_MED_TAGS[M.imp]) {
    for (const t of EMS_MED_TAGS[M.imp]) tags.add(t);
  } else {
    const txt = (M ? M.n + ' ' + M.imp : '') + ' ' + (inc.nm || '') + ' ' + (Kd ? Kd.n || '' : '');
    for (const [re, t] of EMS_TAG_FALLBACK) if (re.test(txt)) tags.add(t);
  }
  if (!pm.ohca) emsPhysTags(inc, tags, (M ? M.n + ' ' + M.imp : '') + ' ' + (inc.nm || ''));
  if (lv >= 1 || isEmsCritical(inc)) tags.add('crit');
  return { lv, tags, dead };
}

/** 現場是否有可執行預立醫囑的 EMT-P（鳳凰義消補位之三人編組不算，車上並無高級救護技術員） */
function emsCaseHasParamedic(units) {
  return units.some((u) => isEmsUnit(u) && u.tp && !u.volEms && u.st !== 'idle');
}

/** 單一醫囑節點對本案的加成：取符合標籤所屬分科之最大分科加成，否則退回節點 spd */
function emsOrderGain(n, matched) {
  const b = n.bonus || {};
  let g = 0;
  for (const t of matched) {
    const c = EMS_TAG_CAT[t];
    if (c && b[c]) g = Math.max(g, b[c]);
  }
  if (!g) g = b.spd || 0.02;
  return g;
}

/** 依救護案件病況、現場硬體與 EMT-P 計算本案實際生效的預立醫囑、缺件清單與處置倍率（零 rng() 呼叫） */
function emsAppliedOrders(inc, unitsOpt) {
  const empty = {
    orders: [],
    ids: [],
    missingEquip: [],
    noMedic: [],
    mult: 1,
    rosc: 0,
    qual: 0,
    sysRaw: 0,
    ordRaw: 0,
    tags: /** @type {string[]} */ ([]),
    lv: 0,
    held: [],
    ciGiven: [],
    misHeld: [],
    missed: [],
    read: { dx: '', read: '', mis: false, rev: false, need: [], src: '' },
    peds: false,
    gear: { sum: 0, mult: 1, hit: [], miss: [] },
  };
  if (!inc || !inc.pm) return empty;
  const units = Array.isArray(unitsOpt) ? unitsOpt : onScene(inc);
  const ct = emsCaseTags(inc);
  if (ct.dead) return Object.assign({}, empty, { lv: 0 });
  const unlocked = emsProtoEnsure().unlocked;
  const medic0 = emsCaseHasParamedic(units);
  const skill = emsSkillNow(); // 畫面也會呼叫本函式：只讀，不補存檔欄位
  /** @type {string[]} */
  const orders = [];
  /** @type {string[]} */
  const ids = [];
  /** @type {Array<{ id: string, name: string, equip: string }>} */
  const missingEquip = [];
  /** @type {string[]} */
  const noMedic = [];
  let extra = 0;
  let rosc = 0;
  let qual = 0;
  // 醫師到場（Doctor Car、MSU、特搜醫療組）：現場更正初判，並可執行須醫師的外科介入
  const doc = emsCaseHasDoctor(inc, units);
  const rd0 = emsDxRead(inc, units);
  const docFix = doc && rd0.read !== rd0.dx;
  const rd = docFix ? Object.assign({}, rd0, { read: rd0.dx, mis: false }) : rd0;
  const readTags =
    rd.read !== rd.dx && EMS_DX_READ_TAGS[rd.read]
      ? new Set([...EMS_DX_READ_TAGS[rd.read], ...EMS_PHYS_TAGS.filter((t) => ct.tags.has(t))])
      : ct.tags;
  /** @type {string[]} 須醫師或 MSU 到場才能執行的項目 */
  const noDoc = [];
  const medic = medic0 || doc;
  const ci = emsCaseCi(ct.tags, readTags, emsCaseSbp(inc));
  /** @type {string[]} */
  const held = [];
  /** @type {string[]} */
  const misHeld = [];
  /** @type {string[]} */
  const missed = [];
  /** @type {Array<{ id: string, name: string, sev: number, why: string }>} */
  const ciGiven = [];
  /** @type {string[]} 線上醫療指導：電話請示醫師後才執行的項目 */
  const olmc = [];
  /** @type {string[]} 衛生局暫停中的醫囑 */
  const susp = [];
  // 5G 遠距救護車：醫師直接看影像，線上醫療指導較快、效益較高
  const tele = !!unlocked.tele5g;
  const alsN = units.filter((u) => isEmsUnit(u) && u.tp && !u.volEms).length;

  // node 為核定單位，n 為其中的單項用藥或處置
  for (const { n: node, o: n } of emsProtoIdx().list) {
    const ind = EMS_ORDER_IND[n.id];
    if (!ind || !unlocked[node.id] || (n.need && !unlocked[n.need])) continue;
    if ((ind.minLv || 0) > ct.lv) continue;
    // 現場依判讀結果給藥：誤讀時會漏掉真正該給的（例如過敏性休克看成蕁麻疹，沒給腎上腺素）
    const matched = ind.tags.filter((t) => readTags.has(t));
    if (!matched.length) {
      if (readTags !== ct.tags && ind.tags.some((t) => ct.tags.has(t))) missed.push(n.name);
      continue;
    }
    // 須醫師的處置：Doctor Car 自帶器材（例如 ECPR 的葉克膜與監視器），不受救護車裝配限制
    if (n.reqEquip && !(n.md && inc.dc === DOC_ST.here) && !emsCaseHasEquip(inc, n.reqEquip, units)) {
      const eq = EMS_EQUIP_REQS[n.reqEquip];
      missingEquip.push({ id: n.id, name: n.name, equip: eq ? eq.short : n.reqEquip });
      continue;
    }
    if (emsDohSusp(n.id)) {
      susp.push(n.name);
      continue;
    }
    if (n.id === 'dsed' && alsN < 2) {
      missingEquip.push({ id: n.id, name: n.name, equip: '第二組 EMT-P 與電擊器' });
      continue;
    }
    // 全血第一階段只由醫師執行
    if (((n.md || (node.mdFirst && unlocked[node.id] === 1)) && !doc) || (n.msu && inc.msu !== DOC_ST.here)) {
      noDoc.push(n.name);
      continue;
    }
    // 只有 EMT-2 時：醫療指導醫師群組判讀為急性心肌梗塞後，依流程協助給予 NTG
    const teleNtg = n.id === 'ntg_sl' && rd.src === 'tele';
    if (!ind.bls && !medic && !teleNtg) {
      noMedic.push(n.name);
      continue;
    }
    const ban = ci[n.id];
    if (ban) {
      // 判讀看出禁忌就避開；漏看就照一般流程給了（無加成，結案判定失誤）；誤讀出不存在的禁忌則白白暫緩
      if (ban.real && ban.seen) held.push(n.name);
      else if (ban.real) ciGiven.push({ id: n.id, name: n.name, sev: ban.sev, why: ban.why });
      else misHeld.push(n.name);
      if (ban.real || ban.seen) continue;
    }
    ids.push(n.id);
    orders.push(n.name);
    // 熟練度：EMT-P 能力值低於本項門檻時效果打折（0.3～1.2 倍）
    const rk = EMS_ORDER_RISK[n.id];
    let prof = rk ? Math.max(0.3, Math.min(1.2, 0.5 + (skill - rk[1]) / 50)) : 1;
    // 證照：開放門檻證照依現場持證比例 0.5～1 倍；加成證照最多 +25%
    prof *= certCaseF(n.cert || n.certB, units, !n.cert);
    // 線上醫療指導：等醫師回覆才執行，處置延後（效益打六折），每項再多花一些現場時間
    let og = 1;
    if (unlocked[node.id] === 1 && emsOlmcIds().has(node.id) && !doc) {
      olmc.push(n.name);
      og = tele ? 0.8 : 0.6;
    }
    extra += emsOrderGain(n, matched) * prof * og;
    if (ct.tags.has('ohca') && n.bonus && n.bonus.rosc) rosc += n.bonus.rosc * prof;
    qual += (n.bonus && n.bonus.qual) || 0;
  }

  // 醫師在場帶領團隊：OHCA ROSC 與整體品質加成
  if (doc && ids.length) {
    qual += 3;
    if (ct.tags.has('ohca')) rosc += 0.03;
  }
  // 輸注全血時同步補鈣（大量輸血檸檬酸鹽螯合）
  if (ids.includes('ltowb') && emsProtoHas('calcium_gluconate') && !ids.includes('calcium_gluconate') && medic) {
    ids.push('calcium_gluconate');
    orders.push(emsOrderName('calcium_gluconate'));
    extra += 0.02;
  }
  // 快速血型試劑卡與 LTOWB 全血輸注協同加成
  if (
    ids.includes('ltowb') &&
    units.some(
      (u) =>
        (u.vstats && u.vstats.bloodTypeOn) ||
        (u.cfg &&
          Array.isArray(u.cfg.items) &&
          u.cfg.items.some((it) => it.slot === 'bloodtype' && it.tier !== 'none')),
    )
  ) {
    extra += 0.03;
    orders.push('快速血型定型協同');
  }

  // 系統面訓練（診斷學、藥理學、藥品管理等非給藥節點）：須有 EMT-P 到場才發揮
  let sys = 0;
  if (medic) {
    for (const n of EMS_PROTO_TREE) {
      if (EMS_ORDER_IND[n.id] || !unlocked[n.id] || !n.bonus || n.id === 'msu' || n.id === 'doctor_car') continue;
      if (n.reqEquip && !emsCaseHasEquip(inc, n.reqEquip, units)) continue;
      sys += n.bonus.spd || 0;
      qual += n.bonus.qual || 0;
    }
  }

  return {
    orders,
    ids,
    missingEquip,
    noMedic,
    mult: Math.max(
      0.85,
      1 +
        Math.min(EMS_SYS_SPD_CAP, sys) +
        Math.min(EMS_ORDER_SPD_CAP, extra) -
        olmc.length * EMS_OLMC_SLOW * (tele ? 0.4 : 1),
    ),
    olmc,
    tele,
    susp,
    doc,
    docFix,
    noDoc,
    rosc: Math.min(EMS_ROSC_CAP, rosc),
    qual,
    // 上限前的加總：升級前效果預估用來算還剩多少空間
    sysRaw: sys,
    ordRaw: extra,
    tags: Array.from(ct.tags),
    lv: ct.lv,
    held,
    ciGiven,
    misHeld,
    missed,
    read: rd,
    peds: /^p/.test(rd.dx),
    // 器材對症（ems-gear.js）
    gear: emsGearCase(inc, readTags, units, ct.lv),
  };
}
