// 建物大門：有管理室不上鎖、屋主跑出來的透天多半已打開、沒關門時煙流通、派人門控可以擋住
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const clone = (x, M = new Map()) => {
    if (!x || typeof x !== 'object') return x;
    if (M.has(x)) return M.get(x);
    if (x instanceof Set) return new Set(x);
    const y = x instanceof Map ? new Map() : Array.isArray(x) ? [] : Object.create(Object.getPrototypeOf(x));
    M.set(x, y);
    if (x instanceof Map) x.forEach((v, k) => y.set(k, clone(v, M)));
    else for (const k of Object.keys(x)) y[k] = clone(x[k], M);
    return y;
  };
  o.guard = true;
  for (let s = 1; s <= 8; s++) {
    titleOpen('quick'); quickStart('apt', s);
    const B = findInc(QT.inc).tac;
    if (!B.by.gd || B.ents.some((e) => !e.shop && e.lock) || !B.ents.some((e) => !e.shop && e.known)) o.guard = false;
    tacOutroEnd();
  }
  // 透天：屋主在外面的，大門一定開過；其他的照舊可能上鎖；有一部分沒把門帶上
  S.spawn = 999;
  let own = 0, bad = 0, lock = 0, ajar = 0, keep = null;
  for (let i = 0; i < 70; i++) {
    S.inc = [];
    const inc = spawnK({ k: 'mfire' });
    if (!inc) continue;
    tacInit(inc);
    const B = inc.tac;
    if (B.T.lay !== 'house') continue;
    const ms = B.ents.filter(tacDmMain),
      m = ms.find((e) => !e.lock) || ms[0], ow = B.civ.ppl && B.civ.ppl.some((p) => p.ty === 'owner');
    if (ow) { own++; if (m.lock) bad++; } else if (m.lock) lock++;
    if (m.ajar) { ajar++; if (B.of === B.bf && B.F === 3 && !keep) keep = [inc, clone(B), B.ents.indexOf(m)]; }
  }
  o.n = [own, bad, lock, ajar];
  o.house = own > 15 && bad === 0 && lock > 0 && ajar > 4 && ajar < own * 0.7;
  // 同一把火燒 150 秒：門沒關燒得比較大，派人門控就和關著一樣
  const burn = (ajar, dc) => {
    const B = clone(keep[1]), m = B.ents[keep[2]];
    m.ajar = ajar; B.fp = null; B.ppvT = 0;
    B.sq = dc ? [{ task: 'dctrl', side: m.side, dside: m.side, f: -1, c: 0, u: 1, cs: '測試' }] : [];
    const r0 = rng; rng = () => 0.99;
    for (let t = 0; t < 1500; t++) tacFire(keep[0], B, 0.1);
    rng = r0;
    return B.cells.reduce((a, x) => a + x.h, 0);
  };
  const shut = burn(0), open = burn(1), ctl = burn(1, 1);
  o.fire = [shut, open, ctl].map((x) => +x.toFixed(2));
  o.flow = open > shut * 1.02 && Math.abs(ctl - shut) < (open - shut) * 0.5;
  return o;
})()`);
check(
  '224. 建物大門：有管理室不上鎖、屋主跑出來的透天門已打開、有人沒關門時煙會流通，門控可以擋住',
  r.guard && r.house && r.flow,
  r,
);
