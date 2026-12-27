// 互動回歸測試 395：防災士俯視圖是帶一點裝備的居民（tac-draw-tcert.js）——多數戴安全帽，偶爾有人只穿反光背心
'use strict';

const { check, createAppSandbox } = require('./harness');

const tc = createAppSandbox({ seed: 51 }).run(`(() => {
  const o = {}, r0 = RNG_ST, ids = Array.from({ length: 300 }, (_, i) => i + 1);
  const all = ids.flatMap((id) => [0, 1, 2, 3].map((i) => tcertWho(id, i)));
  const vest = all.filter((w) => w.vest).length / all.length;
  o.vest = vest > 0.08 && vest < 0.25;
  // 帽子與背心不會同時出現，身上最多一樣東西；第一位戴安全帽拿手電筒
  o.light = all.every((w) => !!w.hat !== !!w.vest && !(w.vest && w.kit));
  o.lead = ids.every((id) => { const w = tcertWho(id, 0); return w.hat && w.kit === 'torch'; });
  o.same = JSON.stringify(tcertWho(9, 2)) === JSON.stringify(tcertWho(9, 2));
  // 各種動作都畫得出來，搜索時不會拿出熱顯像儀
  const g = document.createElement('canvas').getContext('2d'), tic = tacPTic;
  let n = 0;
  tacPTic = () => { n++; };
  for (const act of ['', 'search', 'radio', 'decon', 'door', 'aid', 'mask', 'dress']) for (let i = 0; i < 12; i++)
    tacMan(g, 0, 0, 6, '', 0, { role: 'tcert', who: tcertWho(i, i % 4), act, step: 0.4, t: i, gl: 2 });
  tacMan(g, 0, 0, 6, '', 0, { role: 'fire', act: 'search', t: 1 });
  tacPTic = tic;
  o.tic = n === 1;
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('395. 防災士俯視圖：多數便服戴安全帽帶一樣東西，偶爾只穿反光背心，沒有熱顯像儀', tc.ok, tc);
