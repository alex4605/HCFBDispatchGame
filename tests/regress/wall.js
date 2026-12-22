'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 確定性測試：起火室維持全面燃燒，量測不同材質共用牆的燒穿時間（現場分鐘）
  const r = await p.evaluate(() => {
    const k = 'hifire';
    S.spawn = 999;
    for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
    for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
    for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
    const inc = S.inc[0];
    sendLv(inc, 2);
    reindex();
    auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) {
      step(0.05);
      n++;
    }
    tacInit(inc);
    const B = inc.tac;
    const src = B.cells.find((x) => x.ty === 'room' && B.L.N[x.c].wl.length >= 1 && x.f === B.of);
    if (!src) return { noSrc: 1 };
    const res = {};
    for (const m of ['wood', 'gyp', 'rc']) {
      B.wd = new Map();
      B.wbr = [];
      const o = B.L.N[src.c].wl[0];
      B.wmat.set(tacWallKey(src.c, o), m);
      let t = 0;
      for (; t < 9000; t++) {
        src.h = 1;
        src.fu = 1;
        src.wet = 0;
        tacFire(inc, B, 0.05);
        const st = tacWallSt(B, src.f, src.c, o);
        if (st && st.br) break;
      }
      res[m] = Math.round((t * 0.05 * TAC_RT) / 60);
    }
    return { res, prof: B.wprof, fin: src.fin };
  });
  ok(
    '牆體防火時效：木作約 10 分、輕隔間約 20 分燒穿，RC 75 分鐘內不燒穿',
    r.res &&
      r.res.wood >= 8 &&
      r.res.wood <= 13 &&
      r.res.gyp >= 17 &&
      r.res.gyp <= 24 &&
      r.res.rc >= 75 &&
      !errs.length,
    r,
  );
  await p.close();
};
