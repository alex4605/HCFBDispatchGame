// 雲梯車的垂直排煙：下令後升梯、在屋頂開孔，做完轉待命（以前會一直掛在「垂直排煙」）
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 1e9; S.dspawn = 1e9;
  for (let i = 0; i < 60; i++) {
    S.inc.length = 0;
    const inc = spawn({ k: 'mfire' });
    if (!inc) continue;
    tacInit(inc);
    const B = inc.tac, u = S.units.find((x) => TAC_SQ[x.code] === 'ladder');
    const q = { ...tacSquadBase(B.arr), u: u.id, cs: u.cs, code: u.code, ty: 'ladder', n: 3, vcfg: u.vstats, seen: 1 };
    B.sq = [q];
    const x = B.cells.find((y) => y.f === B.F - 1 && y.ty === 'room' && !tacCan(B, q, 'vvent', y.f, y.c));
    if (!x || !tacOrder(inc, q, 'vvent', x.f, x.c, 1)) continue;
    let t = 0;
    for (; t < 40 && q.task === 'vvent'; t += 0.05) tacSquadOutTask(inc, B, q, q.task, 0.05, 1);
    return { task: q.task, vv: x.vv, t: Math.round(t) };
  }
  return { none: 1 };
})()`);
check(
  '132. 雲梯車垂直排煙：升梯後在屋頂開孔，完成後轉待命',
  r.task === 'idle' && r.vv === 1 && r.t >= 15 && r.t <= 19,
  r,
);
