// 派遣席負荷：每一席派出一件案件後，要花一段時間核對車組、通聯與追蹤，這段時間不能接下一件
// 分隊越多，每件要比對的車隊與轄區越多，佔席時間越長（開局 12 秒，51 隊約 36 秒）
// 開局 1 席剛好顧得過來；51 隊的案量建議 6 席。席位全忙時，新案件排隊等派遣，嚴重的先派
// （玩家自己派車不佔席；只讀寫 S.cc，不用亂數）
'use strict';
const CC_JOB_T = 12; // 開局規模下，派出一件案件的佔席秒數
const CC_JOB_NET = 2; // 51 隊時佔席時間增加的比例
const CC_JOB_REFILL = 6; // 補派一次
const CC_JOB_DUTY = 4; // 指派一件公務
const CC_LATE_S = 20; // 因滿線等超過幾秒算「等候過久」
const CC_UTIL = 0.65; // 建議席數以忙線率六成五估算，留餘裕給大型災害
const CC_SEATS_MAX = 6;

/** 派出一件案件的佔席秒數 */
function ccJobT() {
  const f = Math.max(0, (S.nst | 0) - NST0) / Math.max(1, SPOT.length - NST0);
  const cur = S.sday && S.sday.cur;
  // 開設應變中心：各局處分擔通報與追蹤，每席更快騰出手
  // 臨危受命：派遣系統老舊，核對與通聯都慢一倍（S.cc.old，換新系統後清除）
  return CC_JOB_T * (S.cc.old ? 2 : 1) * (1 + CC_JOB_NET * f) * (cur && cur.prep && cur.prep.eoc ? SDAY_EOC_JOB : 1);
}

/** 各席忙到什麼時候（清掉已經空下來的） */
function ccBusy() {
  const cc = S.cc;
  // 讀檔後時間會回到當天開頭，過遠的時間視為無效
  cc.busy = (Array.isArray(cc.busy) ? cc.busy : []).filter((t) => t > S.t && t < S.t + 120);
  return cc.busy;
}

/** 目前空著的席數 */
function ccFree() {
  return Math.max(0, (S.cc.disp | 0) - ccBusy().length);
}

/** 佔用一席 sec 秒（派遣員士氣影響快慢） */
function ccTake(sec, m) {
  ccBusy().push(S.t + sec * ccPaceMult(m));
}

/** 派遣順位：危急個案與大型災害先派，其餘照進線先後 */
function ccOrder() {
  const pri = (inc) => {
    const d = KIND[inc.k] || {};
    return (isEmsCritical(inc) ? 2 : 0) + (d.lv || 0) + (d.big ? 1 : 0);
  };
  return S.inc
    .map((inc, i) => ({ inc, i, p: pri(inc) }))
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.inc);
}

/** 已派給這件案件的車數（含出勤途中） */
function ccUnits(inc) {
  let n = 0;
  for (const u of S.units) if (u.inc === inc.id) n++;
  return n;
}

/** 記錄因滿線才延後派出的案件 */
function ccNoteWait(inc) {
  if (inc.ccHold === undefined) return;
  const w = S.t - inc.ccHold;
  delete inc.ccHold;
  if (w < CC_LATE_S) return;
  const cc = S.cc;
  if (cc.lateD !== S.day) {
    cc.lateD = S.day;
    cc.lateN = 0;
  }
  cc.lateN = (cc.lateN || 0) + 1;
}

/** 某一天因滿線等候過久的案件數 */
function ccLateN(day) {
  return S.cc && S.cc.lateD === day ? S.cc.lateN || 0 : 0;
}

/** 依目前分隊數的平日案量，建議的派遣席數 */
function ccSeatsWant() {
  const gen = Math.max(SPAWN_BASE_ST, (S.nst | 0) - SPAWN_PORT_N);
  const gap = 38 / (gen / SPAWN_BASE_ST);
  return Math.max(1, Math.min(CC_SEATS_MAX, Math.ceil(ccJobT() / gap / CC_UTIL)));
}

/** 指揮中心頁：忙線與建議席數 */
function ccLoadHTML() {
  const cc = S.cc,
    wait = S.inc.filter((x) => x.ccHold !== undefined).length,
    want = ccSeatsWant(),
    late = ccLateN(S.day);
  return (
    '<div class="sub" style="margin:6px 0">派遣席負荷：忙線 <b class="mono">' +
    Math.min(cc.disp, ccBusy().length) +
    ' / ' +
    cc.disp +
    '</b>' +
    (wait ? '，<b style="color:var(--red)">' + wait + ' 件等候派遣</b>' : '') +
    (late ? '，今天有 ' + late + ' 件因滿線等超過 ' + CC_LATE_S + ' 秒' : '') +
    '。派出一件約佔席 ' +
    Math.round(ccJobT()) +
    ' 秒' +
    (cc.old ? '（派遣系統老舊，加倍）' : '') +
    '，' +
    S.nst +
    ' 隊的平日案量建議 <b class="mono" style="color:' +
    (cc.disp < want ? 'var(--amb)' : 'var(--grn)') +
    '">' +
    want +
    ' 席</b>。你親自派車不佔席。</div>'
  );
}
