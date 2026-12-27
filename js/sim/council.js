// ===== 議會質詢週報、特別預算、評鑑淡化 =====
// 每 7 天依上週到場 KPI 出一份週報：達標是表揚（議會關係加分、特別預算提案加成），未達標則議員質詢，局長須擇一回應
// 特別預算：評鑑（帳面政績）夠高時可向市府提案，花掉一部分評鑑換一筆經費；政績越亮眼、議會越支持，金額越高
// 評鑑代表「近期」政績：高於 100 的部分每天淡化一點，避免無限累積
'use strict';
const CWK_LEN = 7; // 週報週期（天）
const CWK_DUE = 2; // 質詢回應期限（天），逾期視為低調帶過
const CWK_PROMISE_D = 14; // 承諾增設分隊的期限（天）
const REP_FADE = 0.1; // 評鑑高於 100 的部分每日淡化比例
const SPB_MIN_REP = 130; // 提案特別預算的評鑑門檻
const SPB_COST = 25; // 提案耗用的評鑑（政績拿去換錢）
const SPB_CD = 7; // 提案冷卻（天）
const SPB_BASE = 800; // 基本金額（萬）

/** 質詢回應選項：k 代號、n 名稱、d 說明 */
const CWK_OPTS = [
  {
    k: 'st',
    n: '承諾增設分隊',
    d: '議會關係 +2；' + CWK_PROMISE_D + ' 天內成立下一個分隊再 +3、評鑑 +4，跳票則議會關係 -8、民意 -2',
  },
  { k: 'rpt', n: '提出政績與改善報告', d: '耗用評鑑 5；評鑑 120 以上（拿得出政績）議會關係 +2，否則 -1' },
  {
    k: 'hp',
    n: '說明隊員健檢成果',
    d: '須在一年內辦過健檢：隊員有體力，出勤才穩。議會關係 +1，每年度限一次',
  },
  { k: 'no', n: '低調帶過', d: '議會關係 -4、民意 -1（逾期未回應也是這個結果）' },
];

function councilEnsure() {
  if (!S.council || typeof S.council !== 'object') S.council = { cur: null, log: [], promise: null, spb: null };
  if (!Array.isArray(S.council.log)) S.council.log = [];
  return S.council;
}

/** 指定日期區間的 KPI 摘要（最差轄區只要有逾時就列）＋遠送陳情件數 */
function councilWeek(lo, hi) {
  const W = kpiRange(lo, hi, 1);
  const far = (S.emsFar || []).filter((e) => e.pol && e.day >= lo && e.day <= hi).length;
  return { ...W, late: W.n - W.ok, far };
}

/** 換日後呼叫：評鑑淡化、承諾追蹤、質詢逾期、每週出週報 */
function councilDaily() {
  const C = councilEnsure();
  if (S.rep > 100) repLose((S.rep - 100) * REP_FADE, '高評鑑自然回落');
  // 承諾增設分隊：兌現或跳票
  const P = C.promise;
  if (P) {
    if (S.nst >= P.n) {
      C.promise = null;
      polAdd(3);
      repAdd(4, '兌現設隊承諾');
      councilNote(
        '兌現承諾：' + (SPOT[P.n - 1] ? SPOT[P.n - 1].n + '分隊' : '新分隊') + '如期成立',
        '議會關係 +3、評鑑 +4',
        'good',
      );
    } else if (S.day > P.due) {
      C.promise = null;
      polAdd(-8);
      pubAdd(-2, '承諾跳票');
      councilNote('議員痛批跳票：承諾的分隊沒有成立', '議會關係 -8、民意 -2', 'warn');
    }
  }
  // 質詢逾期未回應
  if (C.cur && !C.cur.ans && S.day > C.cur.due) councilAnswer('no', true);
  if (S.day <= 1 || (S.day - 1) % CWK_LEN !== 0) return;
  const W = councilWeek(S.day - CWK_LEN, S.day - 1);
  if (W.n < KPI_MIN_N * 2) return;
  const good = W.rate >= KPI_GOAL;
  const rep = {
    day: S.day,
    wk: Math.floor((S.day - 1) / CWK_LEN),
    n: W.n,
    rate: Math.round(W.rate * 100),
    late: W.late,
    cross: W.cross,
    far: W.far,
    worst: W.worst ? { si: W.worst.si, late: W.worst.late, cross: W.worst.cross } : null,
    good: good ? 1 : 0,
    due: S.day + CWK_DUE,
    ans: good ? 'praise' : '',
  };
  C.cur = rep;
  C.log.unshift(rep);
  if (C.log.length > 8) C.log.length = 8;
  if (good) {
    polAdd(2);
    councilNote(
      '議會週報：到場時效達標，議員肯定',
      '上週 ' + W.n + ' 件，首車 ' + KPI_T + ' 秒內 ' + rep.rate + '%。議會關係 +2，本週提案特別預算金額 ×1.25。',
      'good',
    );
  } else {
    const wn = rep.worst && SPOT[rep.worst.si] ? SPOT[rep.worst.si].n + '轄區' : '部分轄區';
    councilNote(
      '議會質詢週報：' + wn + '到場太慢',
      '上週 ' +
        W.n +
        ' 件，' +
        W.late +
        ' 件首車超過 ' +
        KPI_T +
        ' 秒（達成率 ' +
        rep.rate +
        '%，目標 ' +
        Math.round(KPI_GOAL * 100) +
        '%）' +
        (W.cross ? '，' + W.cross + ' 件靠跨區支援' : '') +
        (W.far ? '，另有 ' + W.far + ' 件遠送陳情' : '') +
        '。請在 ' +
        CWK_DUE +
        ' 天內到災害管理科回應。',
      'warn',
    );
  }
}

function councilNote(title, detail, tone) {
  uiToast(title, detail, tone, 9000);
  msg = title + '（' + detail + '）';
}

/** 可以用健檢成果回應：一年內辦過，且本年度還沒用過 */
const cwkHpOk = () => hrChkOk() && !(S.day < (councilEnsure().hpDay || -99) + TERM_YR);

/** 回應質詢；auto 表示逾期自動處理 */
function councilAnswer(k, auto) {
  const C = councilEnsure();
  const R = C.cur;
  if (!R || R.ans || R.good) return false;
  if (k === 'st') {
    if (S.nst >= SPOT.length || C.promise) return false;
    C.promise = { n: S.nst + 1, due: S.day + CWK_PROMISE_D, day: S.day };
    polAdd(2);
    R.ans = 'st';
    msg = '局長承諾 ' + CWK_PROMISE_D + ' 天內增設分隊（議會關係 +2）';
  } else if (k === 'rpt') {
    const okRep = S.rep >= 120;
    repLose(5, '提出政績報告');
    polAdd(okRep ? 2 : -1);
    R.ans = 'rpt';
    msg = okRep
      ? '局長提出政績報告，議員接受說明（評鑑 -5、議會關係 +2）'
      : '政績報告說服力不足，議員不買單（評鑑 -5、議會關係 -1）';
  } else if (k === 'hp') {
    if (!cwkHpOk()) return false;
    polAdd(1);
    C.hpDay = S.day;
    R.ans = 'hp';
    msg = '局長說明年度健檢與隊員健康狀況，議員接受說明（議會關係 +1）';
  } else if (k === 'no') {
    polAdd(-4);
    pubAdd(-1, '質詢未回應');
    R.ans = 'no';
    msg = (auto ? '質詢逾期未回應' : '局長低調帶過質詢') + '（議會關係 -4、民意 -1）';
  } else return false;
  return true;
}

/** 特別預算提案的預估：可否提案、金額、原因 */
function spbQuote() {
  const C = councilEnsure();
  const last = C.spb ? C.spb.day : -99;
  const wait = Math.max(0, last + SPB_CD - S.day);
  const W = councilWeek(S.day - CWK_LEN, S.day - 1);
  const kpiF = W.n >= KPI_MIN_N ? (W.rate >= KPI_GOAL ? 1.1 : 0.9) : 1;
  const praise = C.cur && C.cur.good && S.day - C.cur.day < CWK_LEN ? 1.25 : 1;
  const polF = econPolFactor();
  const amt = Math.round((SPB_BASE + Math.max(0, S.rep - SPB_MIN_REP) * 12) * polF * kpiF * praise);
  const why = termSpbFrozen()
    ? '議會關係低於 ' + TERM_FREEZE_POL + '，特別預算遭議會凍結'
    : S.rep < SPB_MIN_REP
      ? '評鑑需達 ' + SPB_MIN_REP + '（目前 ' + Math.round(S.rep) + '）'
      : wait
        ? wait + ' 天後才能再提案'
        : '';
  return { ok: !why, why, amt, cost: SPB_COST, polF, kpiF, praise, wait };
}

/** 向市府提案特別預算：耗用評鑑換一筆經費 */
function spbRequest() {
  const Q = spbQuote();
  if (!Q.ok) return false;
  const C = councilEnsure();
  repLose(SPB_COST, '申請特別預算');
  S.money += Q.amt;
  acctLog('special', Q.amt);
  C.spb = { day: S.day, amt: Q.amt };
  msg = '市府核定特別預算 +' + fmtMoney(Q.amt) + '（耗用評鑑 ' + SPB_COST + '）';
  return true;
}
