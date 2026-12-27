// 勤休方案、隊員健康、超勤與本俸、健康措施
'use strict';

const { check, createAppSandbox } = require('./harness.js');

const plan = createAppSandbox({ seed: 22 }).run(`(() => {
  const H = hrEnsure();
  // 舊存檔：輪休＋勤中作息轉成新方案，勤二休一一律改為勤一休一
  const old = [['d1', 4], ['d1', 8], ['d2', 4], ['d2', 8], ['d1', 6]].map(([rot, rest]) => {
    delete H.plan; H.rot = rot; H.rest = rest;
    hrEnsure();
    return H.plan + ('rot' in H || 'rest' in H ? '!' : '');
  });
  H.plan = 'p20';
  // 人數相同時四種方案的健康、超勤、議會觀感、士氣目標
  const fill = (n) => { for (let i = 0; i < S.nst; i++) H.st[i].staff = H.st[i].auth = hrPortSi(i) ? 0 : Math.ceil(hrEstGet(i).def * n); };
  const at = (k, n, pay = 0, ot = 'full') => {
    fill(n); H.plan = k; H.pay = pay; H.ot = ot; H.hp = -1;
    const M = hrMoraleTarget();
    const r = { hp: Math.round(hrHealth()), ot: hrOtPct(), face: hrCouncilFace(), t: M.t, thin: M.parts.thin, on: hrTotals().on, cost: hrOtLocal() };
    H.plan = 'p20'; H.pay = 0; H.ot = 'full'; H.hp = -1;
    return r;
  };
  const a = at('p20', 1), b = at('p16', 1), c = at('less', 1), d = at('off2', 1.5), bs = at('p16', 0.9), cs = at('less', 0.88);
  const d10 = at('off2', 1.5, 10), d25 = at('off2', 1.5, 25), cap = at('p20', 1, 0, 'cap');
  // 門檻：減班 95%、勤一休二 1.5 倍；調低目標編制不能繞過
  fill(1);
  hrSetPolicy('plan', 'less'); const lessOk = H.plan === 'less';
  hrSetPolicy('plan', 'p20');
  hrSetPolicy('plan', 'off2'); const offNo = H.plan === 'p20';
  for (let i = 0; i < S.nst; i++) if (!hrPortSi(i)) hrEstSet(i, -5);
  const offNo2 = !hrPlanOk('off2');
  for (let i = 0; i < S.nst; i++) if (!hrPortSi(i)) hrEstSet(i, 0);
  H.pool = 0;
  fill(0.9); const lessNo = !hrPlanOk('less');
  // 全局增員：缺口剛好補到勤一休二的門檻
  fill(1);
  hrSetPlan('wide', '1');
  const gap = hrReqAmount('need').gap, wideOk = hrStaffN() + gap >= hrPlanNeed('off2');
  hrSetPlan('wide', '0');
  // 勤一休二掉到九成以下：7 天後改回
  fill(1.5); hrSetPolicy('plan', 'off2'); const offYes = H.plan === 'off2';
  fill(1.2); hrPlanDaily(); const warn = H.planLow === S.day && H.plan === 'off2';
  const d0 = S.day; S.day += HR_PLAN_GRACE; hrPlanDaily(); const back = H.plan === 'p20'; S.day = d0;
  // 本俸：每 7 天調一次、按人數付費、調降扣士氣
  fill(1); S.money = 5000;
  hrSetPolicy('pay', '10'); hrSetPolicy('pay', '25');
  const m0 = S.money; hrPlanDaily();
  const payOk = H.pay === 10 && m0 - S.money === Math.round(hrStaffN() * 10 * HR_PAY_K);
  S.day += 7; const ev0 = H.ev; hrSetPolicy('pay', '0'); S.day = d0;
  const cutOk = H.pay === 0 && H.ev < ev0;
  const ok = old.join() === 'p20,p16,p20,p16,p20' && a.hp === 60 && b.hp > a.hp + 12 && c.hp > a.hp && d.hp > b.hp &&
    a.ot === 100 && c.ot === 100 && b.ot < 60 && d.ot < 30 && Math.abs(c.cost - a.cost) < 1 &&
    a.face < c.face && c.face < b.face && b.face < d.face && d.on >= a.on && c.on < a.on &&
    a.t > b.t && d.t < b.t && d10.t > d.t + 4 && d25.t > d10.t && cap.t < a.t - 5 && bs.thin < 0 && cs.thin < bs.thin &&
    lessOk && offNo && offNo2 && lessNo && wideOk && offYes && warn && back && payOk && cutOk;
  return { ok, old, a, b, c, d, d10, d25, cap, bs, cs, lessOk, offNo, offNo2, lessNo, gap, wideOk, offYes, warn, back, payOk, cutOk };
})()`);
check('勤休方案四選一：舊存檔轉換、三個參數、人力門檻、全局增員與本俸', plan.ok, plan);

const care = createAppSandbox({ seed: 22 }).run(`(() => {
  const H = hrEnsure();
  S.money = 9000;
  const pts = () => hrLoadPts();
  // 搶救負荷：大火多就扣健康；裝備只減輕負荷
  H.load = 60; H.hp = -1;
  const hot = hrHealthTarget().t, p0 = pts();
  S.gear.fire.suit = 'blend_drd'; S.gear.fire.boots = 'hi3'; S.gear.fire.ldv = 'lite_ldv';
  const p1 = pts(), wk0 = hrHealthTarget().parts.wk;
  hrCareSet('wash'); const p2 = pts();
  const loadOk = p0 > 20 && p1 < p0 && p2 < p1 && p1 >= p0 * 0.5;
  // 大火後恢復假：負荷少四分之一、隔天在隊少 5%
  const big = { k: 'mfire', need: [{ n: 8 }], hist: 1 };
  H.loadNew = 0; hrLoadOnClose(big); const n0 = H.loadNew;
  hrCareSet('rest'); H.loadNew = 0; hrLoadOnClose(big);
  const lv0 = hrLeaveFrac(); S.day++; const lv1 = hrLeaveFrac(); S.day--;
  const restOk = Math.abs(H.loadNew - n0 * 0.75) < 0.01 && lv1 > lv0 + 0.04;
  // 健檢：一年付一次；太累時查出要休息的人
  H.hp = 45; hrCareSet('chk');
  const m0 = S.money; hrCareDaily(); const paid = m0 - S.money;
  const m1 = S.money; hrCareDaily(); const paid2 = m1 - S.money;
  const chkOk = paid === 20 + Math.round(hrStaffN() * 0.45) && paid2 === 20 && H.sickN > 0 && hrChkOk();
  // 匿名諮商：心理壓力消得更快，只記人次
  emsXEnsure().stress = 50; emsXDaily(); const s0 = 50 - emsXEnsure().stress;
  hrCareSet('anon'); emsXEnsure().stress = 50; emsXDaily(); const s1 = 50 - emsXEnsure().stress;
  hrCareDaily();
  const anonOk = s1 >= s0 + 2.9 && H.anonLog.length === 1;
  // 廢氣排除：錢夠裝幾隊就裝幾隊，分隊畫面跟著接上
  S.money = 130; hrCareSet('exh'); const two = H.exh.length, seen = stnDecor(H.exh[0], hrEstGet(H.exh[0])).hose && !stnDecor(hrExhLeft()[0], hrEstGet(0)).hose;
  S.money = 9000; hrCareSet('exh'); const exhOk = two === 2 && seen && hrExhLeft().length === 0;
  // 三項以上議會 +1；沒錢自動暫停；質詢可用健檢回應一次
  const face = hrCouncilFace();
  const C = councilEnsure(); C.cur = { day: S.day, due: S.day + 2, ans: '', good: 0 };
  const ansOk = councilAnswer('hp') && C.cur.ans === 'hp' && !cwkHpOk();
  S.money = 0; hrCareSet('coach'); hrCareDaily();
  const offOk = !H.care.coach && !H.care.anon && !H.care.wash && H.care.rest === 1;
  // 捐贈：健檢與備用衣
  H.chkDay = 0; S.day += 20;
  S.donations = [{ id: 1, day: 1, donor: '甲', budget: 200, hm: 'chk' }, { id: 2, day: 1, donor: '乙', budget: 100, hm: 'coat' }];
  const donHtml = hqDonHTML();
  donGearAct('1:0'); donGearAct('2:0');
  const donOk = hrChkOk() && H.washFree === 5 && H.care.wash === 1 && !S.donations.length && donHtml.includes('備用') === false;
  // 施政目標
  const mayor = TERM_MAYORS.findIndex((m) => m.also === 'hp');
  const goalOk = termPickGoals({ n: 1, yr: 2, mayor }).slice(0, 2).join() === 'mor,hp';
  const html = hqHrHTML();
  const uiOk = html.includes('data-hrcare="chk"') && html.includes('data-hrpol="pay:25"') && html.includes('data-hrplan="wide:1"') && !html.includes('undefined') && !html.includes('NaN');
  // 猝發疾病與受傷風險
  const inc = { k: 'mfire', need: [{ n: 3 }] }, u = S.units.find((x) => x.code === '11');
  S.gear.fire.suit = 'blend_drd'; H.hp = 70; const r0 = lodRiskMult(inc, 'fire', u); H.hp = 40; const r1 = lodRiskMult(inc, 'fire', u);
  S.gear.fire.suit = 'en469'; const r2 = lodRiskMult(inc, 'fire', u);
  const riskOk = r1 > r0 * 1.4 && Math.abs(r2 / r1 - 1.2) < 0.001;
  const ok = loadOk && wk0 < -31 && restOk && chkOk && anonOk && exhOk && face === 1 && ansOk && offOk && donOk && goalOk && uiOk && riskOk;
  return { ok, hot, p0, p1, p2, wk0, restOk, chkOk, paid, paid2, sick: H.sickN, anonOk, s0, s1, exhOk, two, seen, face, ansOk, offOk, donOk, goalOk, uiOk, riskOk, r0, r1, r2 };
})()`);
check('健康措施：負荷與裝備、恢復假、健檢、匿名諮商、廢氣排除、捐贈、議會與施政目標', care.ok, care);

const voice = createAppSandbox({ seed: 22 }).run(`(() => {
  const H = hrEnsure();
  S.day = 20; H.morale = 40; H.chkDay = 0;
  // 同一種現況下，論壇、新聞與信件會出現的全部說法
  const all = () => {
    const c = new Set(), n = new Set(), m = new Set();
    const st = opAnalyzeState();
    for (let i = 0; i < 400; i++) {
      const o = opPlayerComment(st, OPINION.hist, i); if (o) c.add(o.text);
      const w = opPlayerNews(st, OPINION.hist, i); if (w) n.add(w.text);
    }
    // 狀態信多的時候每天輪替，多看幾天
    const d0 = S.day;
    for (; S.day < d0 + 4; S.day++) for (const l of mailLetters()) m.add(l.body);
    S.day = d0;
    return { c: [...c].join('|'), n: [...n].join('|'), m: [...m].join('|'), a: stnAdvice(1).txt };
  };
  const set = (plan, o = {}) => { Object.assign(H, { plan, ot: 'full', pay: 0, planDay: 0, payDay: 0, hp: 60, morale: 40, load: 5 }, o); return all(); };
  const p20 = set('p20'), p16 = set('p16', { planDay: 20 }), off = set('off2', { planDay: 20 }), off10 = set('off2', { pay: 10, planDay: 5 }), cap = set('p20', { ot: 'cap' }), cut = set('p20', { payDay: 20, payOld: 10 }), fire = set('p20', { load: 200, hp: 40 });
  const T = {
    long20: p20.c.includes('連續超勤第三週') && p20.n.includes('超勤嚴重') && !p20.c.includes('時薪低'),
    p16: !p16.c.includes('連續超勤第三週') && !p16.n.includes('超勤嚴重') && p16.c.includes('時薪低') && p16.n.includes('增加勤中休息'),
    off: off.c.includes('減薪') && off.n.includes('勤一休二') && off.n.includes('同步調整待遇'),
    off10: off10.c.includes('接小孩放學') && !off10.c.includes('減薪') && !off10.n.includes('議員肯定落實健康權'),
    cap: cap.n.includes('未全額給付'),
    cut: cut.n.includes('調降待遇'),
    fire: fire.n.includes('火警頻繁') && fire.c.includes('第幾場火') && fire.m.includes('胃藥'),
  };
  return { ok: Object.values(T).every(Boolean), T, n16: p16.n, cOff: off.c.slice(0, 200), mFire: fire.m.slice(0, 200) };
})()`);
check('輿情先看原因：工時長、領不滿、變相減薪、火場密集各說各的，換方案後不再出現舊說法', voice.ok, voice);

const lift = createAppSandbox({ seed: 22 }).run(`(() => {
  const H = hrEnsure(), A = S.units.filter((u) => u.code === '91' && fleetCounted(u));
  const set = (n, o) => A.forEach((u, i) => Object.assign(u.cfg.body, { stretcher: 'std', stairchair: 'manual' }, i < n ? o : {}));
  const base = hrHealthTarget().t, hp = (n, o) => (set(n, o), Math.round((hrHealthTarget().t - base) * 100) / 100);
  const N = A.length, all = { stretcher: 'elec_lift', stairchair: 'crawler' };
  const r = { N, zero: hp(0, {}), elec: hp(N, { stretcher: 'elec' }), lift: hp(N, { stretcher: 'elec_lift' }), all: hp(N, all) };
  // 線性：每多一輛加的一樣多
  const st = [1, 2, 3, N].map((n) => { set(n, all); return hrLiftFleet().hp / n; });
  r.linear = st.every((x) => Math.abs(x - 4 / N) < 1e-9);
  // 跨縣市支援車不算
  A[0].ma = 1; r.ma = hrLiftFleet().n === N - 1; delete A[0].ma;
  set(N, all); H.hp = -1; const h = hqHrHTML();
  r.ui = h.includes('搬運設備普及度') && h.includes(N + '/' + N + ' 輛（100%）') && h.includes('搬運設備 +4') && !h.includes('NaN');
  // 腰傷：走真正的結案抽職災，同樣的案件數比較腰傷次數，其他受傷不變
  let idN = 70000;
  const count = (o) => {
    set(N, o); lodEnsure().cases = []; let back = 0, oth = 0;
    const p0 = LOD_RISK.ems.p; LOD_RISK.ems.p = 0.9;
    for (let i = 0; i < 1500; i++) {
      const u = A[0], keep = [u.inc, u.st]; H.morale = 60; H.hp = 60;
      const inc = { id: (idN += 1), k: K, nm: '', addr: '', need: [], log: [], pm: {}, x: 1, y: 1, t0: S.t };
      u.inc = inc.id; u.st = 'work'; reindex();
      const c = lodRiskClose(inc);
      if (c) (msg.includes(LIFT_INJ) ? back++ : oth++);
      [u.inc, u.st] = keep; delete u.oosAfter;
    }
    LOD_RISK.ems.p = p0; reindex();
    return [back, oth];
  };
  const K = Object.keys(KIND).find((k) => lodRiskCat({ k }) === 'ems');
  r.c0 = count({}); r.c1 = count(all);
  r.cut = 1 - r.c1[0] / r.c0[0]; r.oth = r.c1[1] / r.c0[1];
  return r;
})()`);
check(
  '搬運設備普及度：健康依配備比例線性增加、支援車不算、搬運腰傷減少而其他受傷不變、人事頁看得到',
  lift.zero === 0 &&
    lift.elec === 1.5 &&
    lift.lift === 3 &&
    lift.all === 4 &&
    lift.linear &&
    lift.ma &&
    lift.ui &&
    lift.cut > 0.45 &&
    lift.cut < 0.75 &&
    lift.oth > 0.88 &&
    lift.oth < 1.12,
  lift,
);
