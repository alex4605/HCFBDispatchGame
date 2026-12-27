// 機場案件：起落架過熱、加油時燃油外洩
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9; S.dspawn = 9e9;
  const mk = (k, o) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k, ...o }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const by = (inc) => { const B = arrive(inc); B.sop = 0; B.played = 1; return B; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

// 選好處置後照常推進 T 秒（標準作業關著，只做玩家按的）；每次都用新的一局，車才夠
const play = (
  /** @type {string} */ k,
  /** @type {number} */ seed,
  /** @type {string[]} */ acts,
  /** @type {number} */ T,
) =>
  createAppSandbox({ seed }).run(`(() => {${HEAD}
    const inc = mk('${k}'), B = by(inc), X = B.gear || B.spill, t0 = X.t;
    const o = { how: (B.gear ? tacBrakeHow(B) : tacAirHow(inc, B)).how, html: /data-tair/.test(tacAirHTML(B)), sub: (AIRPORT_SUB[CROP[K(inc.x, inc.y)]] || []).includes('${k}') };
    ${JSON.stringify(acts)}.forEach((a) => tacAirDo(inc, B, a));
    for (let i = 0; i < ${T} * 20 && !X.lit && S.inc.includes(inc); i++) { step(0.05); if (B.dec) tacDecPick(inc, B, 0); }
    return { ...o, t0, t: X.t, burst: X.burst, lit: X.lit ? 1 : 0, foam: X.foam, tow: X.tow, left: X.P.n };
  })()`);
/** 標準作業自己跑到結案 */
const auto = (/** @type {string} */ k, /** @type {number} */ seed) =>
  createAppSandbox({ seed }).run(`(() => {${HEAD}
    const inc = mk('${k}'); arrive(inc); return { t: run(inc, 900), closed: !S.inc.includes(inc) }; })()`);
{
  const seeds = [1, 2, 3],
    of = (/** @type {string} */ a) => seeds.map((s) => play('hotbrake', s, [a], 30)),
    sum = (/** @type {any[]} */ L) => ({
      burst: L.reduce((n, x) => n + x.burst, 0),
      t: L.reduce((n, x) => n + x.t, 0),
    });
  const L = of('fan'), fan = sum(L), water = sum(of('water')),
    slide = play('hotbrake', 1, ['fan', 'slide'], 15).left, stairs = play('hotbrake', 1, ['fan', 'stairs'], 15).left, end = auto('hotbrake', 3); // prettier-ignore
  check('432. 起落架過熱：直接射水降得快但會爆胎，風扇不會；滑梯比接駁梯快；只在跑道、機坪發生；能結案',
    fan.burst === 0 && water.burst > 0 && water.t < fan.t && slide < stairs && L.every((x) => x.how && x.html && x.sub) && end.closed, { fan, water, slide, stairs, how: L[0].how, end }); // prettier-ignore
}
{
  const of = (/** @type {string[]} */ a, /** @type {number[]} */ seeds, /** @type {number} */ T) =>
      seeds.map((s) => play('fuelspill', s, a, T)),
    lit = (/** @type {any[]} */ L) => L.reduce((n, x) => n + x.lit, 0);
  // 60 秒內起火只有一成五，放久一點才不會看運氣
  const none = of([], [1, 7, 14], 300), all = of(['stop', 'ign', 'pax', 'foam'], [1, 7], 60), end = auto('fuelspill', 3); // prettier-ignore
  check('433. 加油時燃油外洩：停加油、管制火源、蓋泡沫後不會起火，放著不管就可能起火；能結案',
    lit(none) > 0 && lit(all) === 0 && all.every((x) => x.foam >= 1) && /緊急停止/.test(none[0].how) && end.closed, { none: lit(none), all, end }); // prettier-ignore
}
