// 局長日報：每天換日結算後，整理昨天的案件、經費與評鑑變化、市長目標進度，以及最多三項預警
// 只讀取各系統現況，寫入 S.dayRep（近 7 天），不用亂數、不影響模擬
'use strict';
const DAYREP_KEEP = 7;

function dayRepSnap() {
  return {
    day: S.day,
    rep: S.rep,
    money: S.money,
    pub: pubGet(),
    mor: S.hr ? S.hr.morale : 70,
    pol: S.hz && S.hz.rel ? S.hz.rel.pol : 50,
  };
}

/** 續聘判斷：已達成、目前達標中、門檻（與 termReview 相同的規則） */
function dayRepTerm() {
  const T = termEnsure(),
    max = TERM_YRS * 3,
    pub = pubGet();
  const gs = termGoalState(T);
  const need = pub >= 65 ? Math.ceil(max * 0.4) : Math.ceil(max * 0.55);
  const now = gs.filter((g) => g.ok).length;
  // 本年度之後還剩幾個年度，每年最多三項
  const rest = (TERM_YRS - T.yr) * 3;
  // 平均每年要達成幾項才夠；目前步調低於這個數就預警
  const pace = (need - T.met) / Math.max(1, TERM_YRS - T.yr + 1);
  const st = T.met >= need ? 'safe' : T.met + 3 + rest < need ? 'lost' : now >= pace ? 'ok' : 'risk';
  return { yr: T.yr, met: T.met, need, now, st, left: termDaysLeft(T) + 1, gs };
}

/** 預警：依急迫程度排序，最多三項；go 為局本部分頁或訓練中心保養廠 */
function dayRepWarn(rep, tm, d) {
  /** @type {Array<{p:number, s:string, go:string, b:string}>} */
  const w = [];
  const H = S.hr;
  if (rep.rep1 < 40) w.push({ p: 9, s: '評鑑只剩 ' + rep.rep1 + '，歸零就會失去指揮權。', go: 'insp', b: '督察室' });
  if (S.money < 0 || (H && H.short))
    w.push({ p: 8, s: '經費不足，超勤費發不完，士氣會下滑。', go: 'acct', b: '會計人事室' });
  if (tm.st === 'risk' || tm.st === 'lost')
    w.push({
      p: tm.left <= 5 ? 7 : 4,
      s:
        (tm.st === 'lost' ? '照規則已達不到續聘門檻，除非民意回升到 65。' : '照目前步調，任期結束可能不獲續聘。') +
        '本任已達成 ' +
        tm.met +
        ' 項，需要 ' +
        tm.need +
        ' 項。',
      go: 'city',
      b: '市政府',
    });
  const ev = S.sday && (S.sday.cur || (S.sday.sched && !S.sday.sched.hide ? S.sday.sched : null));
  if (ev && ev.comp) {
    const nx = S.sday.cur ? sdayCompNext(ev) : [ev.k, ev.lv];
    if (nx)
      w.push({
        p: 7,
        s: sdayEvName(ev) + '：下一波是' + sdayName(nx[0], nx[1]) + '，應變措施可先啟動。',
        go: 'mgmt',
        b: '災害管理科',
      });
  }
  const late = ccLateN(d),
    want = ccSeatsWant();
  if (late > 0)
    w.push({
      p: late >= 3 ? 6 : 3,
      s:
        '昨天有 ' +
        late +
        ' 件因派遣席滿線而延後派車' +
        (S.cc.disp < want ? '，建議增到 ' + want + ' 席（目前 ' + S.cc.disp + ' 席）。' : '。'),
      go: 'cc',
      b: '指揮中心',
    });
  if (rep.pol1 < 25)
    w.push({ p: 5, s: '議會關係 ' + rep.pol1 + '，低於 20 會凍結特別預算並刪減員額。', go: 'council', b: '市議會' });
  if (rep.pub1 - rep.pub0 <= -5)
    w.push({ p: 4, s: '民意一天掉了 ' + (rep.pub0 - rep.pub1) + ' 點。', go: 'sec:goal', b: '秘書室' });
  const low = lgLow();
  if (low.length)
    w.push({
      p: low.some(lgOut) ? 6 : 3,
      s: '後勤' + low.map((k) => LG_K[k].n).join('、') + '庫存不到 ' + LG_LOW_D + ' 天份。',
      go: 'mgmt:lg',
      b: '災害管理科',
    });
  const A = depotAutoCfg(),
    worn = depotWornOut().length;
  if (worn && !A.rep) w.push({ p: 2, s: '有 ' + worn + ' 輛車大修已無效益，需要核定汰換。', go: 'depot', b: '保養廠' });
  return w.sort((a, b) => b.p - a.p).slice(0, 3);
}

/** 換日結算完成後呼叫 */
function dayRepDaily() {
  const D = S.dayRep && Array.isArray(S.dayRep.list) ? S.dayRep : (S.dayRep = { b: null, list: [] });
  const b = D.b,
    n = dayRepSnap(),
    d = S.day - 1;
  const why = repWhyList();
  S.repWhy = {};
  D.b = n;
  if (!b) return;
  const st = statsEnsure().days.find((x) => x.day === d) || { ok: 0, fail: 0 };
  const K = kpiRange(d, d);
  const T = termEnsure();
  const yr = T.log[0] && T.log[0].day === d ? T.log[0] : null;
  /** @type {Record<string, any>} */
  const rep = {
    day: d,
    ok: st.ok,
    fail: st.fail,
    rate: K.n ? Math.round(K.rate * 100) : null,
    rep0: Math.round(b.rep),
    rep1: Math.round(n.rep),
    why,
    money0: Math.round(b.money),
    money1: Math.round(n.money),
    pub0: Math.round(b.pub),
    pub1: Math.round(n.pub),
    pol1: Math.round(n.pol),
    ovh: S.depotAuto && S.depotAuto.day === d ? S.depotAuto.n : 0,
    yr: yr ? { met: yr.met, all: yr.goals.length } : null,
    ems: null,
    term: null,
    warn: [],
  };
  const wk = emsWkFresh();
  if (wk) {
    const c = emsWkTop(wk)[0];
    rep.ems = emsWkSum(wk) + (c ? '。最常見原因：' + EMS_WK_CAUSE[c[0]].n : '');
  }
  const tm = dayRepTerm();
  rep.term = {
    yr: tm.yr,
    met: tm.met,
    need: tm.need,
    st: tm.st,
    left: tm.left,
    gs: tm.gs.map((g) => ({ k: g.k, n: g.n, v: g.vS, t: g.tS, ok: g.ok ? 1 : 0, na: g.na ? 1 : 0 })),
  };
  rep.warn = dayRepWarn(rep, tm, d).map((x) => ({ s: x.s, go: x.go, b: x.b }));
  D.list.unshift(rep);
  if (D.list.length > DAYREP_KEEP) D.list.length = DAYREP_KEEP;
}
