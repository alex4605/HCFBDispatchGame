// 戰術畫面的時間節奏：平時 1:3、規劃 1:2、分梯報到、徵兆保留時間
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const open = `const inc = spawnK({ k: 'mfire' }); auto(inc); reindex(); S.spawn = 9e9;
  for (let t = 0; t < 8000 && !inc.rev; t++) { step(0.05); S.spawn = 9e9; }
  tacOpen(inc); paused = false; const B = inc.tac;`;

const pace = createAppSandbox({ seed: 5 }).run(`(() => {
  ${open}
  const o = {}, near = (v) => Math.abs(TAC.spd - v) < 1e-6;
  o['進場 1:3'] = near(0.3);
  for (let i = 0; i < 200; i++) tacPaceTick();
  o['一直是 1:3'] = near(0.3);
  TAC.ord = 'attack'; tacPaceTick();
  o['規劃時 1:2'] = near(0.2) && document.getElementById('tac').classList.contains('pace-hold');
  TAC.ord = null; tacPaceTick();
  o['放下恢復'] = near(0.3) && !document.getElementById('tac').classList.contains('pace-hold');
  WMU.on = true; tacPaceTick(); o['開水源部署圖 1:2'] = near(0.2); WMU.on = false;
  tacPaceSet(0.5); tacPaceTick();
  o['照玩家的'] = near(0.5);
  TAC.ord = 'attack'; tacPaceTick(); TAC.ord = null; tacPaceTick();
  o['規劃完回到玩家選的'] = near(0.5);
  tacPaceCue(inc, 'near', ''); tacPaceTick();
  o['下一個事件回 1:3'] = near(0.3);
  o['同一原因只換一次'] = !tacPaceCue(inc, 'near', '');
  for (let i = 0; i < 20; i++) tacPaceCue(inc, 'x' + i, '');
  o['每案至多 5 次'] = inc.pace.n === 5;
  tacPaceToggle(); tacPaceTick(); const v = TAC.spd; tacPaceTick();
  o['關掉就固定'] = !PACE.on && TAC.spd === v;
  tacPaceToggle();
  return o;
})()`);
check(
  '163. 戰術節奏：平時 1:3、規劃時暫時 1:2，自選速度維持到下一個事件，每案至多換回 5 次',
  Object.values(pace).every((v) => v === true),
  pace,
);

const wave = createAppSandbox({ seed: 5 }).run(`(() => {
  ${open}
  
  let held = 0, stuck = 0;
  for (let i = 0; i < 3000 && S.inc.includes(inc) && !inc.wrap; i++) {
    paused = false; step(0.05); S.spawn = 9e9;
    if (B.wv.q.length) { held = Math.max(held, B.wv.q.length); if (S.t - B.wv.qt > TAC_WAVE_T + 1) stuck = 1; }
  }
  return { n: B.wv.n, held, stuck, left: B.wv.q.length };
})()`);
check('164. 後到的車湊成一梯再報到，等待有上限，不會一直卡在外圍', wave.n >= 2 && wave.held >= 1 && !wave.stuck, wave);

/** 國道事故：直接觸發徵兆，用不同倍速走完 @param {number} spd @param {boolean} safe 徵兆後把人撤離車道 */
const near = (spd, safe) =>
  createAppSandbox({ seed: 5 }).run(`(() => {
  const inc = { id: 1, k: 'pileup', log: [], lvl: 1 }, B = { traf: {}, ev: [], sq: [] };
  TAC.open = true; TAC.id = 2; TAC.spd = ${spd};
  tacNearMiss(inc, B, 7);
  const ex = ${safe} ? [] : [{ u: 7, cs: 'x' }];
  let real = 0, hit = null;
  for (let i = 0; i < 9999 && B.traf.nm; i++) { hit = tacNearMissStep(inc, B, 0.05 * ${spd}, ex); real += 0.05; }
  return { real: Math.round(real * 10) / 10, hit: !!hit };
})()`);
const nm = [0.1, 0.3, 1].map((v) => near(v, false)),
  nmSafe = near(1, true);
check(
  '165. 後方來車先有徵兆：任何倍速都留 6 秒真實時間，撤離車道就不會撞上',
  nm.every((x) => x.real >= 5.9 && x.real <= 6.2 && x.hit) && !nmSafe.hit,
  { nm, nmSafe },
);
