'use strict';
const path = require('path');
const { ok, SEED } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  // 網頁發布包（GitHub Pages／itch.io）：最小化 bundle、雜湊檔名、載入畫面、封鎖本機儲存、zip 結構
  const { buildWeb } = require('../../scripts/build-web.js');
  const out = buildWeb();
  const webURL = 'file://' + path.join(out.dir, 'index.html');
  const zipBuf = require('fs').readFileSync(out.zip);
  const zipNames = [];
  for (let i = 0; i + 46 <= zipBuf.length; i++)
    if (zipBuf.readUInt32LE(i) === 0x02014b50) {
      const n = zipBuf.readUInt16LE(i + 28);
      zipNames.push(zipBuf.toString('utf8', i + 46, i + 46 + n));
    }
  ok(
    '發布包 zip 根目錄有 index.html 與雜湊命名的 bundle',
    zipNames.includes('index.html') && zipNames.includes('dist/' + out.bundleName),
    {
      zipNames,
    },
  );
  const run = async (opt) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    if (opt.noStorage)
      await ctx.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          configurable: true,
          get() {
            throw new DOMException('Access is denied for this document.', 'SecurityError');
          },
        });
      });
    if (opt.noBundle) await ctx.route('**/dist/*.js', (r) => r.abort());
    const p = await ctx.newPage();
    const errs = [];
    // 記下載入畫面回報過的階段與進度
    await p.addInitScript(() => {
      const log = (window.__boot = []);
      let api;
      Object.defineProperty(window, 'hcfbBoot', {
        get: () => api,
        set: (v) => {
          const stage = v.stage;
          v.stage = (k, f, t) => {
            log.push([k, f, t]);
            stage(k, f, t);
          };
          api = v;
        },
      });
    });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(webURL + '?seed=' + SEED);
    // 開機分段進行，等載入畫面自己收起來；載入失敗時畫面會留著
    if (opt.noBundle) await p.waitForTimeout(500);
    else await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 20000 });
    const boot = await p.evaluate(() => window.__boot);
    // 載入後先是標題畫面：背景只有示範城市在跑，生涯還沒開始；選了模式才開始乾淨的一局
    const title = opt.noBundle ? null : await p.evaluate(() => TITLE.on && (S.t === 0 || S.side === 'title'));
    const ver = opt.noBundle ? '' : await p.textContent('#title .tt-ver');
    if (!opt.noBundle) {
      await p.click('[data-tt="new"]');
      await p.click('[data-tt="start:new"]');
      await p.waitForTimeout(1500);
    }
    const st = await p.evaluate(() => {
      const boot = document.getElementById('boot');
      return {
        boot: boot ? boot.className || 'shown' : '',
        bootTxt: boot ? boot.textContent.slice(0, 80) : '',
        t: typeof S !== 'undefined' ? S.t : null,
        side: typeof S !== 'undefined' ? S.side || '' : '',
        toast: (document.getElementById('toastStack') || { textContent: '' }).textContent.includes('無法使用本機儲存'),
        saveWarn: typeof saveHTML === 'function' ? saveHTML().includes('無法使用本機儲存') : null,
      };
    });
    // 從選單讀檔：重建城市時顯示同一個載入畫面，做完收起、回到存檔的進度
    const load = opt.load
      ? await (async () => {
          await p.evaluate(() => {
            S.money = 4321;
            saveAction('save:2');
            S.money = 1;
            window.__boot.length = 0;
            titleOpen('save', true);
          });
          await p.click('#title [data-save="load:2"]');
          await p.click('#title [data-save="confirm"]');
          const shown = await p.evaluate(() => !!document.getElementById('boot'));
          await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 20000 });
          return p.evaluate(
            (shown) => ({ shown, money: S.money, title: TITLE.on, booting, at: window.__boot.slice() }),
            shown,
          );
        })()
      : null;
    await ctx.close();
    return { st: { ...st, title }, errs, boot, ver, load };
  };
  const { boot, ver, load, ...a } = await run({ load: true });
  ok('主選單顯示 package.json 的版本', ver === '版本 ' + require('../../package.json').version, { ver });
  // BOOT_N 的步數要和 buildSteps、resetSteps、bootSteps 的 yield 一致：每階段由 0 開始等距前進，最後一步停在 (n-1)/n
  const evenly = (log, min) =>
    ['city', 'fleet', 'title'].every((k) => {
      const s = log.filter((x) => x[0] === k);
      return s.length >= min && s.every((x, i) => Math.abs(x[1] - i / s.length) < 1e-9 && x[2]);
    });
  const even = evenly(boot, 2);
  ok('載入畫面依序回報各階段與正在載入的項目', even, even ? undefined : boot);
  ok(
    '發布包載入後移除載入畫面、停在標題，選模式後開始模擬',
    !a.st.boot && a.st.title && a.st.t > 0 && a.st.t < 10 && !a.st.side && !a.errs.length && !a.st.toast,
    a,
  );
  ok(
    '讀取存檔時顯示載入畫面與進度，做完回到存檔的進度',
    load.shown && load.money === 4321 && !load.title && !load.booting && evenly(load.at, 1) && !a.errs.length,
    load,
  );
  const n = await run({ noStorage: true });
  ok(
    '封鎖本機儲存（itch.io iframe／無痕）仍可遊玩並提示匯出存檔',
    !n.st.boot && n.st.title && n.st.t > 0 && n.st.t < 10 && !n.st.side && !n.errs.length && n.st.toast,
    n,
  );
  const m = await run({ noBundle: true });
  ok('bundle 載入失敗時載入畫面改顯示錯誤說明', m.st.boot === 'err' && m.st.bootTxt.includes('載入失敗'), m);
};
