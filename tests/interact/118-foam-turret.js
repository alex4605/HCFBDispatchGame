// 車頂砲塔打泡沫：誰出哪一種、高倍率 CAFS 有沒有加成、介面怎麼寫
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
    const q = { ...tacSquadBase(B.arr), u: u.id, cs: u.cs, code, ty: TAC_SQ[code], n: 3, cafs: u.cafs || code === '機' ? 1 : 0,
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
  const arff = shot(inc, B, '機'), f57 = shot(inc, B, '57'), hi = shot(inc, B, '57', { foamPow: 1.22 }), w = shot(inc, B, '11', { water: 1 });
  o.arff = arff.nm.includes('B 類泡沫') && arff.l === '泡沫砲塔' && arff.used > 0;
  o.f57 = f57.nm.includes('B 類泡沫') && f57.used > 0;
  o.hi = hi.t < f57.t;
  o.water = w.nm === '車頂砲塔（清水）' && w.l === '車頂砲塔' && !w.used;
  const m = go('mfire'), M = m.tac;
  o.cafs = shot(m, M, '57').nm.includes('A 類 CAFS');
  o.plain = shot(m, M, '機').nm === '車頂砲塔（清水）';
  return o;
})()`);
check(
  '448. 泡沫砲塔：機場消防車與泡沫車對油火打 B 類、高倍率 CAFS 有加成、介面標出種類',
  Object.values(a).every(Boolean),
  a,
);
