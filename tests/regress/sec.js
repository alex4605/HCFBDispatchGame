// 分區指揮：列車出軌建成兩個分區戰術板、總傷患 40～60、佔 2～4 格；轉移分區生效，AI 代理全部分區後結案
'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  const r = await p.evaluate(() => {
    const k = 'derail';
    S.spawn = 999;
    for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
    for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
    for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
    const inc = S.inc[0];
    if (!inc) return { none: 1 };
    sendLv(inc, 3);
    reindex();
    auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000 && S.inc.includes(inc)) {
      step(0.05);
      n++;
    }
    tacInit(inc);
    const o = {
      foot: inc.foot && inc.foot.length,
      secs: inc.tacS && inc.tacS.length,
      tot: inc.tacS ? inc.tacS.reduce((a, B) => a + B.vtot, 0) : 0,
      mv: -1,
      split: 0,
    };
    for (let t = 0; t < 60000 && S.inc.includes(inc); t++) {
      step(0.05);
      if (inc.req && t % 20 === 0) answer(inc, true, false);
      if (t === 400) {
        const B = inc.tacS[0],
          q = B.sq.find((q) => !q.vol && !q.tri && !q.carry && !(q.bCarry && q.bCarry.length));
        if (q) {
          TAC.ms = [q.u];
          tacSecMove(inc, B, 1);
          o.mv = S.units.find((u) => u.id === q.u).tsec;
        }
      }
      if (t === 800) o.split = inc.tacS.every((B) => B.sq.length > 0) ? 1 : 0;
    }
    o.closed = !S.inc.includes(inc);
    return o;
  });
  ok(
    '分區指揮（列車出軌）',
    r.secs === 2 &&
      r.tot >= 40 &&
      r.tot <= 60 &&
      r.foot >= 2 &&
      r.foot <= 4 &&
      r.mv === 1 &&
      r.split &&
      r.closed &&
      !errs.length,
    { ...r, errs: errs.slice(0, 3) },
  );
  await p.close();
};
