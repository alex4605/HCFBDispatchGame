// 外觀：清水射流、一般與高倍率 CAFS 的泡沫痕跡、11／16／57／61 的車頂
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  // 怎麼發泡：一般 CAFS、高倍率 CAFS、一般瞄子（沒有 CAFS 的泡沫車與機場車）
  const u57 = S.units.find((u) => u.code === '57'), p11 = S.units.find((u) => u.code === '11');
  vehInitUnit(p11, false, true); vehInitUnit(u57, false, false);
  o.cafs = tacFoamGen({ u: p11.id }) === 0 && tacFoamGen({ u: u57.id }) === 0;
  u57.cfg.body.foam57 = 'cafs_hi';
  o.dry = tacFoamGen({ u: u57.id }) === 1;
  o.nozzle = tacFoamGen({ code: '11', cafs: 0 }) === 2 && tacFoamGen({ code: '機', cafs: 1 }) === 2;
  // 每一種車頂（各底盤、各泡沫系統）與每一種射流都畫得出來，而且不動到遊戲狀態
  const g = $('tcv').getContext('2d'), st = JSON.stringify(S);
  for (const code of ['11', '16', '57', '61'])
    for (const lv of [0, 1, 2, 3])
      for (const f of ['none', 'foam', 'cafs', 'cafs_hi']) {
        const body = { chassis: lv, subpump61: lv > 1 ? 'elec' : 'mech' };
        body[code === '57' ? 'foam57' : 'foam'] = f;
        tacVeh(g, { code, id: 1, st: 'work', cfg: { body, items: [] } }, 1, 90, 27, 0);
      }
  for (const fog of [false, true]) {
    tacWaterJet(g, 0, 0, 120, 40, 4, 12, 1.5, 3, fog);
    tacWaterJet(g, 5, 5, 5, 5, 4, 0, 1.5, 3, fog);
  }
  for (const k of [undefined, 0, 1, 2]) {
    tacFoamCell(g, [0, 0, 90, 70], { fmA: 0.8, fmAg: k, h: 0 }, 3, 60);
    for (const fmF3 of [0, 1]) tacFoamCell(g, [0, 0, 90, 70], { fmB: 0.8, fmF3, fmBg: k, h: 0 }, 3, 60);
    for (const c of ['A', 'B']) tacFoamJet(g, c, 0, 0, 120, 40, 4, 9, 1.5, 3, k);
  }
  // 水線瞄準火團，不穿牆；火很小時改由小組左右掃射
  const r = [10, 10, 100, 80], am = tacJetAim({ c: 3, h: 0.6 }, r, 4, 7);
  o.aim = am[0] > 10 && am[0] < 110 && am[1] > 10 && am[1] < 90 && tacJetAim({ c: 3, h: 0.1 }, r, 4, 7) === null;
  o.wall = Math.abs(tacJetWall([60, 50], 0, r) - 50) < 1e-6 && Math.abs(tacJetWall([60, 50], -Math.PI / 2, r) - 40) < 1e-6;
  o.pure = JSON.stringify(S) === st;
  return o;
})()`);
check('247. 清水射流、一般與 CAFS 泡沫、四種消防車車頂', Object.values(a).every(Boolean), a);
