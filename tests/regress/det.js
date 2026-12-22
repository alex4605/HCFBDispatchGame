'use strict';
const path = require('path');
const { page, ok, DET_RUN } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  // 更新 golden 前先重建 dist/app.bundle.js：頁面載入的是 bundle，舊 bundle 會算出與 CI 不同的雜湊
  if (process.env.UPDATE_GOLDEN) require('../../scripts/build-bundle.js').buildBundle({ write: true });
  const { p, errs } = await page(b, 5);
  const st = await p.evaluate(eval(DET_RUN));
  const fs = require('fs'),
    gf = path.join(__dirname, '..', 'golden.json');
  const h = require('crypto').createHash('sha256').update(st).digest('hex').slice(0, 16),
    g = fs.existsSync(gf) ? JSON.parse(fs.readFileSync(gf, 'utf8')) : {};
  if (process.env.UPDATE_GOLDEN) {
    g.det = h;
    fs.writeFileSync(gf, JSON.stringify(g, null, 1) + '\n');
    console.log('golden.json 已更新：' + h);
  }
  ok('固定劇本狀態雜湊與 golden 相同（重構不改變模擬結果）', g.det === h, {
    hash: h,
    golden: g.det,
    size: st.length,
    errs: errs.slice(0, 3),
    hint: g.det === h ? undefined : '若是刻意改動玩法：UPDATE_GOLDEN=1 node tests/regress.js det（會先重建 bundle）',
  });
  await p.close();
};
