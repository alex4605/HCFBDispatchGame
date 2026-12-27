// 機場案件：機艙冒煙返航、航廈火警、入境旅客疑似傳染病
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9; S.dspawn = 9e9;
  const mk = (k, o) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k, ...o }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const by = (inc) => { const B = arrive(inc); B.sop = 0; B.played = 1; return B; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const inc = mk('cabinsmoke', { ldg: 1 }), o = { wait: ldgWait(inc), call: inc.log.length > 0 };
    sendLv(inc, 2); reindex(); auto(inc);
    let early = 0, n = 0; for (; !inc.rev && n < 20000; n++) { step(0.05); if (inc.tac && ldgWait(inc)) early = 1; }
    o.early = early; o.stop = inc.ldg.st === LDG_ST.stop; o.log = inc.log.map((l) => l.s).join();
    tacInit(inc); const B = inc.tac; B.sop = 0; B.played = 1; const C = B.cabin, n0 = C.P.n;
    o.how = tacAirHow(inc, B).how; tacAirDo(inc, B, 'slide'); for (let i = 0; i < 100; i++) tacAirStep(inc, B, 0.1); o.out = n0 - C.P.n;
    const i2 = mk('cabinsmoke'), D = arrive(i2); run(i2, 900);
    return { ...o, closed: !S.inc.includes(i2), all: D.resc + D.lost <= D.vtot };
  })()`);
  check('434. 機艙冒煙返航：車先待命，落地停妥才開始處置，不說迫降；放滑梯後旅客離機；能結案',
    r.wait && !r.early && r.stop && /返航客機/.test(r.log) && !/迫降客機|擦出火花/.test(r.log) && /滑梯/.test(r.how) && r.out > 20 && r.closed && r.all, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 9 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 12; i++) { const inc = mk('termfire'); inc.rev = 1; tacInit(inc); const B = inc.tac;
      if (!B.term || !B.cells.some((x) => /^(gate|lounge|checkin|hall|conc)$/.test(tacK(B, x.f, x.c)))) bad.push([...new Set(B.cells.map((x) => tacK(B, x.f, x.c)))].join()); }
    const lay = {}; for (const k of ['alarm', 'smoke', 'lift']) { const c = SPAWNC.find((q) => zoneOf(q[0], q[1]) === 'airport' && (AIRPORT_SUB[CROP[K(q[0], q[1])]] || []).includes(k));
      S.inc.length = 0; if (!c) { lay[k] = 'x'; continue; } const inc = spawn({ k, where: (x, y) => x === c[0] && y === c[1] }); if (!inc || inc.k !== k) { lay[k] = 'n'; continue; } inc.rev = 1; tacInit(inc); lay[k] = inc.tac.T.lay; }
    const i2 = mk('termfire'), D = arrive(i2); run(i2, 900);
    return { bad, lay, closed: !S.inc.includes(i2) };
  })()`);
  check('435. 航廈火警用航廈格局；機場的警報與濃煙也不再是住宅走廊；能結案',
    !r.bad.length && Object.values(r.lay).join() === 'term,term,term' && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 11 }).run(`(() => {${HEAD}
    const ready = (sp) => { let inc; for (let i = 0; i < 60; i++) { inc = mk('feverflight'); if (ffSpread(inc) === sp) break; }
      sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); return inc; };
    const a = ready(true), o = { fv: !!a.pm.fv, html: /data-ffm="hold"/.test(ffHTML(a)), air: zoneOf(a.x, a.y) };
    ffPick(a, 'hold'); o.cdc = a.pm.fv.cdc; run(a, 900); o.closedA = !S.inc.includes(a);
    const b = ready(true); for (let i = 0; i < 30 * 20 && !b.pm.fv.mode; i++) step(0.05); o.auto = b.pm.fv.mode;
    const c = ready(false); for (let i = 0; i < 30 * 20 && !c.pm.fv.mode; i++) step(0.05); o.autoD = c.pm.fv.mode;
    let more = 0, held = 0; const d = ready(true);
    for (let i = 0; i < 40; i++) { const f = (S.xq || []).length; d.pm.fv.mode = 'only'; d.pm.fv.neg = 0; ffClose(d); const g = (S.xq || []).length; more += g - f; d.pm.fv.mode = 'hold'; ffClose(d); held += ((S.xq || []).length) - g; }
    return { ...o, more, held };
  })()`);
  check('436. 入境旅客疑似傳染病：整班留置要等檢疫；沒決定時依會不會人傳人自動選；放走接觸者後市區可能再出現病例',
    r.fv && r.html && r.air === 'airport' && r.cdc > 0 && r.closedA && r.auto === 'hold' && r.autoD === 'only' && r.more > 8 && r.more < 36 && r.held === 0, r); // prettier-ignore
}
