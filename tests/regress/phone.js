// 手機實際點一遍：載入、開新局、派遣、戰術畫面、換分頁、存檔後重新整理再接著玩。不暫停主迴圈，和玩家看到的一樣
// BROWSER=webkit 用 Safari 的核心跑（CI 的 Safari 項目）
'use strict';
const path = require('path');
const { ok, SEED } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { devices } = require('playwright');
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  /** @type {string[]} */
  const errs = [];
  p.on('pageerror', (/** @type {Error} */ e) => errs.push(e.message));
  p.on('console', (/** @type {any} */ m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  const booted = () => p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 30000 });
  /** 版面有沒有超出畫面、地圖有沒有畫出來 @param {string} sel */
  const look = (sel) =>
    p.evaluate((/** @type {string} */ sel) => {
      const c = /** @type {HTMLCanvasElement} */ (document.querySelector(sel)),
        g = c.getContext('2d'),
        px = new Set();
      for (let i = 1; i < 20; i++)
        for (let j = 1; j < 20; j++)
          px.add(
            g
              .getImageData((c.width * i) / 20, (c.height * j) / 20, 1, 1)
              .data.slice(0, 3)
              .join(),
          );
      return { over: document.documentElement.scrollWidth - innerWidth, colors: px.size };
    }, sel);
  const good = (/** @type {{ over: number, colors: number }} */ r) => r.over <= 0 && r.colors > 8;

  await p.goto('file://' + path.resolve(__dirname, '..', '..', 'index.html') + '?seed=' + SEED);
  await booted();
  await p.tap('[data-tt="new"]');
  await p.tap('[data-tt="start:cont"]');
  await p.waitForFunction(() => !TITLE.on);
  await p.waitForTimeout(500);
  const map = await look('#cv');
  ok('手機開新局：地圖畫得出來，版面不超出畫面', good(map) && !errs.length, { ...map, errs: errs.slice(0, 3) });

  // 一件火警：從案件清單點進去派遣，快轉到抵達後開戰術畫面
  const id = await p.evaluate(() => {
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === 'mfire'); i++) {
      S.inc = [];
      inc = spawn({ k: 'mfire' });
    }
    S.spawn = S.dspawn = 9e9;
    dirty();
    ui();
    return inc.id;
  });
  /** @type {Record<string, any>} */
  const tabs = {};
  for (const t of ['calls', 'map', 'detail', 'units']) {
    const q = p.locator('[data-mobtab="' + t + '"]').last();
    if (!(await q.count()) || !(await q.isVisible())) continue;
    await q.tap();
    await p.waitForTimeout(150);
    tabs[t] = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  }
  ok('手機切換下方分頁都不超出畫面', Object.keys(tabs).length > 1 && Object.values(tabs).every((v) => v <= 0), tabs);
  const on = await p.evaluate((/** @type {number} */ id) => {
    const inc = findInc(id);
    sendLv(inc, 2);
    reindex();
    auto(inc);
    for (let i = 0; i < 20000 && !inc.rev; i++) step(0.05);
    tacInit(inc);
    tacOpen(inc);
    return !!inc.tac;
  }, id);
  await p.waitForTimeout(1200);
  const box = await p.locator('#tcv').boundingBox();
  if (box) await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await p.waitForTimeout(300);
  const tac = await look('#tcv');
  ok('手機戰術畫面：畫得出來、可以點，版面不超出畫面', on && good(tac) && !errs.length, {
    ...tac,
    errs: errs.slice(0, 3),
  });

  const day = await p.evaluate(() => {
    tacClose('測試');
    S.day = 6;
    saveAuto();
    return saveRead(saveSlot).s.day;
  });
  await p.reload();
  await booted();
  await p.locator('[data-tt^="go:"]').first().tap();
  await p.waitForFunction(() => !TITLE.on && !document.getElementById('boot'), null, { timeout: 30000 });
  const back = await p.evaluate(() => S.day);
  ok('手機存檔後重新整理，可以接著玩', day === 6 && back === 6 && !errs.length, { day, back, errs: errs.slice(0, 3) });
  await ctx.close();
};
