// 捷運毒化縱火：化災車先派、斷電找行控中心、危害太高時換 B 級快速救援
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 1 }).run(`(() => {
  const o = {};
  S.spawn = 9e9; S.dspawn = 9e9;
  for (const P of [POOL, POOLB]) for (const z in P) for (const lv in P[z]) P[z][lv] = ['subchem'];
  for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
  const inc = S.inc[0];
  o['按火警編組也會派化災車'] = sendLv(inc, 2) > 0 && S.units.some((u) => u.inc === inc.id && (u.code === '51' || u.code === '機'));
  o['斷電找行控中心'] = powName(inc) === '捷運行控中心';
  powCall(inc, '');
  o['遙控斷電比電力公司快'] = inc.pow === 1 && inc.powT <= 16;
  const t = inc.powT;
  powCall(inc, '');
  o['已通報就不重複'] = inc.powT === t;
  for (let i = 0; i < 400 && inc.pow !== 2; i++) powStep(inc, 0.05);
  o['回報的是行控中心'] = inc.pow === 2 && inc.log.some((l) => /行控中心.*軌道電源已切斷/.test(l.s));
  o['一般火警仍找電力公司'] = powName({ k: 'elec' }) === '電力公司';
  auto(inc);
  let n = 0;
  while (!inc.rev && n++ < 20000) { step(0.05); S.spawn = 9e9; }
  tacInit(inc);
  TAC.id = inc.id;
  const B = inc.tac;
  o['站務員說得出哪節車廂有人'] = B.cells.filter((x) => x.vic > 0).every((x) => x.rep);
  for (let i = 0; i < 6000 && !tacPPECap(inc).B; i++) step(0.05);
  const x = B.cells.find((c) => c.ty === 'room'), q = B.sq.find((y) => y.ty === 'resc' || y.ty === 'pump');
  Object.assign(q, { task: 'idle', f: -1, cont: 0, ppe: 'F', fat: 0 });
  for (const y of B.sq) if (y.task === 'dress') y.task = 'idle';
  x.hz = 3;
  tacSnDress(inc, B, x, [q], () => {});
  o['危害 3 級先換 B 級'] = q.task === 'dress' && q.ppeT === 'B';
  return o;
})()`);
check('264. 捷運毒化縱火：化災車先派、行控中心斷電、換 B 級快速救援', Object.values(r).every(Boolean), r);

const s = createAppSandbox({ seed: 62 }).run(`(() => {
  const o = {};
  S.spawn = 9e9; S.dspawn = 9e9;
  for (const P of [POOL, POOLB]) for (const z in P) for (const lv in P[z]) P[z][lv] = ['nh3leak'];
  for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
  const inc = S.inc[0];
  sendLv(inc, 2); reindex(); auto(inc);
  let n = 0;
  while (!inc.rev && n++ < 20000) { step(0.05); S.spawn = 9e9; }
  tacInit(inc);
  TAC.id = inc.id;
  const B = inc.tac;
  o['冷凍廠一開始就知道是氨'] = B.chemK === 1 && B.cells.filter((x) => x.vic > 0).every((x) => x.rep);
  let dikeFirst = 0, hazSnatch = 0;
  for (let i = 0; i < 9000 && S.inc.includes(inc) && !B.done; i++) {
    step(0.05); S.spawn = 9e9;
    if (inc.req && i % 20 === 0) answer(inc, true, false);
    if (B.leak.on && B.cells.some((x) => x.vic > 0) && B.sq.some((q) => q.task === 'dike')) dikeFirst = 1;
    if (B.leak.on && B.sq.some((q) => q.ty === 'hazmat' && q.task === 'snatch')) hazSnatch = 1;
  }
  o['裡面還有人時先止漏、不先圍堵'] = !dikeFirst;
  o['化災組留著換裝，不穿消防衣衝進去'] = !hazSnatch;
  o['救出多於罹難'] = B.resc > B.lost;
  o['結案'] = !!B.done || !S.inc.includes(inc);
  const q = { ...B.sq.find((y) => y.ty === 'pump'), ppe: 'A', fat: 0.55, rst: 1, f: -1 }, x = B.cells.find((c) => c.ty === 'room');
  B.leak.on = 1; x.vic = 1; x.rep = 0; x.srch = 0;
  o['毒氣還在漏時撐得住的先上'] = tacFreshFirst(inc, B, [q]).length === 1;
  q.fat = 0.65;
  o['太累的還是要休息'] = tacFreshFirst(inc, B, [q]).length === 0;
  const Q = B.sq.slice(0, 4);
  for (const y of B.sq) { y.task = 'idle'; y.down = 0; }
  for (const y of Q) y.task = 'decon';
  B.st.mdecon = null;
  o['排隊除污會說幾組、怎麼加快'] = /3 組在排隊.*大量除污/.test(tacHowDecon(B));
  B.st.mdecon = { u: null };
  o['開了大量除污同時洗三組'] = tacDcnWait(B) === 1;
  return o;
})()`);
check('265. 化學案件：已知的先說、止漏優先、化災組不先沾污、累了撐得住的先止漏', Object.values(s).every(Boolean), s);

const u = createAppSandbox({ seed: 91 }).run(`(() => {
  const o = {};
  for (const k of ['confined', 'co']) {
    S.spawn = 9e9; S.dspawn = 9e9; S.inc.length = 0;
    let inc = null; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    sendLv(inc, 2); reindex(); auto(inc);
    for (let i = 0; i < 20000 && !inc.rev; i++) { step(0.05); S.spawn = 9e9; }
    tacInit(inc); const B = inc.tac; let ct = 0;
    for (let i = 0; i < 9000 && S.inc.includes(inc) && !B.done; i++) {
      step(0.05); S.spawn = 9e9;
      if (B.sq.some((q) => q.cont > 0) || B.pts.some((p) => p.cont > 0)) ct = 1;
    }
    o[KIND[k].n + '不用除污'] = !!(B.chem && B.chem.util) && !ct && (!!B.done || !S.inc.includes(inc));
  }
  return o;
})()`);
check('266. 瓦斯、一氧化碳、硫化氫不沾在身上：小組與傷患都不用除污', Object.values(u).every(Boolean), u);
