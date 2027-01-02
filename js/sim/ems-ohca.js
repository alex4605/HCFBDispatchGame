// OHCA 救活度：後台依 Utstein 因子（目擊、初始心律、無血流時間、旁人 CPR、病因、年齡）估算「還救不救得回來」
// - 決定 ROSC 機率；TOR 只用在救活度低的個案；Doctor Car 與 ECPR 只投入救活度高的個案
// - 評鑑依救活度調整：救回難救的個案加分，預後極差未救回不列缺失
// - 報案人可能拒絕或無法執行 DA-CPR；CPR志願者有時比救護車晚到
'use strict';

/** 初始心律的基礎存活潛力 */
const EMS_OHCA_RHY = { vf: 0.55, pvt: 0.5, pea: 0.24, asystole: 0.08 };
/** 無血流（沒人壓胸）每 60 秒存活潛力降為 1/e；旁人壓胸（低血流）衰減較慢 */
const EMS_OHCA_NF_K = 60;
const EMS_OHCA_LF_K = 150;
/** ECPR 選案：無血流時間上限（秒）、年齡上限 */
const EMS_ECPR_NF = 12;
const EMS_ECPR_AGE = 75;
/** 救活度分級門檻 */
const EMS_OHCA_GRADES = [
  { k: 'high', n: '高', min: 0.22 },
  { k: 'mid', n: '中', min: 0.09 },
  { k: 'low', n: '低', min: 0.03 },
  { k: 'futile', n: '極低', min: 0 },
];

/** 初始化：目擊與否、年齡、報案前的無血流時間（在 initOhcaState 決定心律後呼叫） */
function emsOhcaInit(inc) {
  const pm = inc.pm;
  if (pm.ohcaWit !== undefined) return;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const imp = M ? (M.imp || '') + (M.n || '') : '';
  const kid = KIND_SET.childPatient.has(inc.k) || /小兒|嬰|兒童/.test(imp);
  pm.ohcaWit = rng() < (pm.ohcaShockable ? 0.72 : 0.42) ? 1 : 0;
  const r = rng();
  pm.ohcaNf = pm.ohcaWit ? 1 + r * 5 : 10 + r * 30;
  pm.ohcaLf = 0;
  pm.ohcaAge = kid ? 6 : 38 + Math.floor(rng() * 52);
  pm.ohcaEtio = inc.k === 'traumaohca' || /創傷|外傷|墜落|車禍/.test(imp) ? 0.3 : /溺/.test(imp) ? 0.8 : 1;
  pm.ohcaRhy0 = pm.ohcaRhythm || (pm.ohcaShockable ? 'vf' : 'pea');
  pm.ohcaHT = emsOhcaPickCause(inc, imp, kid);
}

/** 是否有人在壓胸：救護人員、CPR志願者，或接受線上指導的報案人 */
function emsOhcaCprOn(inc, emsWorking) {
  if (emsWorking) return 2;
  if (inc.pio === 2) return 1;
  if (inc.dai === 'cpr' && !inc.daiRef) return 1;
  return 0;
}

/** 每 tick：累計無血流／低血流時間（救護人員接手後不再累計，品質由 ROSC 擲骰處理） */
function emsOhcaTick(inc, dt, emsWorking) {
  const pm = inc.pm;
  if (!pm || pm.ohcaRosc || pm.ohcaWit === undefined) return;
  const on = emsOhcaCprOn(inc, emsWorking);
  if (on === 2) return;
  if (on === 1) pm.ohcaLf = (pm.ohcaLf || 0) + dt;
  else pm.ohcaNf = (pm.ohcaNf || 0) + dt;
}

/** 目前的存活潛力（0～1） */
function emsOhcaSv(inc) {
  const pm = inc && inc.pm;
  if (!pm || !pm.ohca) return 0;
  if (pm.ohcaWit === undefined) return pm.ohcaShockable ? 0.3 : 0.08;
  const rhy = pm.ohcaRhy0 || pm.ohcaRhythm || 'pea';
  let sv = EMS_OHCA_RHY[rhy] !== undefined ? EMS_OHCA_RHY[rhy] : 0.15;
  sv *= pm.ohcaWit ? 1 : 0.7;
  sv *= pm.ohcaEtio || 1;
  const age = pm.ohcaAge || 60;
  sv *= age > 80 ? 0.7 : age > 70 ? 0.85 : 1;
  // CPR志願者帶 AED 早期電擊
  if (inc.pio === 2 && inc.pioAed && pm.ohcaShockable) sv *= 1.3;
  sv *= Math.exp(-(pm.ohcaNf || 0) / EMS_OHCA_NF_K) * Math.exp(-(pm.ohcaLf || 0) / EMS_OHCA_LF_K);
  return Math.max(0, Math.min(0.95, sv));
}

/** 救活度分級（擲 ROSC 時凍結，之後沿用） */
function emsOhcaGrade(inc) {
  const pm = inc && inc.pm;
  const sv = pm && typeof pm.ohcaSvR === 'number' ? pm.ohcaSvR : emsOhcaSv(inc);
  for (const g of EMS_OHCA_GRADES) if (sv >= g.min) return g;
  return EMS_OHCA_GRADES[EMS_OHCA_GRADES.length - 1];
}

/** ECPR 選案：有目擊、年齡未滿 75、可電擊或頑固性 VF、旁人很快開始壓胸 */
function emsOhcaEcprCand(inc) {
  const pm = inc && inc.pm;
  if (!pm || !pm.ohca || pm.ohcaRosc || pm.ohcaWit === undefined) return false;
  if (!pm.ohcaWit || (pm.ohcaAge || 99) >= EMS_ECPR_AGE || (pm.ohcaEtio || 1) < 1) return false;
  if (!pm.ohcaShockable && (pm.ohcaShocks || 0) < 3) return false;
  return (pm.ohcaNf || 0) < EMS_ECPR_NF;
}

/** Doctor Car 前往 OHCA 現場中：救護人員持續 CPR 等醫師到場 */
function emsOhcaDcHold(inc) {
  return !!(inc && inc.dc === DOC_ST.going && inc.pm && inc.pm.ohca && !inc.pm.ohcaRosc && !inc.pm.ohcaRoscRolled);
}

/** Doctor Car 選案：救活度中以上 */
function emsOhcaWorthDc(inc) {
  const g = emsOhcaGrade(inc).k;
  return g === 'high' || g === 'mid';
}

/**
 * ROSC 機率：存活潛力 × 救護處置倍率
 * @param {any} inc
 * @param {{ als: boolean, lucas: boolean, orders: { rosc: number, ids: string[] } }} o
 */
function emsOhcaRoscP(inc, o) {
  const sv = emsOhcaSv(inc);
  inc.pm.ohcaSvR = sv;
  let m = 0.9;
  if (o.als) m += 0.45;
  if (o.lucas) m += 0.12;
  m += 2 * (o.orders.rosc || 0);
  let p = sv * m;
  // 可逆病因（5H5T）：沒處理很難恢復；疑似並給對藥時明顯提高
  const c = emsOhcaCause(inc);
  if (c.rev) {
    if (emsOhcaCauseFixed(inc, o.orders.ids)) {
      inc.pm.ohcaCauseFix = 1;
      p = p * 1.6 + 0.05;
    } else p *= 0.55;
  }
  // ECPR：葉克膜接上後即使心跳未恢復也有灌流，選案正確時大幅提高存活
  if (o.orders.ids.includes('ecpr')) {
    inc.pm.ohcaEcpr = 1;
    p = 1 - (1 - p) * 0.55;
  }
  if (o.orders.ids.includes('dsed')) inc.pm.ohcaDsed = 1;
  return Math.min(0.85, p);
}

/** TOR 只適用救活度低的個案 */
function emsOhcaTorOk(inc) {
  // 疑似可逆病因（高血鉀、中毒、低血糖、出血）不得現場終止急救
  if (inc.pm && inc.pm.ohcaCauseSeen && emsOhcaCause(inc).rev) return false;
  const g = emsOhcaGrade(inc).k;
  return g === 'low' || g === 'futile';
}

/**
 * DA-CPR：派遣員指導報案人壓胸，報案人可能拒絕或做不到
 * @param {any} inc
 * @param {string} who 指導者前綴（如「（分流護理師）」）
 */
function emsDaCpr(inc, who) {
  if (!inc || inc.dai) return false;
  inc.dai = 'cpr';
  const T = S.t - inc.t0;
  const pre = who || '';
  // 派遣員士氣影響指導語氣與說服力
  const ccm = ccMorale();
  inc.log.push({
    w: '台',
    s: ccDaCprLine(inc, pre, ccm),
    t: T,
  });
  const kidCall = !!(inc.pm && inc.pm.kidRel);
  const pAcc = (kidCall ? 0.5 : (inc.pm && inc.pm.ohcaAge) > 75 ? 0.7 : 0.82) + ccDaCprAdj(ccm);
  if (rng() < pAcc) {
    inc.log.push({ w: '民', s: '好…我在壓了，一、二、三、四…', t: T + 2 });
    inc.log.push({ w: '台', s: '很好，不要停，救護車快到了，到場前都要持續壓。', t: T + 4 });
    return true;
  }
  inc.daiRef = 1;
  const no = [
    '我不敢壓…我怕把他壓壞，你們快點來啦！',
    '我一個人搬不動他，他卡在廁所裡沒辦法平躺…',
    '我手在抖，我做不到，拜託救護車快點！',
    '家人說不要碰他，等救護車來…',
  ];
  inc.log.push({ w: '民', s: no[Math.floor(rng() * no.length)], t: T + 2 });
  inc.log.push({ w: '台', s: '沒關係，請你待在他旁邊，門打開、燈打開，救護車到了馬上帶他們進去。', t: T + 4 });
  return false;
}

// ═══════════════════════════════════════════════════════════════
// 前瞻救護成功：新聞、感謝函，並讓衛生局保守度下降
// ═══════════════════════════════════════════════════════════════

/** 依案件結果判斷是哪一種前瞻救護成功（無則回傳 null） */
function emsAdvKind(inc, applied) {
  const pm = inc.pm || {};
  const ids = applied.ids || [];
  if (pm.ohcaEcpr && pm.ohcaRosc) return { k: 'ecpr', n: 'ECPR 葉克膜急救' };
  if (pm.ohcaDsed && pm.ohcaRosc) return { k: 'dsed', n: '雙重序貫電擊' };
  if (ids.includes('reboa')) return { k: 'reboa', n: 'REBOA 主動脈球囊止血' };
  if (inc.msu === DOC_ST.here && ids.includes('alteplase')) return { k: 'msu', n: '行動中風救護車現場溶栓' };
  if (inc.dc === DOC_ST.here && (pm.ohca ? pm.ohcaRosc : ids.length >= 2)) return { k: 'dc', n: 'Doctor Car 醫師到場' };
  if (ids.includes('drone_aed') && pm.ohcaRosc) return { k: 'drone', n: '無人機 AED' };
  return null;
}

function emsAdvEnsure() {
  if (!S.emsAdv || typeof S.emsAdv !== 'object') S.emsAdv = { log: [], thx: 0 };
  if (!Array.isArray(S.emsAdv.log)) S.emsAdv.log = [];
  return S.emsAdv;
}

/** 結案評鑑後呼叫：前瞻救護成功就記錄，供新聞與感謝函使用 */
function emsAdvOnSuccess(inc, applied) {
  const kd = emsAdvKind(inc, applied);
  if (!kd) return;
  const A = emsAdvEnsure();
  const thx = rng() < 0.4;
  const rec = { day: S.day || 1, t: Math.round(S.t || 0), k: kd.k, n: kd.n, addr: inc.addr || '', thx: thx ? 1 : 0 };
  A.log.unshift(rec);
  if (A.log.length > 20) A.log.length = 20;
  // 衛生局看到成果：每日最多記一次
  if (A.dohDay !== S.day) {
    A.dohDay = S.day;
    emsDohBump(-1, '前瞻救護成功：' + kd.n);
  }
  if (!thx) return;
  A.thx++;
  repGain(1, '救護感謝函');
  pubAdd(1, '救護感謝函');
  hrMoraleEv(1, '救護感謝函');
  uiToast('收到感謝函', (inc.addr || '') + ' · ' + kd.n, 'ok');
}

/**
 * TOR 終止急救：OHCA 未達 ROSC 時檢查是否符合條件；符合時現場終止急救、免送醫，回傳 true
 * 條件：已核定 TOR、非創傷／溺水／兒童、全程不可電擊且未經電擊、現場有 EMT-P；執行機率依現場 ACLS 持證比例
 */
function emsTorCheck(inc, emsList, hasPio) {
  if (!emsProtoHas('tor')) return false;
  if (KIND_SET.noTor.has(inc.k)) return false;
  if (inc.pm.ohcaShockable || (inc.pm.ohcaShocks || 0) > 0 || (hasPio && inc.pioAed)) return false;
  if (!emsList.some((u) => u.tp && !u.volEms)) return false;
  // 救活度中以上（有目擊、旁人 CPR、可電擊）不得終止急救
  if (!emsOhcaTorOk(inc)) return false;
  const f = certCaseF('acls', emsList);
  if (rng() >= f) return false;
  inc.pm.tor = 1;
  inc.work = Math.max(inc.work || 0, inc.dur);
  emsXEnsure().tor++;
  emsStress(1);
  const cs = (emsList[0] && emsList[0].cs) || '現場';
  radio(
    inc,
    cs,
    '已完成高級救命術仍無 ROSC，符合 TOR 終止急救條件，經線上醫療指導醫師同意於現場終止急救，通報轄區派出所相驗並陪伴家屬。',
  );
  return true;
}
