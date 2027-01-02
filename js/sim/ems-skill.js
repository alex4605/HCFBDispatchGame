// @ts-check
// EMT-P 全市能力值、教育訓練、進階系統維運與醫囑失誤判定
'use strict';

// ═══════════════════════════════════════════════════════════════
// EMT-P 全市能力值：教育訓練投入 vs. 已核定醫囑的訓練負擔；能力不足時給藥／處置出錯，嚴重者國賠
// ═══════════════════════════════════════════════════════════════

/** 各醫囑的失誤嚴重度（1 輕微～5 致命）與安全執行之建議能力門檻 */
const EMS_ORDER_RISK = {
  epi_ohca: [1, 20],
  amio_arr: [2, 35],
  manual_defib: [3, 50],
  ecpr: [5, 90],
  norepi: [4, 70],
  vent_train: [3, 60],
  rocuronium: [5, 85],
  stemi_read: [2, 40],
  aspirin_po: [1, 15],
  ntg_sl: [3, 45],
  prasugrel: [3, 55],
  atropine_iv: [2, 40],
  adenosine_iv: [3, 55],
  sync_cardio: [3, 60],
  tcp: [3, 60],
  magnesium_sulfate: [3, 50],
  rush_pocus: [2, 55],
  combivent: [1, 20],
  epi_im: [2, 35],
  dexamethasone: [1, 25],
  cpap_bipap: [2, 45],
  hfnc: [2, 45],
  blue_pocus: [2, 55],
  efast: [2, 55],
  txa: [2, 40],
  needle_decomp: [4, 60],
  finger_decomp: [5, 75],
  ltowb: [4, 70],
  calcium_gluconate: [3, 55],
  ri_d50w: [4, 70],
  tramadol: [2, 40],
  ketamine: [3, 55],
  pfc_care: [3, 60],
  acetaminophen: [1, 20],
  d50w_gluc: [1, 30],
  naloxone: [2, 30],
  midazolam: [3, 50],
  haloperidol: [3, 55],
  alteplase: [5, 85],
  metoclopramide: [1, 25],
  needle_cric: [5, 75],
  surgical_cric: [5, 80],
  reboa: [5, 90],
  ondansetron: [1, 20],
  hts: [3, 55],
  fentanyl: [3, 55],
  ceftriaxone: [2, 40],
  cefazolin: [1, 30],
  prehosp_md: [0, 0],
  oxytocin: [2, 30],
  sodium_bicarb: [3, 50],
  push_epi: [4, 60],
  glucagon: [1, 25],
  hydroxocobalamin: [2, 45],
  nicardipine: [3, 55],
  labetalol: [3, 50],
  dsed: [3, 60],
  intub: [4, 60],
  ecpr_alert: [1, 35],
};

/** 教育訓練等級（每日經費） */
const EMS_TRAIN_LV = [
  { n: '無專案訓練', d: '僅法定最低時數，能力逐日退化', cost: 0 },
  { n: '年度複訓', d: '每年集中複訓與筆試', cost: 25 },
  { n: '季度情境模擬', d: '每季高擬真情境演練與個案回饋', cost: 60 },
  { n: '月度高擬真訓練', d: '每月 SimMan 演練＋品管個案討論', cost: 110 },
  { n: '專責教官制度', d: '各大隊專責教官、隨車督導與線上醫療指導回饋', cost: 180 },
];

/** 確保能力值狀態（舊存檔補預設） @returns {EmsSkillState} */
function emsSkillEnsure() {
  const P = emsProtoEnsure();
  if (typeof P.skill !== 'number') P.skill = 50;
  if (typeof P.train !== 'number') P.train = 0;
  if (!P.err || typeof P.err !== 'object') P.err = { minor: 0, mod: 0, sev: 0, paid: 0 };
  return /** @type {EmsSkillState} */ (P);
}

/** 目前 EMT-P 能力值（只讀；還沒有紀錄時與 emsSkillEnsure 的起始值相同） */
function emsSkillNow() {
  const k = emsProtoEnsure().skill;
  return typeof k === 'number' ? k : 50;
}

/** 已核定、EMT-P 要會做的單項醫囑（須醫師到場的項目，成立到院前醫師制度後才列入） @returns {string[]} */
function emsSkillOrders() {
  const u = emsProtoEnsure().unlocked,
    out = [];
  for (const { n, o } of emsProtoIdx().list)
    if (u[n.id] && EMS_ORDER_RISK[o.id] && (!o.md || u.prehosp_md) && (!o.need || u[o.need])) out.push(o.id);
  return out;
}

/** 已核定醫囑之訓練負擔（各醫囑失誤嚴重度加總） */
function emsSkillBurden() {
  return emsSkillOrders().reduce((b, id) => b + EMS_ORDER_RISK[id][0], 0);
}

// 養成難度：能力越高進步越慢（每日最多進步幾分，再乘上士氣積極度）；頂尖 EMS 要長期高士氣與專責教官
const EMS_SKILL_RATE = [
  [60, 1.5],
  [75, 0.8],
  [85, 0.3],
  [101, 0.12],
];
const EMS_SKILL_TOP = 86; // 士氣未達 EMS_SKILL_TOP_MOR 時能力值上限
const EMS_SKILL_TOP_MOR = 70;

const emsMorale = () => hrEnsure().morale;

/** 士氣＝EMT-P 積極度：士氣 80 為 1 倍、55 約 0.5 倍、30 以下只剩 0.2 倍 */
function emsSkillEng() {
  return Math.max(0.2, Math.min(1.2, (emsMorale() - 30) / 50));
}

/** 此能力層級每日最多進步幾分（未乘積極度） */
function emsSkillRate(s) {
  const k = stnFacN('emsed') ? 1.25 : 1;
  for (const [lim, r] of EMS_SKILL_RATE) if (s < lim) return r * k;
  return 0.12 * k;
}

/** 依訓練等級、醫囑負擔與士氣推算能力值目標 */
function emsSkillTarget() {
  const P = emsSkillEnsure();
  const tr = Math.max(0, Math.min(EMS_TRAIN_LV.length - 1, P.train | 0));
  const cover = 22 * tr;
  const m = emsMorale();
  let t = 40 + 13 * tr - 0.5 * Math.max(0, emsSkillBurden() - cover);
  t -= Math.max(0, 65 - m) * 0.5; // 士氣低落：訓練應付了事
  if (m < EMS_SKILL_TOP_MOR) t = Math.min(t, EMS_SKILL_TOP);
  return Math.max(10, Math.min(95, Math.round(t)));
}

/** 預估幾天可達目標（依目前積極度） */
function emsSkillEta() {
  const P = emsSkillEnsure();
  const tg = emsSkillTarget();
  const eng = emsSkillEng();
  let s = P.skill,
    d = 0;
  while (s < tg - 0.05 && d < 999) {
    s = Math.min(tg, s + emsSkillRate(s) * eng);
    d++;
  }
  return d;
}

/** 每日：扣訓練經費、能力值向目標移動（訓練需要時間累積，退化也是） */
function emsSkillDaily() {
  const P = emsSkillEnsure();
  const lv = EMS_TRAIN_LV[P.train] || EMS_TRAIN_LV[0];
  if (lv.cost) {
    S.money -= lv.cost;
    acctLog('emsTrain', -lv.cost);
  }
  const op = emsOpDaily();
  if (op) {
    S.money -= op;
    acctLog('emsOp', -op);
  }
  const tg = emsSkillTarget();
  const s = P.skill;
  // 進步：依層級固定速度×積極度；退化：差距越大退得越快
  const nx = s < tg ? Math.min(tg, s + emsSkillRate(s) * emsSkillEng()) : Math.max(tg, s - (0.6 + (s - tg) * 0.05));
  P.skill = Math.round(nx * 10) / 10;
}

/** 設定教育訓練等級 */
function emsSkillSetTrain(lv) {
  const P = emsSkillEnsure();
  const v = Math.max(0, Math.min(EMS_TRAIN_LV.length - 1, lv | 0));
  P.train = v;
  msg =
    'EMT-P 教育訓練改為「' +
    EMS_TRAIN_LV[v].n +
    '」' +
    (EMS_TRAIN_LV[v].cost ? '（每日 ' + fmtMoney(EMS_TRAIN_LV[v].cost) + '）' : '') +
    '，能力值將逐日趨近 ' +
    emsSkillTarget() +
    '（能力越高進步越慢，士氣影響積極度）';
}

/** 新進 EMT-P 以基礎能力 40 加入、拉低全市平均；其他縣市高分調入者以較高能力加入 */
function emsSkillOnHire(base = 40) {
  const P = emsSkillEnsure();
  let tot = 0;
  for (let i = 0; i < S.nst; i++) tot += S.tp[i] || 0;
  if (tot <= 1) return;
  P.skill = Math.round(((P.skill * (tot - 1) + base) / tot) * 10) / 10;
}

/** 能力遠高於門檻時，失誤率最低降到基準的幾成 */
const EMS_ERR_FLOOR = 0.1;
/** 重度（4）與致命（5）醫囑出錯時，真的造成病人傷害而國賠的機率；其餘列為處置缺失 */
const EMS_HARM_P = { 4: 0.25, 5: 0.4 };

/** 單一醫囑本案失誤機率（能力低於門檻越多越高；到院前醫師在場減半；線上醫療指導能力不足時降為三成半，折扣隨能力逐步退場） */
function emsOrderErrP(id, skill, withMd, olmc) {
  const r = EMS_ORDER_RISK[id];
  if (!r || !r[0]) return 0;
  const gap = r[1] - skill;
  let k = gap > 0 ? 1 + gap / 10 : Math.max(EMS_ERR_FLOOR, 1 + gap / 25);
  // 線上醫療指導：醫師逐步把關，失誤率降為三成半；能力越好差別越小，但不會因為能力提升而變高
  if (olmc) k = Math.min(k, Math.max(EMS_ERR_FLOOR, k * EMS_OLMC_ERR));
  let p = r[0] * 0.02 * k;
  if (withMd) p *= 0.5;
  p *= hrErrMult();
  return Math.min(0.6, p);
}

/**
 * 結案時判定本案已執行醫囑是否出錯；回傳最嚴重的一筆（無則 null）。near：重大處置出錯但沒有造成傷害
 * @param {string[]} ids
 */
function emsRollOrderErrors(ids, doc) {
  const P = emsSkillEnsure();
  const withMd = ids.includes('prehosp_md') || !!doc;
  /** @type {{ id: string, name: string, sev: number, near?: number } | null} */
  let worst = null;
  for (const id of ids) {
    const p = emsOrderErrP(id, P.skill, withMd, emsProtoLv(id) === 1 || !!doc);
    if (p <= 0 || rng() >= p) continue;
    const sev = EMS_ORDER_RISK[id][0];
    if (!worst || sev > worst.sev) {
      worst = { id, name: emsOrderName(id), sev };
    }
  }
  // 出錯不等於造成傷害：多數及時發現，列為處置缺失
  if (worst && worst.sev >= 4 && rng() >= EMS_HARM_P[worst.sev]) worst = Object.assign(worst, { sev: 3, near: 1 });
  return worst;
}

/**
 * 處置失誤後果：輕微只記點、中度扣評鑑、嚴重（國賠）扣款＋扣評鑑＋督察究責
 * @param {any} inc
 * @param {{ id: string, name: string, sev: number }} err
 */
function emsApplyOrderError(inc, err) {
  const P = emsSkillEnsure();
  if (err.sev >= 4) {
    const amt = 400 + err.sev * 150;
    P.err.sev++;
    P.err.paid += amt;
    S.money -= amt;
    acctLog('emsLiab', -amt);
    repLose(3, '救護國賠', inc);
    pubAdd(-2, '救護國賠');
    hrMoraleEv(-2, '救護國賠');
    {
      const au = S.units.find((x) => x.inc === inc.id && isAmb(x));
      stnMorEv(stnMorSiOf(au, inc), 'liab', '救護國賠');
    }
    msg =
      '⚖ 救護國賠：' +
      (inc.addr || '') +
      '「' +
      err.name +
      '」處置失誤，賠償 ' +
      fmtMoney(amt) +
      '、評鑑 -3' +
      emsDohOnError(err) +
      '。請檢討 EMT-P 教育訓練與已核定醫囑範圍';
    uiToast('救護國賠', err.name + ' 處置失誤 · -' + fmtMoney(amt), 'err');
  } else if (err.sev === 3) {
    P.err.mod++;
    repLose(1, '救護處置失誤', inc);
    emsDohOnError(err);
  } else {
    P.err.minor++;
  }
}
