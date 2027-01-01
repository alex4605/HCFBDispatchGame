// 局長任期制：一任 4 個施政年度、每年度市長訂 3 項施政目標，年終考核決定隔年預算與連任
// 經費壓力：年度預算「用多少編多少」（執行率低、目標沒達成 → 明年預算縮編）；年終結餘超過保留額的部分繳回市庫
// 議會關係過低時凍結特別預算、年終考核刪減員額
'use strict';

const TERM_YR = 15; // 一個施政年度（遊戲天數）
const TERM_YRS = 4; // 一任四個年度
const TERM_KEEP_D = 5; // 年終可保留約幾天份的公務預算，超出部分依比例繳回
const TERM_RET = 0.5; // 超出保留額的結餘繳回比例
const TERM_FREEZE_POL = 20; // 議會關係低於此值：特別預算凍結、年終刪減員額
const TERM_MUL_MIN = 0.75;
const TERM_MUL_MAX = 1.2;

/** 施政目標：t(yr) 為門檻、v(y) 為目前數值、fmt 為顯示格式 */
const TERM_GOALS = {
  arr: {
    n: '到場時效達成率',
    t: (yr) => 0.7 + 0.03 * (yr - 1),
    v: (y) => {
      const W = kpiRange(y.d0, S.day - 1);
      return W.n >= 10 ? W.rate : null;
    },
    fmt: (x) => Math.round(x * 100) + '%',
  },
  pub: {
    n: '民意',
    t: (yr) => 60 + 4 * (yr - 1),
    v: () => pubGet(),
    fmt: (x) => String(Math.round(x)),
  },
  mor: {
    n: '隊員士氣',
    t: (yr) => 62 + 2 * (yr - 1),
    v: () => (S.hr && typeof S.hr.morale === 'number' ? S.hr.morale : 70),
    fmt: (x) => String(Math.round(x)),
  },
  hp: {
    n: '隊員健康',
    t: (yr) => 60 + 2 * (yr - 1),
    v: () => hrHealth(),
    fmt: (x) => String(Math.round(x)),
  },
  pol: {
    n: '議會關係',
    t: (yr) => 45 + 3 * (yr - 1),
    v: () => (S.hz && S.hz.rel ? S.hz.rel.pol : 50),
    fmt: (x) => String(Math.round(x)),
  },
  nst: {
    n: '年度內新設分隊',
    t: () => 1,
    v: (y) => Math.max(0, (S.nst | 0) - y.nst0),
    fmt: (x) => x + ' 隊',
  },
  exec: {
    n: '預算執行率',
    t: () => 0.85,
    v: (y) => termExec(y).rate,
    fmt: (x) => Math.round(x * 100) + '%',
  },
  lodd: {
    n: '零因公殉職／死亡',
    t: () => 0,
    v: (y) => {
      const L = lodEnsure().tot;
      return (L.lodd | 0) + (L.death | 0) - y.lod0;
    },
    fmt: (x) => x + ' 件',
    low: true,
  },
};

/** 市長：各有一項必列的施政重點（also 為第二項） */
const TERM_MAYORS = [
  { n: '林市長', pref: 'arr', d: '重視到場時效，常拿各區救護車到場時間質詢局長' },
  { n: '陳市長', pref: 'pub', d: '民調出身，在意市民觀感與網路聲量' },
  { n: '黃市長', pref: 'exec', d: '財經背景，預算編了就要用在刀口上' },
  { n: '吳市長', pref: 'nst', d: '主打偏鄉均衡，要求消防分隊布點' },
  { n: '蔡市長', pref: 'pol', d: '議會出身，要求局處跟議會好好溝通' },
  { n: '許市長', pref: 'mor', also: 'hp', d: '基層公務員出身，關心第一線勞動條件' },
];

function termRoll(a, b) {
  return hrMoodRoll(a, b);
}

/** 年度預算執行率：支出 ÷ 公務＋特別預算收入（年終繳回不計） */
function termExec(y) {
  const tot = (S.acct && S.acct.tot) || {};
  const a0 = y.acct0 || {};
  const dv = (k) => (tot[k] || 0) - (a0[k] || 0);
  const inc = Math.max(0, dv('budget') + dv('special'));
  let out = 0;
  for (const k in tot) if (k !== 'ret') out += Math.max(0, -dv(k));
  return { inc, out, rate: inc > 0 ? Math.min(1.5, out / inc) : 1 };
}

/** 局長上任的第一個年度 */
const termFirstYear = (T) => T.n === 1 && T.yr === 1;

/** 為新年度挑 3 項目標：市長重點必列，另抽兩項 */
function termPickGoals(T) {
  const rb = rbGoals(T);
  if (rb) return rb.slice();
  const M = TERM_MAYORS[T.mayor] || TERM_MAYORS[0];
  // 新設分隊要 4,800 萬：上任第一年就算一毛不花，也要到年底才勉強存得到，所以第一年不列
  const can = (/** @type {string} */ k) => k !== 'nst' || !termFirstYear(T);
  const keys = Object.keys(TERM_GOALS).filter((k) => k !== M.pref && can(k) && !TERM_GOALS[k].rb);
  const out = can(M.pref) ? [M.pref] : [];
  if (M.also) out.push(...keys.splice(keys.indexOf(M.also), 1));
  let i = 0;
  while (out.length < 3 && keys.length) {
    const j = Math.floor(termRoll(((S.seed || 0) | 0) * 31 + T.n * 7 + T.yr, 40 + i++) * keys.length);
    out.push(keys.splice(j, 1)[0]);
  }
  return out;
}

function termNewYear(T, d0) {
  const L = lodEnsure().tot;
  T.y = {
    d0,
    nst0: S.nst | 0,
    acct0: Object.assign({}, (S.acct && S.acct.tot) || {}),
    lod0: (L.lodd | 0) + (L.death | 0),
    goals: [],
  };
  T.y.goals = termPickGoals(T);
}

function termEnsure() {
  if (!S.term || typeof S.term !== 'object' || !S.term.y || !S.term.y.goals.length) {
    const d0 = S.day <= 2 ? 1 : S.day;
    const T = {
      n: 1,
      mayor: Math.floor(termRoll((S.seed || 0) | 0, 77) * TERM_MAYORS.length),
      yr: 1,
      met: 0,
      d0,
      budMul: 1,
      cut: 0,
      log: [],
      out: null,
      y: { d0, nst0: 0, acct0: {}, lod0: 0, goals: [] },
    };
    S.term = T;
    termNewYear(T, T.d0);
  }
  const T = S.term;
  if (!Array.isArray(T.log)) T.log = [];
  // 舊存檔第一年已經抽到新設分隊、還沒蓋的：重抽
  if (termFirstYear(T) && T.y.goals.includes('nst') && (S.nst | 0) <= T.y.nst0) T.y.goals = termPickGoals(T);
  if (!(T.budMul > 0)) T.budMul = 1;
  return T;
}

/** 目前各目標進度 */
function termGoalState(T) {
  T = T || termEnsure();
  return T.y.goals.map((k) => {
    const G = TERM_GOALS[k];
    const t = G.t(T.yr);
    const v = G.v(T.y);
    const ok = v == null ? true : G.low ? v <= t : v >= t;
    return { k, n: G.n, t, v, ok, na: v == null, tS: G.fmt(t), vS: v == null ? '案件不足' : G.fmt(v) };
  });
}

/** 距年終考核天數（0 表示今天結束後就考核） */
function termDaysLeft(T) {
  T = T || termEnsure();
  return Math.max(0, T.y.d0 + TERM_YR - 1 - S.day);
}

/** 年終結餘：保留額與應繳回金額 */
function termReturnQuote() {
  const g = econDailyBudget(S.day, S.rep, S.nst).gross;
  const keep = Math.round(g * TERM_KEEP_D);
  const over = Math.max(0, Math.floor(S.money) - keep);
  return { keep, ret: Math.round(over * TERM_RET) };
}

/** 年終考核 */
function termReview(T) {
  const gs = termGoalState(T);
  const met = gs.filter((g) => g.ok).length;
  const miss = gs.length - met;
  const ex = termExec(T.y);
  const pol = S.hz && S.hz.rel ? S.hz.rel.pol : 50;
  // 「用多少編多少」：執行率 100% 且目標全達 → ×1.2；執行率三成、目標全沒達成 → 約 ×0.88
  let mul = 0.8 + 0.25 * Math.min(1, ex.rate) + 0.05 * met;
  const R = termReturnQuote();
  if (R.ret > 0) {
    S.money -= R.ret;
    acctLog('ret', -R.ret);
  }
  // 議會關係過低：刪減員額（先刪派遣台加聘人力）
  let cut = '';
  if (pol < TERM_FREEZE_POL) {
    const cc = S.cc;
    if (cc && (cc.disp | 0) > 1) {
      cc.disp--;
      cut = '派遣員員額 -1';
    } else if (cc && (cc.nurse | 0) > 0) {
      cc.nurse--;
      cut = '分流護理師員額 -1';
    } else {
      mul -= 0.05;
      cut = '人事費刪減 5%';
    }
    T.cut = (T.cut | 0) + 1;
  }
  T.budMul = Math.round(Math.max(TERM_MUL_MIN, Math.min(TERM_MUL_MAX, mul)) * 100) / 100;
  repAdd(met * 3 - miss * 3, '市長年度考核');
  polAdd(met * 2 - miss * 2);
  T.met += met;
  const row = {
    n: T.n,
    yr: T.yr,
    day: S.day - 1,
    met,
    goals: gs.map((g) => ({ k: g.k, ok: g.ok ? 1 : 0, v: g.vS, t: g.tS })),
    exec: Math.round(ex.rate * 100),
    ret: R.ret,
    mul: T.budMul,
    cut,
  };
  T.log.unshift(row);
  if (T.log.length > 12) T.log.length = 12;
  const M = TERM_MAYORS[T.mayor] || TERM_MAYORS[0];
  const head = '第 ' + T.yr + ' 年度考核：施政目標達成 ' + met + '/' + gs.length;
  const det =
    '執行率 ' +
    row.exec +
    '%，明年預算 ×' +
    T.budMul.toFixed(2) +
    (R.ret ? '；結餘繳回 -' + fmtMoney(R.ret) : '') +
    (cut ? '；議會關係過低，' + cut : '');
  if (T.yr >= TERM_YRS) {
    const pub = pubGet();
    const max = TERM_YRS * 3;
    const stay = T.met >= Math.ceil(max * 0.55) || (T.met >= Math.ceil(max * 0.4) && pub >= 65);
    row.end = stay ? 'stay' : 'out';
    if (stay) {
      const old = T.mayor;
      T.n++;
      T.mayor =
        (old + 1 + Math.floor(termRoll(T.n, (S.seed || 0) | 0) * (TERM_MAYORS.length - 1))) % TERM_MAYORS.length;
      T.yr = 1;
      T.met = 0;
      T.d0 = S.day;
      termNewYear(T, S.day);
      const NM = TERM_MAYORS[T.mayor];
      councilNoteT(
        head + '｜任期屆滿，獲' + NM.n + '續聘為第 ' + T.n + ' 任局長',
        det + '。新市長' + NM.d + '。',
        'good',
      );
      // 主秘的話（僅顯示，不影響模擬）
      secTermRenewSay();
    } else {
      T.out = { day: S.day - 1, met: T.met, max, mayor: M.n };
      S.over = true;
      councilNoteT(head + '｜任期屆滿，' + M.n + '未續聘', det, 'warn');
    }
    return row;
  }
  T.yr++;
  termNewYear(T, S.day);
  councilNoteT(head, det, met >= 2 ? 'good' : 'warn');
  return row;
}

function councilNoteT(t, d, tone) {
  councilNote(t, d, tone);
}

/** 換日後呼叫（在撥入公務預算之前） */
function termDaily() {
  const T = termEnsure();
  if (T.out) return;
  if (S.day >= T.y.d0 + TERM_YR) termReview(T);
}

/** 議會關係過低時特別預算凍結 */
function termSpbFrozen() {
  const pol = S.hz && S.hz.rel ? S.hz.rel.pol : 50;
  return pol < TERM_FREEZE_POL;
}

/** 主任秘書提醒：考核前 3 天還有沒達成的目標 */
function termChiefHint() {
  const T = termEnsure();
  if (T.out) return '';
  const left = termDaysLeft(T);
  if (left > 3) return '';
  const bad = termGoalState(T).filter((g) => !g.ok);
  if (!bad.length) return '';
  return (
    '局長，再 <b class="mono">' +
    (left + 1) +
    '</b> 天就是第 ' +
    T.yr +
    ' 年度考核，「' +
    bad.map((g) => g.n).join('」「') +
    '」還沒達標。'
  );
}
