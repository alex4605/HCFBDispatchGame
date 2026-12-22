'use strict';
const { page, ok, addFail, TAC_KINDS, TAC_KNOWN_OPEN, tacCap, TAC_RUN } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const seeds = Number(process.env.SEEDS || 5),
    s0 = Number(process.env.SEED_FROM || 1),
    rows = [];
  for (const k of [...new Set(TAC_KINDS)]) {
    let c = 0;
    const bad = [];
    for (let s = s0; s < s0 + seeds; s++) {
      const { p, errs } = await page(b, s);
      const r = await p.evaluate(eval(TAC_RUN), [k, tacCap(k)]);
      if (r.closed || r.early) c++;
      else bad.push(s);
      if (errs.length) addFail();
      await p.close();
    }
    rows.push({ k, c, bad });
    console.log(
      '  ' +
        k.padEnd(12) +
        ' ' +
        c +
        '/' +
        seeds +
        (bad.length ? '  未結案種子 ' + bad.join(',') : '') +
        (TAC_KNOWN_OPEN[k] ? '  （已知）' : ''),
    );
  }
  const flaky = rows.filter((r) => r.c < seeds && !TAC_KNOWN_OPEN[r.k]);
  console.log('不穩定案類：' + (flaky.map((r) => r.k + '（種子 ' + r.bad.join(',') + '）').join('、') || '無'));
  // SOAK_STRICT=1（CI）：任何非已知案類未結案即失敗，並印出重現指令
  if (process.env.SOAK_STRICT)
    ok(
      '多種子戰術 AI 結案（種子 ' + s0 + '～' + (s0 + seeds - 1) + '）',
      !flaky.length,
      flaky.map((r) => ({ k: r.k, seeds: r.bad, repro: 'SEED=' + r.bad[0] + ' node tests/regress.js tac' })),
    );
};
