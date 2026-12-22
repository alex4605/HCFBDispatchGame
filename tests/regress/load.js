'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  ok('載入無錯誤', !errs.length, errs.slice(0, 3));
  await p.close();
};
