// @ts-check
// 預立醫囑核心：節點查詢、核定（價格／衛生局）與效果；適應症與本案套用在 ems-proto-match.js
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
  if (!u || !isEmsCode(u.code)) return false;
  return spec.check(u);
}

/** 統計全市救護車隊（91 / 95 / 99）對此器材的裝配就緒數 */
function emsFleetEquipStats(reqKey) {
  const units = (S && Array.isArray(S.units) ? S.units : []).filter((u) => isEmsUnit(u));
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
 * mdFirst（全血）例外：第一階段由到場醫師執行，升級後才開放 EMT-P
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
    if (emsNodeOrders(n).some((o) => EMS_ORDER_IND[o.id]) && (!after.has(n.id) || n.mdFirst) && !n.defaultUnlocked)
      out.add(n.id);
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
  return (S.units || []).filter((u) => isEmsUnit(u)).length;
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
  if (lv === 1) {
    const k = emsPracLeft(n.id);
    return {
      state: 'olmc',
      missing: [],
      canAfford: S.money >= emsProtoNextCost(id),
      doh: !emsDohOk(id, 2) ? emsDohGate(id) - EMS_DOH_LV2 : 0,
      prac: k.n && k.d ? k : null,
    };
  }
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
    if (st.prac) return emsPracWhy(st.prac);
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
  if (olmc) emsPracReset(n.id);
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
    (n.mdFirst
      ? '；先由到場醫師執行，累積經驗後可再開放 EMT-P'
      : olmc
        ? '；現場 EMT-P 須電話請示醫師後執行，可再升級為預立醫囑'
        : '') +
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
