// 勤休方案、超勤狀況與本俸：輪休和勤中作息合成一份四選一，舊存檔的兩個欄位在這裡轉換
// 本模組不呼叫 rng()；在隊人力與士氣在 hr.js，隊員健康在 hr-health.js
'use strict';

/**
 * 勤休方案：r 當班比例、rest 勤中休息時數、otR 計算超勤用的當班比例（減班不影響超勤）
 * need 現員要達到需求編制的幾倍才能選、thin 缺員時假更難排
 * @type {Record<string, { n: string, s: string, r: number, rest: number, otR?: number, need?: number, thin?: number, d: string }>}
 */
const HR_PLAN = {
  p20: {
    n: '勤一休一 20/4',
    s: '20/4',
    r: 1 / 2,
    rest: 4,
    d: '勤務 20 小時、休息 4 小時，多年來的實務做法：隨時可出勤的人最多，假比較好排，時薪較低的資淺隊員也領得滿超勤；但帳面工時高，健康權上較難對議會交代，局內超勤費也最高',
  },
  p16: {
    n: '勤一休一 16/8',
    s: '16/8',
    r: 1 / 2,
    rest: 8,
    thin: 1,
    d: '勤務 16 小時、休息 8 小時：回應消防員健康權的施政目標，壓低帳面工時，對議會也好交代。但同時上班的人少，假更難排；休息常被拆成零碎時段，基層既沒休息到，也沒拿到超勤時數。資淺隊員因時薪較低，可能會領不滿超勤薪水',
  },
  less: {
    n: '勤一休一合併輪休減班',
    s: '輪休減班',
    r: 13 / 30,
    rest: 4,
    otR: 1 / 2,
    need: 0.95,
    thin: 1,
    d: '勤一休一之外，每月再多排輪休、少上 2 班：隊員休息變多，超勤不受影響；但在隊人力減少，缺員時假更難排',
  },
  off2: {
    n: '勤一休二',
    s: '勤一休二',
    r: 1 / 3,
    rest: 4,
    need: 1.5,
    d: '上一天班休兩天，高度符合健康權需求，議會最支持。須先提高人員編制才能實施；超勤時數大減，全體隊員都會領不滿，若沒有調高本俸，等於變相減薪',
  },
};
const HR_PLAN_KEEP = 0.9; // 實施後現員低於門檻的幾成要提醒
const HR_PLAN_GRACE = 7; // 勤一休二掉到門檻以下，幾天內沒補上就改回勤一休一
const HR_WIDE_K = 1.5; // 全局增員目標：需求編制的倍數

/** 本俸調整幅度（%）：每 1% 抵掉每週 1 小時的超勤損失 */
const HR_PAY = [0, 5, 10, 25];
const HR_PAY_CD = 7; // 每次調整要隔幾天
const HR_PAY_CUT_MOR = 5; // 調降視為減薪的士氣事件
/** 本俸每調高 1%，每人每日局內負擔（萬元）：和一小時超勤的局內負擔相同 */
const HR_PAY_K = (HR_OT_RATE * HR_OT_DAYS * (1 - HR_OT_SUB)) / 7;
const HR_JUNIOR = 0.4; // 資淺隊員比例：時薪較低，超勤時數一少就可能領不滿
const HR_SENIOR_OK = 15; // 每週少領幾小時以內，資深隊員還不在意
const HR_INC_K = 0.6; // 每週少領 1 小時超勤，全體都在意時扣的士氣

/** 補上勤休方案欄位；舊存檔的輪休與勤中作息轉成新方案（勤二休一已取消，依作息改為勤一休一） @param {any} H */
function hrPlanEnsure(H) {
  if (!HR_PLAN[H.plan]) H.plan = !('rest' in H) || H.rest === 4 || H.rest === 6 ? 'p20' : 'p16';
  delete H.rot;
  delete H.rest;
  if (!HR_PAY.includes(H.pay)) H.pay = 0;
}
/** 目前的勤休方案 */
const hrPlan = () => HR_PLAN[hrEnsure().plan];

/** 依車輛座位算的需求編制（不看玩家自訂的目標編制） */
function hrSeatNeed() {
  // 車輛只走一遍：局本部頁面每次更新都要算，逐分隊找車在車多時很慢
  const seats = new Array(S.nst).fill(0);
  for (const u of S.units) if (u.si < S.nst && hrCounted(u)) seats[u.si] += hrNeed(u, false);
  return seats.reduce((n, k, si) => n + hrEstDef(si, k), 0);
}
/** 全市現員 */
function hrStaffN() {
  const H = hrEnsure();
  let n = 0;
  for (let si = 0; si < S.nst; si++) n += hrPortSi(si) ? 0 : H.st[si].staff;
  return n;
}
/** 實施某方案需要的現員；沒有門檻時是 0 @param {string} k */
const hrPlanNeed = (k) => Math.ceil(hrSeatNeed() * (HR_PLAN[k].need || 0));
/** 能不能選這個方案 @param {string} k */
const hrPlanOk = (k) => hrStaffN() >= hrPlanNeed(k);
/** 現員離方案所需還缺幾成（0～1）；勤一休二以門檻人數計 */
function hrShortFrac() {
  const need = hrSeatNeed() * Math.max(1, hrPlan().need || 0);
  return need ? Math.max(0, 1 - hrStaffN() / need) : 0;
}

/** 每週實際勤務時數（扣除勤中休息） */
function hrWeekHours() {
  const P = hrPlan();
  return (168 * P.r * (24 - P.rest)) / 24;
}
/** 每週做到的超勤時數（法定 40 小時以外；減班照原本的班計算） */
function hrOtWk() {
  const P = hrPlan();
  return Math.max(0, (168 * (P.otR || P.r) * (24 - P.rest)) / 24 - 40);
}
/** 每人每日超勤時數 */
const hrOtPerDay = () => hrOtWk() / 7;
/** 每週實領超勤時數（依加班費政策折算） */
const hrPaidOtWk = () => hrOtWk() * (HR_OT[hrEnsure().ot] || HR_OT.full).pay;
/** 超勤狀況：實領時數占理想的百分比（0～100） */
const hrOtPct = () => Math.min(100, Math.round((hrPaidOtWk() / HR_OT_WANT) * 100));
/** 局方對議會報告的每週超勤時數：補休可沖銷一半帳面時數 */
const hrReportedOtWk = () => Math.max(0, hrWeekHours() - 40) * (HR_OT[hrEnsure().ot] || HR_OT.full).rep;

/** 議會觀感：帳面超勤少是「有照顧隊員健康權」，超勤多則被質詢，健康措施三項以上 +1；加在議會關係回歸目標上 */
function hrCouncilFace() {
  return Math.max(-8, Math.min(10, (HR_OT_WANT - hrReportedOtWk()) / 2.5 + (hrCareN() >= 3 ? 1 : 0)));
}

/**
 * 收入對士氣的影響：超勤領滿 +4；時數減少先是資淺隊員不滿，少太多時資深隊員也不滿；上了班卻沒領到是全體不滿
 * 本俸調高先抵時數減少的損失，再抵沒領到的，還有剩才是加薪
 */
function hrPayMor() {
  const H = hrEnsure(),
    O = HR_OT[H.ot] || HR_OT.full,
    wk = hrOtWk();
  let up = H.pay || 0;
  const cut = Math.max(0, HR_OT_WANT - wk),
    less = Math.max(0, cut - up);
  up = Math.max(0, up - cut);
  const own = Math.min(wk, HR_OT_WANT) * (1 - O.pay),
    miss = Math.max(0, own - up);
  up = Math.max(0, up - own);
  const sad = HR_JUNIOR * less + (1 - HR_JUNIOR) * Math.max(0, less - HR_SENIOR_OK);
  return (less + miss < 0.5 ? HR_OT_FULL_MOR : 0) - (sad + miss) * HR_INC_K + up * 0.2 + O.mor;
}
/** 缺員時排不出假：只有同時上班人數少的方案才扣（最多 6 分） */
function hrLeaveMor() {
  if (!hrPlan().thin) return 0;
  const f = hrShortFrac() * 100;
  return Math.min(6, f * 0.3 * (f > 10 ? 1.5 : 1));
}

/** 調高本俸的每日花費（萬元） @param {number} [pay] @param {number} [staff] */
const hrPayCost = (pay, staff) =>
  (staff != null ? staff : hrStaffN()) * (pay != null ? pay : hrEnsure().pay) * HR_PAY_K;

/** 換勤休方案；門檻沒到時不能換 @param {string} k */
function hrPlanSet(k) {
  const H = hrEnsure();
  if (!HR_PLAN[k] || H.plan === k) return;
  if (!hrPlanOk(k)) {
    msg = HR_PLAN[k].n + '要先補人：現員 ' + hrStaffN() + '，需要 ' + hrPlanNeed(k) + ' 人';
    return;
  }
  hrPlanTo(k);
  msg =
    '勤休改為「' +
    HR_PLAN[k].n +
    '」：每週勤務 ' +
    Math.round(hrWeekHours()) +
    ' 小時，預估每日超勤費 ' +
    fmtMoney(Math.round(hrOtLocal()));
}
/** 記下換方案的日子（輿情與新聞用） @param {string} k */
function hrPlanTo(k) {
  const H = hrEnsure();
  H.planOld = H.plan;
  H.plan = k;
  H.planDay = S.day;
  H.planLow = 0;
  hrDirty();
}
/** 調整本俸 @param {number} v */
function hrPaySet(v) {
  const H = hrEnsure();
  if (!HR_PAY.includes(v) || v === H.pay) return;
  const wait = hrPayWait();
  if (wait) {
    msg = '本俸剛調整過，' + wait + ' 天後才能再調';
    return;
  }
  const cut = v < H.pay;
  H.payOld = H.pay;
  H.pay = v;
  H.payDay = S.day;
  if (cut) hrMoraleEv(-HR_PAY_CUT_MOR, '本俸調降');
  msg =
    (v ? '本俸調整為 +' + v + '%，每日約 ' + fmtMoney(Math.round(hrPayCost())) : '本俸恢復原本標準') +
    (cut ? '。隊員覺得被減薪，士氣下滑' : '');
}
/** 還要幾天才能再調本俸 */
const hrPayWait = () => {
  const H = hrEnsure();
  return H.payDay ? Math.max(0, H.payDay + HR_PAY_CD - S.day) : 0;
};

/** 每日：付本俸調高的部分、檢查勤一休二的人力 */
function hrPlanDaily() {
  const H = hrEnsure();
  const due = Math.round(hrPayCost());
  if (due > 0) {
    const paid = Math.min(due, Math.max(0, Math.floor(S.money)));
    S.money -= paid;
    if (paid) acctLog('basePay', -paid);
    if (paid < due) H.short = 1;
  }
  if (!H.offDay && hrPlanOk('off2')) H.offDay = S.day;
  const need = hrPlanNeed(H.plan) * HR_PLAN_KEEP;
  if (H.plan !== 'off2' || hrStaffN() >= need) {
    H.planLow = 0;
    return;
  }
  if (!H.planLow) {
    H.planLow = S.day;
    msg = '⚠ 現員低於勤一休二所需的九成，' + HR_PLAN_GRACE + ' 天內沒補上會改回勤一休一';
  } else if (S.day >= H.planLow + HR_PLAN_GRACE) {
    hrPlanTo('p20');
    msg = '⚠ 人力撐不起勤一休二，已改回勤一休一 20/4';
  }
}
