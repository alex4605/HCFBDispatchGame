'use strict';
// 異味破門要派得出能開門的車；沒起過火的案件不會被算成燒毀
const { check, createAppSandbox } = require('./harness.js');

const odor = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  S.spawn = S.dspawn = 1e9;
  S.inc = [];
  const inc = spawnK({ k: 'odor' });
  o['需求有破門器材與監視器'] =
    inc.need.some((g) => g.item === '破壞器材組') && inc.need.some((g) => /監視器/.test(g.item));
  o['照異味破門自己的流程'] = inc.phs.includes('破門進入');
  auto(inc);
  reindex();
  const cs = onScene(inc).map((u) => u.code);
  o['自動派遣有救護車，也有能破門的車'] =
    cs.some((c) => /^9/.test(c)) && inc.need.every((g) => cs.some((c) => g.c.includes(c)));
  let n = 0;
  for (let T = 0; n < 12000 && S.inc.includes(inc); n++) {
    step(0.05);
    if (!T && inc.rev) {
      T = 1;
      tacInit(inc);
    }
    if (n % 40 === 0 && inc.req) answer(inc, true, false);
  }
  const log = inc.log.map((l) => l.s || '').join('');
  o['不必加派就能結案'] = !S.inc.includes(inc);
  o['無線電沒有燒毀或阻煙的說法'] = !/燒毀|火煙|阻煙/.test(log);
  S.inc = [];
  const doa = spawnK({ k: 'doacrime' });
  o['不必破門的明顯死亡仍只派救護車'] = doa.need.length === 1 && !doa.phs.includes('破門進入');
  return o;
})()`);
check('410. 異味破門一開始就派救助車與救護車，自動派遣就能破門並結案', Object.values(odor).every(Boolean), odor);

const cold = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = {};
  S.spawn = S.dspawn = 1e9;
  S.inc = [];
  const inc = spawnK({ k: 'hypothermia' });
  auto(inc);
  reindex();
  const lost = [], keep = repLose;
  repLose = (n, why) => lost.push(why);
  let B = null;
  for (let n = 0; n < 30000 && S.inc.includes(inc) && !(B && B.done); n++) {
    step(0.05);
    if (!B && inc.rev) {
      tacInit(inc);
      B = inc.tac;
    }
    if (n % 40 === 0 && inc.req) answer(inc, true, false);
  }
  repLose = keep;
  o['現場完成'] = !!(B && B.done);
  o['沒有起火'] = !!B && !(B.peak > 0);
  o['不算燒毀'] = !!B && B.burnt === 0;
  o['不扣「火場燒毀過半」'] = !lost.includes('火場燒毀過半');
  return o;
})()`);
check('411. 沒有起火的救助案件結案時不算燒毀，也不扣評鑑', Object.values(cold).every(Boolean), cold);
