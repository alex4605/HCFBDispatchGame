// 大修延役：費用減半，帳上與每日保養分成兩個科目
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  S.money = 60000;
  fleetEnsure();
  const u = S.units.find((x) => x.code === '31' && fleetCounted(x) && x.st === 'idle');
  u.cond = 45;
  const cost = fleetOvhInfo(u).cost, m0 = S.money;
  o.half = cost === 450; // 4,500 萬 ×（3% ＋ 40 點 × 0.175%）
  S.acct = { days: [], tot: {} };
  o.act = fleetAct('ovh', u.id) && u.cond === 85 && S.money === m0 - cost;
  o.split = S.acct.tot.ovh === -cost && !S.acct.tot.maint && ACCT_CAT.ovh[0] === '車輛大修延役';
  const m1 = S.money;
  fleetDaily();
  o.daily = S.acct.tot.maint === S.money - m1 && S.acct.tot.maint < 0 && S.acct.tot.ovh === -cost;
  // 車況越差修越貴，但仍低於汰換
  u.cond = 5;
  u.ovh = 0;
  o.worse = fleetOvhInfo(u).cost > cost && fleetOvhInfo(u).cost < fleetReplaceCost(u);
  // 會計室預告快到門檻的車與費用
  for (const x of S.units) if (typeof x.cond === 'number') x.cond = 90;
  o.quiet = depotAutoSoon().n === 0 && !hqAcctHTML().includes('快到大修門檻');
  u.cond = 48;
  o.soon = depotAutoSoon().n === 1 && depotAutoSoon().cost === fleetOvhInfo(u).cost && hqAcctHTML().includes('快到大修門檻的車有 1 輛');
  return o;
})()`);

check('255. 大修費減半：曲折雲梯車車況 45 時 450 萬', r.half && r.worse, r);
check('258. 會計室預告快到大修門檻的車', r.quiet && r.soon, r);
check('256. 大修延役另列科目，不混在車輛維護保養', r.act && r.split && r.daily, r);
