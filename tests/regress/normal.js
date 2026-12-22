'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  const r = await p.evaluate(() => {
    S.day = 4;
    for (let i = 0; i < 12000; i++) {
      step(0.05);
      if (i % 50 === 0) {
        reindex();
        for (const inc of S.inc) if (!onScene(inc).length) auto(inc);
      }
    }
    return { t: Math.round(S.t), solved: S.solved, rep: Math.round(S.rep) };
  });
  ok('一般玩法 600 秒', r.solved > 3 && !errs.length, { ...r, errs: errs.slice(0, 3) });
  await p.close();
};
