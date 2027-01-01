// RTF 兩名嫌犯：警組分頭追，不全部擠在入口；濃煙擋住去路時不會永遠空等
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  const mk = () => {
    for (let i = 0; i < 80; i++) {
      S.inc = [];
      const inc = spawn({ k: 'terror' });
      if (!inc || inc.k !== 'terror') continue;
      inc.rev = 1; S.spawn = 9e9; tacInit(inc);
      const B = inc.tac;
      if (!(B && B.rtf && B.F === 1 && B.rtf.threats.length === 2)) continue;
      const g = geo(B);
      if (g) return [inc, B, B.rtf, g];
    }
    throw new Error('沒有兩名嫌犯、格局又合適的單層現場');
  };
  // 一名在入口隔壁、一名在最遠處，路線不經過前者；格局不合的現場重抽
  const geo = (B) => {
    const ex = tacRtfEx(B);
    const ds = B.L.N.filter((n) => n.c !== ex.c && !n.court).map((n) => ({ c: n.c, p: tacPath(B, ex.f, ex.c, ex.f, n.c) })).filter((x) => x.p.length);
    const a = ds.find((x) => x.p.length === 1 && ds.some((y) => y.p.length > 2 && y.p[0][1] !== x.c));
    const b = a && ds.filter((y) => y.p.length > 2 && y.p[0][1] !== a.c).sort((x, y) => y.p.length - x.p.length)[0];
    return b ? { ex, ds, a, b } : null;
  };
  const [inc, B, R, { ex, ds, a, b }] = mk(), far = R.threats[0], near = R.threats[1];
  Object.assign(near, { f: ex.f, c: a.c, lkpF: ex.f, lkpC: a.c, seen: 1, hide: 0 });
  Object.assign(far, { f: ex.f, c: b.c, lkpF: ex.f, lkpC: b.c, seen: 0, hide: 0 });
  R.civs = []; for (const x of B.cells) x.vic = 0;
  R.pol = [1, 2, 3, 4].map((i) => ({ id: 900 + i, cs: '測' + i, tier: 'patrol', n: 2, f: ex.f, c: ex.c, state: 'cordon', mt: 0, fireT: 1, supT: 0, carry: 0, aidT: 0 }));
  for (let t = 0; t < 2; t += 0.1) { S.t += 0.1; tacRtfPolice(inc, B, R, [near, far], ex, false, 0.1); }
  const cnt = (t) => R.pol.filter((p) => p.tid === t.id).length;
  o['兩名嫌犯各有兩組在追'] = cnt(near) === 2 && cnt(far) === 2;
  o['追遠處那名的警組離開入口'] = R.pol.filter((p) => p.tid === far.id).every((p) => p.c !== ex.c);
  for (let t = 0; t < 1; t += 0.1) { S.t += 0.1; tacRtfPolice(inc, B, R, [far], ex, false, 0.1); }
  o['只剩一名時全部去追他'] = cnt(far) === 4;

  // 濃煙把最後目擊位置封住、人在別處：改往別處搜索
  R.hz = { smk: 1, arson: 0, lit: null, barr: null, lad: { none: 1 }, unT: 0 };
  const smoke = (on) => { for (const x of B.cells) { x.s = on(x) ? 0.9 : 0; x.h = 0; } };
  smoke((x) => x.c === b.c);
  const other = ds.find((x) => x.p.length === 1);
  Object.assign(far, { c: other.c, lkpC: b.c, seen: 0, state: 'active', hp: 2 });
  for (let t = 0; t < 14; t += 0.5) { S.t += 0.5; tacRtfBarrStep(inc, B, R, R.hz, [far], 0.5); }
  o['目擊位置被煙封住會改找別處'] = far.lkpC === other.c;
  // 嫌犯躲在煙的另一邊：最後會往出口逃，警方到得了
  const mid = b.p.slice(0, -1).map((q) => q[1]);
  smoke((x) => x.c !== b.c && x.c !== ex.c);
  Object.assign(far, { c: b.c, lkpC: b.c, hide: 1, hideT: 999 });
  let t = 0;
  for (; t < 180 && !tacRtfReach(B, ex.f, ex.c, far.f, far.c); t += 0.5) { S.t += 0.5; tacRtfBarrStep(inc, B, R, R.hz, [far], 0.5); }
  o['被煙隔開的嫌犯不會永遠追不到'] = mid.length > 0 && t >= 60 && t < 180;
  return o;
})()`);
for (const k in r) check('RTF 兩名嫌犯：' + k, r[k] === true, JSON.stringify(r[k]));
