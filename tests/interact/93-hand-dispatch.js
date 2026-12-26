// 只缺搬運人手的救護案（精神急症、跌落等）：自動派幫浦車或警備車，不固定出指揮車
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = 9e9;
  const o = { n: 0, cmd: 0, hand: 0, none: 0 };
  const clear = (inc) => { for (const u of S.units) if (u.inc === inc.id) Object.assign(u, { inc: null, st: 'idle', path: [] }); S.inc = S.inc.filter((x) => x !== inc); reindex(); };
  for (const k of ['psych', 'suicall', 'dv', 'stairfall'])
    for (let i = 0; i < 12; i++) {
      const inc = spawn({ k });
      if (!inc) continue;
      inc.rev = 1; auto(inc); reindex();
      const L = S.units.filter((u) => u.inc === inc.id).map((u) => u.code);
      o.n++;
      if (L.includes('41')) o.cmd++;
      if (L.some((c) => ['11', '16', '43', '71', '警'].includes(c))) o.hand++;
      clear(inc);
    }
  // 真的只剩指揮車有空：還是派得出去，不會卡在沒人搬
  for (const u of S.units) if (['11', '16', '43', '71', '警', '搜'].includes(u.code)) u.st = 'work';
  const inc = spawn({ k: 'psych' }); inc.rev = 1; auto(inc); reindex();
  o.last = S.units.some((u) => u.inc === inc.id && u.code === '41');
  return o;
})()`);
check('259. 只缺搬運人手時先派幫浦車、警備車；都沒空才動用指揮車', r.n >= 40 && r.cmd === 0 && r.hand === r.n && r.last, r); // prettier-ignore
