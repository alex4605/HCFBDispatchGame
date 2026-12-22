'use strict';
const { page, ok, addFail, SEED, TAC_KINDS, TAC_KNOWN_OPEN, tacCap, TAC_RUN } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  let closed = 0,
    n = 0;
  const open = [],
    known = [],
    fixed = [];
  for (const k of TAC_KINDS) {
    const { p, errs } = await page(b);
    const r = await p.evaluate(eval(TAC_RUN), [k, tacCap(k)]),
      done = r.closed || r.early;
    console.log('  ', JSON.stringify(r), errs.slice(0, 2).join(' | '));
    if (TAC_KNOWN_OPEN[k]) {
      (done ? fixed : known).push(k);
    } else {
      n++;
      if (done) closed++;
      else open.push(k);
    }
    if (errs.length) addFail();
    await p.close();
  }
  for (const k of known) console.log('WARN 已知未結案 ' + k + '：' + TAC_KNOWN_OPEN[k]);
  for (const k of fixed) console.log('NOTE ' + k + ' 這次結案了，確認穩定後可從 TAC_KNOWN_OPEN 移除');
  // 種子固定，結果可重現：除已知清單外，任何未結案都算失敗
  ok('戰術 AI 結案率', !open.length, { closed, n, open, seed: SEED });
  if (open.length) console.log('重現：SEED=' + SEED + ' node tests/regress.js tac（未結案：' + open.join('、') + '）');
};
