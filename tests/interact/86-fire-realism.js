// 火場真實度：航空器案件的位置與油火先打、室外機火、污染區不硬闖、深層悶燒與門控時間
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `
  S.spawn = 1e9; S.dspawn = 1e9;
  for (const u of S.units) if (u.code === '11' || u.code === '16') vehInitUnit(u, false, true);
  const go = (k) => {
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacInit(inc);
    return inc;
  };
  const run = (inc, min, end) => {
    for (let t = 0; t < min * 120 && S.inc.includes(inc) && !inc.tac.done && !end(inc.tac); t++) {
      step(0.05); S.spawn = 1e9;
      if (inc.req && t % 20 === 0) answer(inc, true, false);
    }
  };`;

const a = createAppSandbox({ seed: 9 }).run(`(() => {
  ${START}
  const o = {}, inc = go('airlanding'), B = inc.tac;
  o.zone = isAirportInc(inc);
  o.arff = S.units.some((u) => u.inc === inc.id && u.code === '機');
  // 泡沫車先用砲塔壓油火：油還在燒時不去搜索
  let sky = 0;
  run(inc, 25, (X) => { if (X.sq.some((q) => q.task === 'sky' && tacHasB(q))) sky = 1; return sky && !X.cells.some((x) => x.fuel && x.h > 0.05); });
  o.sky = !!sky;
  o.out = !B.cells.some((x) => x.fuel && x.h > 0.05);
  return o;
})()`);
check('247. 航空器案件在機場、機場消防車先用砲塔壓油火', Object.values(a).every(Boolean), a);

const b = createAppSandbox({ seed: 14 }).run(`(() => {
  ${START}
  const o = {}, inc = go('acfire'), B = inc.tac;
  o.ext = B.ext.h > 0;
  run(inc, 60, (X) => X.ext.h <= 0 && !X.cells.some((x) => x.h > 0.03));
  // 沒有雲梯也能從窗口打熄室外機，不會越燒越大
  o.out = B.ext.h <= 0;
  o.small = B.cells.filter((x) => x.bd).length <= 4;
  return o;
})()`);
check('248. 室外機起火：入室組留在窗口打到熄，門口降溫不會拖太久', Object.values(b).every(Boolean), b);

const c = createAppSandbox({ seed: 4 }).run(`(() => {
  ${START}
  const o = {}, inc = go('chemfire'), B = inc.tac;
  const q = B.sq.find((x) => x.ty === 'pump') || { ty: 'pump', f: -1, c: 0, side: B.ents[0].side }, x = B.cells.find((y) => y.ty === 'room' && y.f === B.bf);
  B.chem = { n: '甲苯', lv: 2, fl: 1 };
  for (const y of B.cells) y.hz = 0;
  o.clean = tacGearOK(inc, B, q, x);
  x.hz = 2;
  o.dirty = !tacGearOK(inc, B, q, x);
  o.suit = tacGearOK(inc, B, { ...q, ppe: 'B' }, x);
  o.robot = tacGearOK(inc, B, { ...q, ty: 'robot' }, x);
  // 貨櫃與倉庫高架深層悶燒，殘火處理比一般房間久，瞄子全開
  const cg = go('cargo').tac, dp = cg.cells.find((y) => y.deep);
  o.deep = !!dp && tacOvhT(cg, dp) > tacOvhT(cg, {}) && wagOpen({ line: 1, pf: 1, task: 'overhaul', f: dp.f, c: dp.c }, cg) === 1;
  // 大型場所一格比較大；大樓的隔間跟住宅一樣
  o.span = tacSpan({ k: 'fact', F: 1 }) > 1.5 && tacSpan({ k: 'hifire', F: 12 }) === 1;
  return o;
})()`);
check('249. 污染區不穿消防衣硬闖、貨櫃深層悶燒、大型場所滅火較久', Object.values(c).every(Boolean), c);
