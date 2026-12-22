'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 限定派遣：一般火警不派特一特二與機場消防隊；呼叫特一只派特一；呼叫機場消防派機消
  const r = await p.evaluate(() => {
    S.spawn = 999;
    const mk = (k) => {
      S.inc = [];
      for (const zz in POOL) for (const lv in POOL[zz]) POOL[zz][lv] = [k];
      for (const zz in POOLB) for (const lv in POOLB[zz]) POOLB[zz][lv] = [k];
      for (let i = 0; i < 80; i++) {
        S.inc = [];
        spawn();
        const c = S.inc[0],
          ap = SPOT[SNAME.indexOf('機場')];
        if (c && c.z === 'city' && getF({ ax: c.ax, ay: c.ay }, 1).D[K(ap.x[0], ap.x[1])] !== INF) break;
      }
      return S.inc[0];
    }; // 大型車（機場消防車）可達的市區案件
    const back = () => {
      for (const u of S.units)
        if (u.inc != null) {
          u.inc = null;
          u.st = 'idle';
          u.x = SPOT[u.si].x[0];
          u.y = SPOT[u.si].x[1];
          u.path = [];
        }
      reindex();
    };
    const cs = (inc) => onScene(inc).map((u) => u.cs);
    let inc = mk('mfire');
    sendLv(inc, 3);
    reindex();
    const lv3 = cs(inc).filter((c) => /^特|^機/.test(c));
    back();
    inc = mk('mfire');
    sendPkg(
      inc,
      PKG.find((x) => x.n === '呼叫特一'),
    );
    reindex();
    const c1 = cs(inc);
    back();
    inc = mk('mfire');
    sendPkg(
      inc,
      PKG.find((x) => x.n === '呼叫機場消防'),
    );
    reindex();
    const af = cs(inc);
    return { lv3, c1, af };
  });
  ok(
    '限定派遣（特一特二、機場消防隊）',
    !r.lv3.length &&
      r.c1.length &&
      r.c1.every((c) => /^特一/.test(c)) &&
      r.af.some((c) => /^機消/.test(c)) &&
      !errs.length,
    r,
  );
  await p.close();
};
