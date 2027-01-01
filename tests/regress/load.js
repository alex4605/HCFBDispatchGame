'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  ok('載入無錯誤', !errs.length, errs.slice(0, 3));

  // 桌面頂欄：各種寬度與內容長短都只有一排，收起來的按鈕在 ☰ 裡找得到
  const bad = [];
  for (const w of [1920, 1761, 1745, 1440, 1280, 1100, 1024, 821]) {
    await p.setViewportSize({ width: w, height: 800 });
    for (const busy of [false, true]) {
      const r = await p.evaluate((busy) => {
        const h = document.querySelector('header'),
          app = $('app');
        $('hMoney').textContent = busy ? '12,345萬' : '2,000萬';
        $('hScore').textContent = busy ? '12480' : '0';
        $('btnHQ').textContent = busy ? '局本部 (12)' : '局本部';
        $('hHold').hidden = $('btnSday').hidden = !busy;
        $('btnSday').textContent = busy ? '🌀 強烈颱風 剩 120 秒' : '';
        headerFit();
        const seen = (/** @type {Element} */ e) => e.getClientRects().length > 0;
        const row = [...h.querySelectorAll('button,.chip,.brand')].filter(seen).map((e) => e.getBoundingClientRect());
        row.sort((a, b) => a.left - b.left);
        const out = [];
        if (row.some((x) => x.bottom > h.getBoundingClientRect().bottom)) out.push('換行');
        if (row.some((x) => x.right > innerWidth)) out.push('超出畫面');
        if (row.some((x, i) => i && x.left < row[i - 1].right - 1)) out.push('重疊');
        app.classList.add('mob-menu-open');
        const lost = [
          'btnHQ',
          'btnTC',
          'btnCity',
          'btnCouncil',
          'btnPol',
          'btnDoh',
          'btnRoster',
          'btnRoe',
          'btnHelp',
          'btnFs',
        ];
        out.push(...lost.filter((id) => !seen($(id))));
        app.classList.remove('mob-menu-open');
        return out;
      }, busy);
      if (r.length) bad.push([w, busy, ...r]);
    }
  }
  ok('頂欄在桌面各寬度都只有一排，收起來的按鈕都在 ☰ 裡', !bad.length, bad);
  await p.close();
};
