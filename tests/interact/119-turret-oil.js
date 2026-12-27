// 車頂砲塔打油料火：沒有 B 類泡沫時壓制力降低，一般火不受影響
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `
  S.spawn = 1e9; S.dspawn = 1e9;
  const go = (k) => {
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacInit(inc);
    return inc;
  };
  // 指定車種用砲塔打同一處，回傳壓到一成要幾秒、面板文字與用掉的原液
  const shot = (inc, B, code, over) => {
    const u = S.units.find((x) => x.code === code), left = u.fbL;
    u.fbL = undefined;
    const q = { ...tacSquadBase(B.arr), u: u.id, cs: u.cs, code, ty: TAC_SQ[code], n: 3, cafs: (over && over.cafs) || u.cafs || code === '機' ? 1 : 0,
      vcfg: { ...u.vstats, pumpMult: 1, ...over }, seen: 1 };
    if (over && over.water) q.cafs = q.vcfg.foamSys = 0;
    const sq = B.sq; B.sq = [q];
    const ok = (x) => !tacCan(B, q, 'sky', x.f, x.c), x = B.cells.find((y) => y.fuel && ok(y)) || B.cells.find(ok), old = { ...x };
    Object.assign(x, { h: 1, hz: 0 });
    Object.assign(q, { task: 'sky', lf: x.f, lc: x.c, line: 1, pf: 1, src: 'pump', ws: q.tside });
    const nm = tacNoz(B, q), prog = tacTaskProg(inc, B, q), cap = foamLeft(u);
    let t = 0;
    for (; t < 13 && x.h > 0.1 && q.task === 'sky'; t += 0.05) tacSquadOutTask(inc, B, q, 'sky', 0.05, 1);
    const used = cap - foamLeft(u);
    for (const k of Object.keys(x)) delete x[k];
    Object.assign(x, old); B.sq = sq; u.fbL = left;
    return { nm, l: prog && prog.l, t, used };
  };`;

const a = createAppSandbox({ seed: 9 }).run(`(() => {
  ${START}
  const o = {}, inc = go('aircraft'), B = inc.tac;
  const f = shot(inc, B, '57'), cafs = shot(inc, B, '11', { cafs: 1 }), w = shot(inc, B, '11', { water: 1 });
  o.slow = w.t > f.t * 2.5;
  o.a = cafs.t < w.t && cafs.t > f.t * 1.4;
  const m = go('mfire');
  o.plain = Math.abs(shot(m, m.tac, '機').t - shot(m, m.tac, '11', { water: 1 }).t) < 0.2;
  return o;
})()`);
check('449. 清水砲塔壓油料火比 B 類泡沫慢，一般火不變', Object.values(a).every(Boolean), a);
