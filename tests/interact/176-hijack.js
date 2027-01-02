// 客機遭劫持（Squawk 7500）：警方控制以前消防不靠近、攻堅只由兩支特勤隊主導、沒準備的後果、能結案
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9; S.dspawn = 9e9;
  const mk = (o) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === 'hijack'); i++) inc = spawn({ k: 'hijack', ...o }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const by = (o) => { const inc = mk(o), B = arrive(inc); B.sop = 0; B.played = 1; return [inc, B]; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 10 && S.inc.includes(inc); t++) { step(0.1); if (inc.req && t % 10 === 0) answer(inc, true, false); } return t / 10; };
  const say = (inc) => inc.log.map((l) => l.s).join();`;

{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const inc = mk({ ldg: 1 }), o = { wait: ldgWait(inc), nm: ldgNm(inc), sc: inc.pm.sc.join() };
    const B = arrive(inc); o.land = inc.ldg.st === LDG_ST.stop; B.sop = 0; B.played = 1;
    const c = B.oc, q = B.sq.find((s) => s.ty === 'pump') || B.sq[0];
    o.no = tacScRefuse(B, q, 'search', 0, c); o.how = tacHijackHow(B).how; o.html = (tacAirHTML(B).match(/data-tair=/g) || []).length;
    o.ready = tacScReadyDone(B); B.hj.ph = HJ_PH.raid; B.hj.t = 0;
    o.raid = tacScRefuse(B, q, 'search', 0, c); for (let i = 0; i < 125; i++) tacHijackStep(inc, B, 0.1);
    o.safe = B.hj.ph; o.yes = tacScRefuse(B, q, 'search', 0, c); o.bag = tacScRefuse(B, q, 'search', 0, B.hj.eod);
    for (let i = 0; i < 185; i++) tacHijackStep(inc, B, 0.1); o.bag2 = tacScRefuse(B, q, 'search', 0, B.hj.eod); o.log = say(inc);
    return o;
  })()`);
  check('653. 客機遭劫持：落地後警方控制以前消防不能靠近，特勤隊控制後才放行，機尾等防爆檢查完',
    r.wait && r.nm === '遭劫持' && /7500/.test(r.sc) && r.land && /警方還沒控制/.test(r.no) && /結構與設施/.test(r.how) && r.html === 4 && !r.ready &&
      r.raid && r.safe === 2 && !/警方還沒|可疑/.test(r.yes) && /可疑背包/.test(r.bag) && !/可疑/.test(r.bag2) && !/迫降/.test(r.log), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 9 }).run(`(() => {${HEAD}
    const o = { rel: [0, 0], fire: [0, 0], nf: [0, 0], way: [0, 0], give: 0, raid: 0, first: [] };
    for (let j = 0; j < 60; j++) {
      const p = j % 2, [inc, B] = by({ down: 1 }), H = B.hj;
      if (p) for (const k of HJ_KEYS) { tacHijackDo(inc, B, k); tacHijackDo(inc, B, k); }
      let t = 0, arr = 0; for (; t < 4000 && H.ph !== HJ_PH.safe; t++) { tacHijackStep(inc, B, 0.1); if (H.ph === HJ_PH.raid && !arr) { arr = 1; if (!H.saidN || !H.saidM) o.first.push(j); } }
      if (arr) o.raid++; else o.give++;
      if (!p && arr && H.w < HJ_T.wait) o.first.push('w' + j);
      o.rel[p] += H.rel; const h = tacCel(B, 0, B.oc).h; if (h > 0.04) { o.nf[p]++; o.fire[p] += h; } o.way[p] += H.P.way === 'stairs' ? 1 : 0;
      if (H.P.n + H.P.out + H.P.hurt !== H.P.n0) o.first.push('人數' + j);
    }
    return o;
  })()`);
  check('654. 沒準備：放人少、多等半分鐘才攻堅、火勢較大、只能用滑梯；攻堅一定等兩支特勤隊到齊，也可能談判成功',
    r.rel[1] > r.rel[0] * 1.5 && r.fire[1] / r.nf[1] < r.fire[0] / r.nf[0] && r.way[0] === 0 && r.way[1] > 15 && r.give > 5 && r.raid > 25 && !r.first.length, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 11 }).run(`(() => {${HEAD}
    const o = { bad: [], t: [] };
    for (let j = 0; j < 8; j++) { const inc = mk(), B = arrive(inc); o.t.push(Math.round(run(inc, 900)));
      if (S.inc.includes(inc)) o.bad.push('沒結案' + j); if (B.resc + B.lost !== B.vtot) o.bad.push('人數' + [B.resc, B.lost, B.vtot]); }
    // 沒開現場圖：特勤隊控制以前不會往下做
    const inc = mk({ down: 1 }); sendLv(inc, 2); reindex(); auto(inc); let hold = 1;
    for (let i = 0; i < 9000 && S.inc.includes(inc); i++) { step(0.1); if (inc.req) answer(inc, true, false); if (!inc.tac && inc.clr > 0 && inc.ph > 1) hold = 0; }
    o.hold = hold; o.abs = !S.inc.includes(inc); o.log = say(inc);
    return o;
  })()`);
  check('655. 客機遭劫持：沒有人指揮也能結案、人數對得上；不開現場圖也要等特勤隊控制',
    !r.bad.length && r.hold && r.abs && /維安特勤隊與陸戰隊特勤隊/.test(r.log), r); // prettier-ignore
}
