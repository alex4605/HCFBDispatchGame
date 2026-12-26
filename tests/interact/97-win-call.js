// 窗邊呼救的人：SOP 先派人過去，沒有空的小組就從搜空房間的抽一組，雲梯也會去接；下一步不拿雲梯組當理由
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 3 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  let inc = null; for (let i = 0; i < 80 && !(inc && inc.k === 'hifire'); i++) { S.inc.length = 0; inc = spawn({ k: 'hifire' }); }
  const o = {}; inc.rev = 1; sendLv(inc, 2); reindex(); tacInit(inc); TAC.id = inc.id; const B = inc.tac;
  let n = 0; while (n++ < 6000 && !(B.sq.filter((q) => q.ty === 'pump' && tacReady(q)).length >= 3)) step(0.05);
  const x = B.cells.find((c) => c.ty === 'room' && c.f > B.of && c.h < 0.05 && c.sl < 1 && B.L.N[c.c].wins.length),
    y = B.cells.find((c) => c.ty === 'room' && c.f > B.of && c.h < 0.05 && c.c !== x.c && c.sl < 1);
  B.civs = [{ id: 'w1', f: x.f, c: x.c, state: 'window', atWin: 1, revealed: 1, hp: 1, why: 'leg' }];
  for (const c of B.cells) { c.vic = 0; c.call = 0; c.rep = 0; }
  o['算是窗邊呼救'] = tacWinCall(B, x) && !tacWinCall(B, y);
  const ps = B.sq.filter((q) => q.ty === 'pump');
  for (const q of B.sq) Object.assign(q, { task: 'rit', pc: 0, carry: 0, prev: null });
  Object.assign(ps[0], { task: 'search', f: y.f, c: y.c, tf: y.f, tc: y.c, air: 0.9, line: 0, mt: 0 });
  tacAiCallFirst({ inc, B, M: { search: 1 } });
  o['抽一組過去'] = ps[0].task === 'search' && ps[0].tf === x.f && ps[0].tc === x.c;
  ps[0].task = 'search'; ps[0].tf = y.f; ps[0].tc = y.c; ps[0].pc = 1;
  tacAiCallFirst({ inc, B, M: { search: 1 } });
  o['玩家指揮的不動'] = ps[0].tf === y.f && ps[0].tc === y.c;
  Object.assign(ps[0], { task: 'overhaul', pc: 0 });
  tacAiCallFirst({ inc, B, M: { search: 1 }, burning: [x] });
  o['還有火時不放下餘燼'] = ps[0].task === 'overhaul';
  tacAiCallFirst({ inc, B, M: { search: 1 }, burning: [] });
  o['火都滅了就先去救人'] = ps[0].task === 'search' && ps[0].tf === x.f && ps[0].tc === x.c;
  for (const q of B.sq) q.task = 'rit';
  const L = { ...ps[0], u: 'L9', cs: '測試21', ty: 'ladder', task: 'idle', f: -1, rdy: 0 }; B.sq.push(L);
  o['不拿雲梯組當理由'] = !tacHowGo(inc, B, { f: x.f, c: x.c, p: 0 }).how.includes('測試21');
  return o;
})()`);
check('263. 窗邊呼救優先：SOP 派人過去，沒有空的就抽搜空房間的，玩家指揮的不動', Object.values(r).every(Boolean), r);
