// 下車動畫：每一組整裝時都看得到人（含分梯報到、停在畫面外、雲梯組與 Lv.0 老車），不會只剩進度條；整裝總時間不變
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  quickStart('apt', 5);
  const inc = findInc(TAC.id), B = inc.tac, u = findUnit(B.sq[0].u);
  const cfg = vehFactoryCfg(u.code, false);
  cfg.body.chassis = 0;
  vehApplyToUnit(u, cfg);
  o.lv0 = tacVehLv(u) === 0;
  const t0 = S.t;
  // 車早就到了外圍，現在才報到：不算打開畫面時就在場（tac-seen.js）
  TAC.here.clear();
  u.at = t0 - 60;
  const run = (q, el, tv) => {
    q.rdyDur = tacDressN(B, q);
    q.rdy = t0 + q.rdyDur;
    S.t = t0 + el;
    const a = tacAlightTime(u, q);
    TAC.tv = tv ? { [q.u]: { x: 500, y: 300, vert: false, s: 's', len: 120, wid: 36, gs: 1, ar: Math.min(1, (S.t - a.t0) / a.arr) } } : {};
    const ms = [0, 1, 2].map((i) => tacGearMember(B, q, i, 3, 5, S.t, [500, 340]));
    return { n: ms.filter((m) => m && !m.hide).length, walk: ms.filter((m) => m && m.step).length, k: tacGearStep(B, q).k };
  };
  for (const ty of ['pump', 'ladder', 'resc']) {
    const q = Object.assign({}, B.sq[0], { ty, f: -1, off: 0 });
    const drive = run(q, 1, true), out = run(q, 1.8, true), all = run(q, 2.95, true), open = run(q, 3.5, true);
    o[ty] = (drive.n === 0 && out.n > 0 && out.n < 3 && out.walk > 0 && out.k === 'muster' && all.n === 3 && open.n === 3 && open.k !== 'muster') || [drive, out, all, open];
  }
  // 停在畫面外：走進來，再開始著裝
  const off = Object.assign({}, B.sq[0], { f: -1, off: 1, offD: 24 });
  const w = run(off, 0.6, false), d = run(off, 8, false);
  o.off = (w.n === 3 && w.walk > 0 && w.k === 'walk' && d.n === 3 && d.walk === 0) || [w, d];
  // 集結區、救護組的整裝很短，下車仍在整裝時間內走完
  o.short = [2, 3, 4].every((n) => { const a = tacAlightTime(null, { rdy: 100 + n, rdyDur: n }); return a.arr > 0 && a.out > 0 && a.arr + a.out < n * 0.6; });
  return o;
})()`);
check(
  '197. 下車動畫：Lv.0 車、分梯報到、雲梯組、停在畫面外的小組，整裝時都看得到隊員依序下車',
  Object.values(r).every((v) => v === true),
  r,
);
