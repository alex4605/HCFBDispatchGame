// 演唱會：三個等級的規模、事前準備的效果、場館駐點、延期與中止、結算、存檔讀回
'use strict';
const { check, createAppSandbox } = require('./harness.js');

/** 測試用：排一場指定等級的場次在今天 */
const MK = `
  const mk = (lv, id, prep) => {
    S.show = { n: id, next: { id, lv, v: lv ? 'stad' : 'dome', act: SHOW_ACTS[lv][0], ppl: SHOW_LV[lv].ppl[1], day: S.day, ann: S.day, prep: prep || {} }, log: [] };
    S.show.next.vn = showVenue(S.show.next).n;
    return S.show.next;
  };
  const T = (x) => SHOW_H.map((h) => showAt(x.day, h));
  const ALL = { med: 1, route: 1, flow: 1, sec: 1, lang: 1 };
`;

const lv = createAppSandbox({ seed: 3 }).run(`(() => {
  ${MK}
  const o = {};
  const cnt = (lv, prep) => {
    let n = 0, sec = 0, crush = 0, atk = 0, low = 0;
    for (let i = 1; i <= 300; i++) {
      const x = mk(lv, i, prep), Q = showEvents(x, T(x));
      n += Q.filter((e) => !e.done).length;
      sec += Q.filter((e) => SHOW_SEC.includes(e.c)).length;
      crush += Q.filter((e) => e.c === SHOW_CRUSH).length;
      atk += Q.filter((e) => e.c === SHOW_ATK).length;
      low += Q.filter((e) => e.c.lv > lv).length;
    }
    return { n: n / 300, sec: sec / 300, crush: crush / 300, atk, low };
  };
  o.plain = [0, 1, 2].map((l) => cnt(l));
  o.prep = [0, 1, 2].map((l) => cnt(l, ALL));
  return o;
})()`);
const [p0, p1, p2] = lv.plain;
check(
  '567. 演唱會等級越高，案件、維安事件與推擠越多；一般場次沒有維安事件，只有國際知名才可能遭攻擊',
  p0.n < p1.n && p1.n < p2.n && !p0.sec && p1.sec > 0.2 && p2.sec > p1.sec && p0.crush < p2.crush && !p0.atk && !p1.atk && p2.atk > 0 && !(p0.low + p1.low + p2.low), // prettier-ignore
  lv.plain,
);
check(
  '568. 事前準備讓案件、維安事件與推擠都變少',
  lv.prep.every((q, i) => q.n < lv.plain[i].n && q.sec <= lv.plain[i].sec && q.crush < lv.plain[i].crush),
  lv.prep,
);

const run = createAppSandbox({ seed: 4 }).run(`(() => {
  ${MK}
  const o = {};
  S.spawn = 1e9; S.sday = null;
  const x = mk(2, 7);
  S.money = 5000;
  const h = showHTML();
  o.buttons = Object.keys(SHOW_PREP).every((k) => h.includes('data-showprep="' + k + '"'));
  const m0 = S.money;
  for (const k in SHOW_PREP) showPrep(k);
  showPrep('med');
  o.paid = m0 - S.money === Object.values(SHOW_PREP).reduce((a, P) => a + P.c[2], 0);
  S.money = 0; delete x.prep.med; showPrep('med'); o.poor = !x.prep.med;
  const go = (h) => { S.t = showAt(x.day, h) + 0.01; showStep(); };
  go(13); o.wait = !x.live;
  go(14); o.start = !!x.live && showPhase(x) === 0;
  o.lock = (S.money = 999, showPrep('med'), !x.prep.med);
  const sev = {};
  for (const [h, k] of [[14.5, 'in'], [20, 'on'], [22.01, 'out']]) { go(h); sev[k] = showJams()[0].sev; }
  o.jam = sev.out > sev.in && sev.in > sev.on;
  o.duty = S.duties.some((d) => d.id === x.live.duty && d.ax !== undefined);
  // 駐點水箱車在場時，特效灼傷由現場處理
  const u = S.units[0], n = S.inc.length, md = x.live.med;
  u.st = 'duty'; u.duty = x.live.duty;
  showFire(x, { c: SHOW_CASES.find((c) => c.fire) });
  o.standby = S.inc.length === n && x.live.med === md + 1;
  S.inc.length = 0;
  // 每一種案件與事件都真的成案，案類與內容正確
  o.cases = [...SHOW_CASES, ...SHOW_SEC, SHOW_CRUSH, SHOW_ATK].filter((c) => {
    S.inc.length = 0;
    u.st = 'idle';
    const ok = showFire(x, { c }), i = S.inc[0];
    return !(ok && i && i.k === c.k && i.show === x.id && (!c.nm || i.nm === c.nm));
  }).map((c) => c.nm || c.ln[0]);
  // 結算
  S.inc.length = 0; x.live.q = []; x.live.ok = 9; x.live.fail = 1;
  const m1 = S.money;
  go(24);
  o.settle = S.show.log[0].grade === 'A' && S.money === m1 + SHOW_LV[2].pay && S.show.next.id !== x.id && S.show.next.day > S.day;
  o.log = showHTML().includes('最近的場次');
  return o;
})()`);
check(
  '569. 演唱會從準備、進場到結算：費用、時段回堵、駐點、每種案件成案與協力金都正確',
  Object.entries(run).every(([k, v]) => (k === 'cases' ? !v.length : v)),
  run,
);

const odd = createAppSandbox({ seed: 5 }).run(`(() => {
  ${MK}
  const o = {};
  S.spawn = 1e9; S.sday = null;
  // 預警中的颱風：延期，準備保留
  let x = mk(1, 3, { med: 1 });
  sdaySchedule('typhoon', 0, true);
  S.t = showAt(x.day, 14) + 0.01; showStep();
  o.late = !x.live && x.day === S.day + SHOW_LATE_D && x.prep.med === 1;
  // 演出中發生地震：中止，進場與演出的事件取消，散場案件照樣發生
  S.sday = null; x = mk(2, 5);
  showStep(); o.start = !!x.live;
  S.t = showAt(x.day, 20);
  while (x.live.q.length && x.live.q[0].t < S.t) x.live.q.shift();
  S.sday = { cur: { k: 'quake', lv: 0, t1: S.t + 90, prep: {}, st: {} } };
  const out = x.live.q.filter((e) => e.c.ph === 2).length;
  showStep();
  o.stop = x.live.stop === 1 && showPhase(x) === 2 && x.live.q.length <= out && x.live.q.every((e) => e.c.ph === 2 && e.t <= x.live.t[3]);
  // 讀檔：當天重新開始，跨日的排下一場
  const S0 = S.show;
  showAfterLoad(); o.load = !S0.next.live && S0.next.id === 5;
  S0.next.live = { t: [0, 0, 0, 0], q: [], ok: 0, fail: 0, med: 0 }; S0.next.day = S.day - 1;
  showAfterLoad(); o.next = S0.next.id === 6 && !S0.next.live && S0.next.day > S.day;
  // 排場次：前期沒有國際級，久了一定出現
  const W = { n: 0, next: null, log: [] }, lvs = [], d0 = S.day;
  for (let i = 0; i < 40; i++) {
    showPlan(W);
    const y = W.next;
    lvs.push([y.day, y.lv]);
    if (y.ann < S.day || (y.lv === 2 && y.v !== 'stad') || (y.v === 'dome' && y.ppl > SHOW_DOME_MAX)) o.bad = 0;
    S.day = y.day; W.log.unshift(y); W.log.length = Math.min(8, W.log.length);
  }
  S.day = d0;
  o.early = lvs.every(([d, l]) => d >= 8 || l < 2);
  o.mix = [0, 1, 2].every((l) => lvs.filter((q) => q[1] === l).length >= 6);
  o.lvs = lvs.map((q) => q.join(':')).join(' ');
  return o;
})()`);
check('570. 演唱會遇災延期或中止、讀檔後重來、場次排程合理', !Object.values(odd).some((v) => !v && v !== ''), odd);
