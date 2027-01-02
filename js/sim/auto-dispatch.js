// 自動派遣的共用規則：增聘派遣員（sim.js 的 stepCC）與戰略 AI（strat-ai.js）都用這裡，打開戰術畫面不會換一套規則
// 兩邊只差在反應快慢、同時能派幾件，以及火警初派的級別由誰判斷
'use strict';

/** 還不能處理的案件：訓練、地址還沒確認、新手引導等玩家自己派 @param {any} inc */
const autoWait = (inc) => !!inc.train || !addrKnown(inc) || guideHold(inc);

/** 不自動派車：等著轉報農業局、已交給轄區善後或收整中、指揮官剛撤回車輛 @param {any} inc */
const autoNoSend = (inc) => referDue(inc) || incNoAutoDisp(inc) || (inc.rcHold || 0) > S.t;

/** 分流護理師判斷不緊急、還在問診：先等一下再派 @param {any} inc */
const autoTriage = (inc) =>
  !!inc.nurseTriage && inc.nurseTriage.nonUrgent && !inc.nurseTriage.action && S.t - inc.t0 < 18;

/** 通報電力公司、警方、海巡與環保署（加油站除外，多半不需要化災隊） @param {any} inc @param {string} who 誰代為通報 */
function autoNotify(inc, who) {
  const d = KIND[inc.k];
  if (d.pow) powCall(inc, who);
  if ((d.pol || polNeedsAuto(inc)) && inc.pol === POL_ST.none) callPol(inc);
  if (!inc.cga && cgaNeeds(inc)) cgaCall(inc, 1);
  if (EPA_K(inc.k) && inc.k !== 'gasstn' && !inc.epa && inc.rev) epaCall(inc, 1);
}

/** 初派：玩家自訂過此案類的 ARR 就依 ARR，否則火警派分級編組；再依需求補足 @param {any} inc @param {number} lv 火警級別 */
function autoFirst(inc, lv) {
  const d = KIND[inc.k];
  if (arrCustom(arrKey(inc))) {
    arrSend(inc);
    reindex();
  } else if (d.cls === '火警' && !d.wild && !d.road && !inc.al) {
    sendLv(inc, lv);
    reindex();
  }
  auto(inc);
  reindex();
}
