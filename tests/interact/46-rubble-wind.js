// 大型現場不卡關：風向突變後的數值要完整；沒有專屬情境的瓦礫（氣爆）深處有人也要有人去找
'use strict';
const { createAppSandbox, check } = require('./harness.js');

const wind = createAppSandbox({ seed: 3 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('airlanding');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 6000 && !(inc.tac && tacHistReady(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  tacHistDeclare(inc, true);
  const o = { shift: tacHistWindShift(inc) };
  o.v = tacHistBoards(inc).every((B) => [B.wind, B.owind].every((w) => !w || (w.v > 0 && w.ms > 0 && w.nm.includes(w.ms + ' m/s'))));
  for (let t = 0; t < 400; t++) { step(0.05); S.spawn = 9e9; }
  const bad = tacHistBoards(inc).flatMap((B) => B.cells).filter((x) => Object.values(x).some((v) => typeof v === 'number' && v !== v));
  o.finite = bad.length === 0;
  o.table = TAC_HIST_WINDS.every((w) => Object.keys(tacWind()).every((k) => w[k] !== undefined));
  return o;
})()`);
check(
  '160. 風向突變後煙熱數值仍完整，露天現場不會整區變成無路可走',
  Object.values(wind).every((v) => v === true),
  wind,
);

/** 氣爆現場：火已撲滅，只剩一人深埋在已搜過兩次的瓦礫裡 @param {boolean} resc 現場有沒有救助組 */
const blast = (resc) =>
  createAppSandbox({ seed: 14 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 6000 && !(inc.tac && inc.tac.sq.some((q) => q.ty === 'resc')); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  const B = inc.tac;
  if (!B || B.sc) return { board: !!B, sc: B && B.sc && B.sc.k };
  for (const x of B.cells) { x.h = x.s = x.gh = 0; x.emb = 0; x.vic = x.hid = 0; x.fu = 0; x.srch = 1; x.sl = 2; x.s2 = 1; }
  B.gasL = null; B.roofV = 0; B.civs = [];
  const x = B.cells.find((y) => y.rub);
  x.hid = 1; x.hidW = 1; x.vh = 0.9;
  B.vtot = B.resc + B.lost + B.pts.length + B.sq.reduce((a, q) => a + q.carry, 0) + 1;
  if (!${resc}) for (const q of B.sq) if (q.ty === 'resc' || q.usar) { q.ty = 'pump'; q.usar = 0; }
  const seen = {};
  for (let t = 0; t < 12000 && S.inc.includes(inc) && !B.done; t++) {
    step(0.05); S.spawn = 9e9;
    for (const q of B.sq) seen[q.task] = 1;
  }
  return { done: !!B.done || !S.inc.includes(inc), left: x.vic + x.hid === 0, lost: B.lost, locate: !!seen.locate };
})()`);
const withResc = blast(true);
const noResc = blast(false);
check(
  '161. 氣爆瓦礫深處的人：有救助組就派生命探測，沒有就再搜一次，都能救出並結案',
  withResc.done && withResc.left && withResc.locate && noResc.done && noResc.left,
  { withResc, noResc },
);
