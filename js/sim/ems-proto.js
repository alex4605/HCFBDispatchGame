// @ts-check
// 預立醫囑核心：節點查詢、核定（價格／衛生局）、適應症與本案實際套用醫囑
'use strict';

/** @type {{ byId: Map<string, any>, list: Array<{ n: any, o: any }> } | null} */
let EMS_PROTO_IDX = null;
/** 節點索引：節點、節點內用藥（parts）與舊代號都對到所屬節點；list 為所有可執行的單項醫囑（第一次用到時才建） */
function emsProtoIdx() {
  if (EMS_PROTO_IDX) return EMS_PROTO_IDX;
  const byId = new Map(),
    list = [];
  for (const n of EMS_PROTO_TREE) {
    byId.set(n.id, n);
    for (const p of n.parts || []) {
      byId.set(p.id, n);
      // 用藥沒有自己的證照與器材時沿用節點的
      list.push({
        n,
        o: Object.assign({}, p, {
          cert: p.cert || n.cert,
          certB: p.certB || n.certB,
          reqEquip: p.reqEquip || n.reqEquip,
        }),
      });
    }
    if (!n.parts) list.push({ n, o: n });
  }
  for (const k in EMS_PROTO_OLD_ID) byId.set(k, byId.get(EMS_PROTO_OLD_ID[k]));
  EMS_PROTO_IDX = { byId, list };
  return EMS_PROTO_IDX;
}

/** 依 ID 查詢科技樹節點（節點內的用藥代號會回傳所屬節點） */
function emsProtoNode(id) {
  return emsProtoIdx().byId.get(id) || null;
}

/** 單項醫囑（用藥或處置）的名稱 @param {string} id */
function emsOrderName(id) {
  const e = emsProtoIdx().list.find((x) => x.o.id === id);
  return e ? e.o.name : id;
}

/** 節點內的單項醫囑；沒有 parts 時就是節點本身 @param {any} n @returns {any[]} */
function emsNodeOrders(n) {
  return n.parts || [n];
}

/**
 * EMT-P 自己執行時要負責的單項醫囑：須醫師或 MSU 到場的由醫師執行，不算在能力門檻與審查內
 * （整個節點都須醫師時仍全部列入）
 */
function emsNodeOwnOrders(n) {
  const all = emsNodeOrders(n),
    own = all.filter((o) => !o.md && !o.msu);
  return own.length ? own : all;
}

/** 節點內能力門檻最高的一項醫囑（沒有失誤風險時為 null） @returns {{ id: string, sev: number, need: number } | null} */
function emsNodeRisk(id) {
  const n = emsProtoNode(id);
  let best = null,
    sev = 0;
  for (const o of n ? emsNodeOwnOrders(n) : []) {
    const r = EMS_ORDER_RISK[o.id];
    if (!r) continue;
    sev = Math.max(sev, r[0]);
    if (!best || r[1] > best.need) best = { id: o.id, sev, need: r[1] };
  }
  if (best) best.sev = sev;
  return best;
}

/** 檢查單一救護車輛是否具備指定的必要車載器材 */
function emsUnitHasEquip(u, reqKey) {
  if (!reqKey) return true;
  const spec = EMS_EQUIP_REQS[reqKey];
  if (!spec) return true;
  if (!u || (u.code !== '91' && u.code !== '95' && u.code !== '99')) return false;
  return spec.check(u);
}

/** 統計全市救護車隊（91 / 95 / 99）對此器材的裝配就緒數 */
function emsFleetEquipStats(reqKey) {
  const units = (S && Array.isArray(S.units) ? S.units : []).filter(
    (u) => u.code === '91' || u.code === '95' || u.code === '99',
  );
  if (!reqKey) return { ready: units.length, total: units.length };
  let ready = 0;
  for (const u of units) {
    if (emsUnitHasEquip(u, reqKey)) ready++;
  }
  return { ready, total: units.length };
}

/** 檢查某案件現場（或傳入車組）是否至少有一輛救護車配備所需器材 */
function emsCaseHasEquip(inc, reqKey, unitsOpt) {
  if (!reqKey) return true;
  const list = Array.isArray(unitsOpt) ? unitsOpt : inc ? onScene(inc) : [];
  for (const u of list) {
    if (emsUnitHasEquip(u, reqKey)) return true;
  }
  return false;
}

/** 確保 S.emsProto 已初始化（含預設已核定之基礎高級救命術） */
function emsProtoEnsure() {
  if (!S.emsProto || typeof S.emsProto !== 'object') {
    S.emsProto = { unlocked: {} };
  }
  if (!S.emsProto.unlocked || typeof S.emsProto.unlocked !== 'object') {
    S.emsProto.unlocked = {};
  }
  const U = S.emsProto.unlocked;
  // 舊存檔（單一層次）：已核定的一律視為第二層預立醫囑
  if (!S.emsProto.lv2) {
    for (const k in U) if (U[k]) U[k] = 2;
    S.emsProto.lv2 = 1;
  }
  // 合併前的舊存檔：同組只要核定過任一項，整組就視為已核定（層次取最高）
  if (!S.emsProto.mg) {
    for (const k of Object.keys(U)) {
      const n = emsProtoNode(k);
      if (!n || n.id === k) continue;
      U[n.id] = Math.max(U[n.id] || 0, U[k] || 0);
      delete U[k];
    }
    S.emsProto.mg = 1;
  }
  for (const n of EMS_PROTO_TREE) {
    if (n.defaultUnlocked && !U[n.id]) U[n.id] = 2;
  }
  return S.emsProto;
}

/**
 * 須經線上醫療指導階段的醫囑：有現場給藥／處置（EMS_ORDER_IND），且不是到院前醫師制度本身或其後續項目
 * （到院前醫師之後的重症項目由醫師在場或視訊授權，不受線上醫療指導影響）
 * （EMS_ORDER_IND 在檔案後段定義，第一次用到時才計算）
 * @returns {Set<string>}
 */
let EMS_OLMC_CACHE = /** @type {Set<string> | null} */ (null);
function emsOlmcIds() {
  if (EMS_OLMC_CACHE) return EMS_OLMC_CACHE;
  const after = new Set(['prehosp_md']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of EMS_PROTO_TREE)
      if (!after.has(n.id) && n.prereqs.some((p) => after.has(p))) {
        after.add(n.id);
        grew = true;
      }
  }
  const out = new Set();
  for (const n of EMS_PROTO_TREE)
    if (emsNodeOrders(n).some((o) => EMS_ORDER_IND[o.id]) && !after.has(n.id) && !n.defaultUnlocked) out.add(n.id);
  EMS_OLMC_CACHE = out;
  return out;
}

/** 醫囑層次：0 未核定、1 線上醫療指導（現場 EMT-P 須電話請示醫師）、2 預立醫囑 @param {string} id 節點或用藥代號 */
function emsProtoLv(id) {
  const n = emsProtoNode(id);
  const v = n && emsProtoEnsure().unlocked[n.id];
  return v ? (v >= 2 || !emsOlmcIds().has(n.id) ? 2 : 1) : 0;
}
/** 多項醫囑共用的設備：第一個用到的醫囑付費，之後免費（per：每輛高級救護車一台） */
const EMS_INFRA = {
  ivpump: { n: 'IV Pump 輸液幫浦', per: 'amb', c: 9 },
};
/** 進階系統每日維運費（萬元／日；核定後每日扣款：人員待命、耗材汰換、平台授權） */
const EMS_OP_COST = {
  prehosp_md: 60,
  doctor_car: 120,
  msu: 150,
  ecpr: 90,
  drone_aed: 50,
  tele5g: 15,
  ltowb: 25,
  poct: 15,
  ctrl_drug: 10,
  irb: 8,
  reboa: 10,
};
/** 目前已核定的進階系統每日維運總額 */
function emsOpDaily() {
  let t = 0;
  for (const id in EMS_OP_COST) if (emsProtoLv(id) > 0) t += EMS_OP_COST[id];
  return t;
}
/** 有 EMT-P 的高級救護車數（91／95／99） */
function emsAlsAmbCount() {
  return (S.units || []).filter((u) => u.code === '91' || u.code === '95' || u.code === '99').length;
}
/**
 * 醫囑價格拆解（萬元）：藥材佈點（每分隊 × 分隊數）、系統建置、共用設備、教育訓練（每分隊 × 分隊數）
 * 兩階段醫囑：核定線上醫療指導＝佈點＋系統＋設備；升級預立醫囑＝教育訓練
 * @param {string} id
 */
function emsProtoPrice(id) {
  const n = emsProtoNode(id);
  const px = (n && n.px) || { s: 0, sys: 0, tr: 0 };
  const nst = Math.max(1, S.nst || 1);
  const stock = Math.round(px.s * nst * 10) / 10;
  const train = Math.round(px.tr * nst * 10) / 10;
  let infra = 0,
    infraN = '';
  const inf = px.inf ? EMS_INFRA[px.inf] : null;
  if (inf && !(emsProtoEnsure().infra || {})[px.inf]) {
    infra = inf.c * (inf.per === 'amb' ? Math.max(1, emsAlsAmbCount()) : nst);
    infraN = inf.n;
  }
  const two = !!n && emsOlmcIds().has(n.id);
  const r = (v) => (v > 0 ? Math.max(1, Math.round(v)) : 0);
  const first = r(stock + px.sys + infra + (two ? 0 : train));
  const op = (n && EMS_OP_COST[n.id]) || 0;
  return { nst, stock, sys: px.sys, infra, infraN, train, two, first, second: two ? Math.max(1, r(train)) : 0, op };
}
/** 下一階段的費用（已是預立醫囑回傳 0） @param {string} id */
function emsProtoNextCost(id) {
  const n = emsProtoNode(id);
  if (!n) return 0;
  const lv = emsProtoLv(id);
  const pr = emsProtoPrice(id);
  if (lv === 0) return pr.first;
  if (lv === 1) return pr.second;
  return 0;
}

/** 衛生局不核准的說明 @param {number} gate */
function emsDohWhy(gate) {
  const c = emsDohEnsure().c;
  return (
    '衛生局保守度 ' +
    Math.round(c) +
    '（' +
    emsDohLabel(c) +
    '）高於本項審查門檻 ' +
    gate +
    '，暫不核准；維持一段時間沒有處置缺失與國賠，保守度才會下降'
  );
}

/** 檢查指定預立醫療節點是否已解鎖 */
function emsProtoHas(id) {
  const n = emsProtoNode(id);
  return !!n && !!emsProtoEnsure().unlocked[n.id];
}

/** 檢查指定節點是否滿足前置條件並可解鎖 */
function emsProtoStatus(id) {
  const n = emsProtoNode(id);
  if (!n) return { state: 'missing', missing: [], canAfford: false };
  const lv = emsProtoLv(id);
  if (lv === 2) return { state: 'unlocked', missing: [], canAfford: true };
  // 已在線上醫療指導階段：可再升級為預立醫囑
  if (lv === 1)
    return {
      state: 'olmc',
      missing: [],
      canAfford: S.money >= emsProtoNextCost(id),
      doh: !emsDohOk(id, 2) ? emsDohGate(id) - EMS_DOH_LV2 : 0,
    };
  const missing = n.prereqs.filter((pid) => !emsProtoHas(pid));
  const canAfford = S.money >= emsProtoNextCost(id);
  if (missing.length) return { state: 'locked', missing, canAfford };
  if (n.cert && !certOpened(n.cert)) return { state: 'locked', missing: [], canAfford, cert: n.cert };
  if (!emsDohOk(id, 1)) return { state: 'locked', missing: [], canAfford, doh: emsDohGate(id) };
  const rev = n.col > 0 ? emsDohRevLeft() : 0;
  if (rev) return { state: 'locked', missing: [], canAfford, rev };
  return { state: 'available', missing: [], canAfford };
}

/** 解鎖預立醫囑節點（驗證前置與經費，成功回傳空字串，否則回傳錯誤訊息） */
function emsProtoUnlock(id) {
  const n = emsProtoNode(id);
  if (!n) return '找不到指定的預立醫囑項目';
  const st = emsProtoStatus(id);
  if (st.state === 'unlocked') return '此項目已核定為預立醫囑';
  if (st.state === 'olmc') {
    const c2 = emsProtoNextCost(id);
    if (st.doh) return emsDohWhy(st.doh);
    if (S.money < c2) return '經費不足（需 ' + fmtMoney(c2) + '）';
    S.money -= c2;
    acctLog('gear', -c2);
    emsProtoEnsure().unlocked[n.id] = 2;
    msg = '「' + n.name + '」升級為預立醫囑：EMT-P 依標準流程直接執行，不再逐案電話請示醫師';
    uiToast('預立醫囑上線', n.name + ' · 免線上請示', 'ok');
    return '';
  }
  if (st.state === 'locked' && st.doh) return emsDohWhy(st.doh);
  if (st.state === 'locked' && st.rev) return emsDohRevWhy(st.rev);
  if (st.state === 'locked' && st.cert) return '須先於訓練中心開辦「' + certLabel(st.cert) + '」課程';
  if (st.state === 'locked') {
    const names = st.missing
      .map((pid) => {
        const p = emsProtoNode(pid);
        return p ? p.name : pid;
      })
      .join('、');
    return '尚未完成前置項目：' + names;
  }
  const c1 = emsProtoNextCost(id);
  if (S.money < c1) return '經費不足（需 ' + fmtMoney(c1) + '）';
  S.money -= c1;
  acctLog('gear', -c1);
  if (n.px && n.px.inf) {
    const P = emsProtoEnsure();
    P.infra = P.infra || {};
    P.infra[n.px.inf] = 1;
  }
  const olmc = emsOlmcIds().has(n.id);
  emsProtoEnsure().unlocked[n.id] = olmc ? 1 : 2;
  emsDohRevAdd(n.id);
  // 開放高風險醫囑：衛生局加強稽核
  const rk = emsNodeRisk(n.id);
  if (rk && rk.sev >= 4) emsDohBump(2, '新開放高風險醫囑：' + n.name);
  const eqNote =
    n.reqEquip && emsFleetEquipStats(n.reqEquip).ready === 0 && EMS_EQUIP_REQS[n.reqEquip]
      ? '（提醒：請至車輛改裝為救護車配賦「' + EMS_EQUIP_REQS[n.reqEquip].short + '」方可於現場啟動）'
      : '';
  const sk = emsSkillEnsure().skill;
  const skNote =
    rk && rk.need > sk
      ? '（警告：全市 EMT-P 能力值 ' + Math.round(sk) + ' 低於本項建議門檻 ' + rk.need + '，未加強教育訓練前容易出錯）'
      : '';
  msg =
    (olmc ? '已核定線上醫療指導：「' : '已核定預立醫囑：「') +
    n.name +
    '」（' +
    n.dose +
    '）' +
    (olmc ? '；現場 EMT-P 須電話請示醫師後執行，可再升級為預立醫囑' : '') +
    eqNote +
    skNote;
  uiToast(
    olmc ? '線上醫療指導上線' : '預立醫囑上線',
    n.name + (eqNote ? ' · 需車載' + EMS_EQUIP_REQS[n.reqEquip].short : ' · ' + n.effectLabel),
    'ok',
  );
  return '';
}

/** 統計已解鎖的預立醫囑理論加總加成（基礎項為 0，未核定其他項目時沒有加成） */
function emsProtoEffects() {
  const u = emsProtoEnsure().unlocked;
  let spd = 0;
  let rosc = 0;
  let count = 0;
  for (const n of EMS_PROTO_TREE) {
    if (!u[n.id]) continue;
    count++;
    for (const b of [n.bonus || {}, ...(n.parts || []).map((p) => p.bonus)]) {
      spd += b.spd || 0;
      rosc += b.rosc || 0;
    }
  }
  return {
    count,
    total: EMS_PROTO_TREE.length,
    // 顯示用：套用單案上限後的最大可能值（實際依病況、器材與 EMT-P 能力而定）
    spdMult: 1 + Math.min(EMS_SYS_SPD_CAP + EMS_ORDER_SPD_CAP, spd),
    roscBonus: Math.min(EMS_ROSC_CAP, rosc),
  };
}

// ═══════════════════════════════════════════════════════════════
// 預立醫囑適應症：病況標籤 → 醫囑（取代關鍵字粗分類，避免「發燒」被當燒燙傷、「血壓」被當壓砸傷）
// 主訴標籤、差分禁忌與初判誤讀見 ems-dx.js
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
  aspirin_po: { tags: ['acs'], bls: true },
  ntg_sl: { tags: ['acs', 'pulmEdema'] },
  prasugrel: { tags: ['acs'], minLv: 1 },
  atropine_iv: { tags: ['brady', 'opPest'] },
  adenosine_iv: { tags: ['svt'] },
  sync_cardio: { tags: ['arrhythmia', 'svt'], minLv: 1 },
  tcp: { tags: ['brady'], minLv: 1 },
  magnesium_sulfate: { tags: ['asthma', 'arrhythmia', 'eclampsia'] },
  rush_pocus: { tags: ['shock'], minLv: 1 },
  combivent: { tags: ['asthma', 'pneumonia'] },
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
  pfc_care: { tags: ['traumaMajor', 'crush', 'burn'], minLv: 1 },
  acetaminophen: { tags: ['fever', 'pain', 'burn'] },
  d50w_gluc: { tags: ['hypogly', 'altered'] },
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
  hydroxocobalamin: { tags: ['toxInhal'], minLv: 1 },
  nicardipine: { tags: ['htn', 'aortic'], minLv: 1 },
  labetalol: { tags: ['htn', 'eclampsia', 'aortic'], minLv: 1 },
  dsed: { tags: ['refractoryVf'] },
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
  if (lv >= 1 || isEmsCritical(inc)) tags.add('crit');
  return { lv, tags, dead };
}

/** 現場是否有可執行預立醫囑的 EMT-P（鳳凰義消補位之三人編組不算，車上並無高級救護技術員） */
function emsCaseHasParamedic(units) {
  return units.some(
    (u) => (u.code === '91' || u.code === '95' || u.code === '99') && u.tp && !u.volEms && u.st !== 'idle',
  );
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
    tags: [],
    lv: 0,
    held: [],
    ciGiven: [],
    misHeld: [],
    missed: [],
    read: { dx: '', read: '', mis: false, rev: false, need: [], src: '' },
    peds: false,
  };
  if (!inc || !inc.pm) return empty;
  const units = Array.isArray(unitsOpt) ? unitsOpt : onScene(inc);
  const ct = emsCaseTags(inc);
  if (ct.dead) return Object.assign({}, empty, { lv: 0 });
  const unlocked = emsProtoEnsure().unlocked;
  const medic0 = emsCaseHasParamedic(units);
  const skill = emsSkillEnsure().skill;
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
  const readTags = rd.read !== rd.dx && EMS_DX_READ_TAGS[rd.read] ? new Set(EMS_DX_READ_TAGS[rd.read]) : ct.tags;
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
  const alsN = units.filter((u) => (u.code === '91' || u.code === '95' || u.code === '99') && u.tp && !u.volEms).length;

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
    if (n.reqEquip && !(n.md && inc.dc === 2) && !emsCaseHasEquip(inc, n.reqEquip, units)) {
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
    if ((n.md && !doc) || (n.msu && inc.msu !== 2)) {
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
  };
}
