// 勤休、健康與待遇的現況摘要：輿情、新聞、信件、秘書與分隊建言共用，先看原因再選台詞
// 只讀狀態、不寫入存檔、不呼叫 rng()
'use strict';

/** 幾天內算「剛發生」 @param {number} [d] */
const hrFresh = (d) => !!d && S.day - d >= 0 && S.day - d <= 1;

/** 諮商人次加總 @param {number} a @param {number} [b] */
const hrAnonSum = (a, b) =>
  hrEnsure()
    .anonLog.slice(a, b)
    .reduce((x, y) => x + y, 0);

/**
 * 目前隊員最在意什麼
 * long 工時長、low 超勤領不滿（本俸沒補回來）、cap 上了班卻沒領到、short 缺員排不到假、thin 方案本身讓假更難排、fires 火場密集
 */
function hrVoice() {
  const H = hrEnsure(),
    care = H.careDay || {};
  return {
    plan: H.plan,
    planOld: H.planOld || '',
    /** 剛換方案 */
    planNew: hrFresh(H.planDay),
    /** 換過方案（不是開局的樣子） */
    changed: !!H.planDay,
    long: hrReportedOtWk() >= 25 || !!H.stop,
    low: HR_OT_WANT - hrOtWk() - H.pay > 1,
    cap: H.ot !== 'full',
    short: hrShortFrac() > 0.02,
    thin: !!hrPlan().thin,
    fires: hrLoadPts() >= 14,
    hp: Math.round(hrHealth()),
    pay: H.pay,
    payUp: hrFresh(H.payDay) && H.pay > (H.payOld || 0),
    payCut: hrFresh(H.payDay) && H.pay < (H.payOld || 0),
    /** 剛湊齊勤一休二的人 */
    offReady: H.plan !== 'off2' && hrFresh(H.offDay),
    /** 最近兩天有車因人力不足開不出去 */
    noCrew: hrFresh(H.noCrewDay),
    gearNew: hrFresh(H.gearDay),
    /** 剛開辦、已經辦過的健康措施 */
    chkNew: !!H.care.chk && hrFresh(care.chk),
    chk: hrChkOk(),
    anon: !!H.care.anon,
    anonDays: H.care.anon ? S.day - (care.anon || S.day) : 0,
    /** 近 7 天諮商人次比前 7 天多 */
    anonUp: H.anonLog.length >= 14 && hrAnonSum(-7) > hrAnonSum(-14, -7),
    wash: !!H.care.wash,
    exh: hrExhFrac() >= 1,
  };
}
