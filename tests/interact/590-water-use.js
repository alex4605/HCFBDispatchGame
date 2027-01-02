// 用水紀錄：累計、來源、最高流量、結案報告與統計；只做記錄，不改變模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, near = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y));
  S.spawn = 1e9; S.dspawn = 1e9;
  const inc = spawnK({ k: 'mfire' });
  o.none = wuRowHTML(inc) === '' && wuSum(inc).length === 0;
  sendLv(inc, 2); reindex(); auto(inc);
  let n = 0, mono = true, last = 0, sum = true, row = '', open = false;
  while (S.inc.includes(inc) && n < 60000) {
    step(0.05); n++; S.spawn = 1e9; S.dspawn = 1e9;
    if (!open && inc.rev && onScene(inc).some((u) => u.st === 'work')) { tacOpen(inc); open = true; }
    const U = inc.wu;
    if (!U) continue;
    if (U.L < last - 1e-9) mono = false;
    last = U.L;
    if (n % 200 === 0) sum = sum && near(U.hyd + U.tender + U.draft + U.tank, U.L);
    if (wuHas(inc) && !row) row = wuRowHTML(inc) + '|' + tacWaterHTML(inc, inc.tac, 2, true);
  }
  o.mono = mono && last > 500;
  o.sum = sum;
  o.row = row.split('累計用水').length === 3;
  const h = S.stats.hist[0], R = new Map(h.repObj.sum);
  o.rep = R.get('總用水量') === wuTon(inc.wu.L) && /L\\/min/.test(R.get('最高流量')) && /噸/.test(R.get('水的來源'));
  o.hist = h.wl === Math.round(inc.wu.L);
  o.top = S.stats.wat.length === 1 && S.stats.wat[0].L === h.wl && /用水最多的火警/.test(hqStatsHTML()) && hqStatsHTML().includes(wuTon(h.wl));
  // 只留最多的五件，多的在前
  for (let i = 1; i <= 7; i++) wuRecord({ addr: 'A' + i, wu: { ...inc.wu, L: i * 1e6 } }, S.stats, 'T', true);
  o.five = S.stats.wat.map((x) => x.L / 1e6).join() === '7,6,5,4,3';
  wuRecord({ addr: '', wu: { ...inc.wu, L: 9e9 } }, S.stats, 'T', false);
  o.fireOnly = S.stats.wat[0].L === 7e6;
  return o;
})()`);
check('590. 用水紀錄：累計、來源合計、面板、結案報告、統計前五名', Object.values(a).every(Boolean), a);

const b = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, k = WS_LPM / 6, near = (x, y) => Math.abs(x - y) < 1e-6;
  const inc = spawnK({ k: 'mfire' });
  // 補進水箱的不算用掉；打出去時先算接水後補的，再算車上載來的
  wuStep(inc, 0, 0, 100, 1);
  o.fill = inc.wu.L === 0;
  wuStep(inc, 0, 150, 0, 1);
  o.tank = near(inc.wu.tank, 50 * k) && near(inc.wu.L, 150 * k);
  // 流量換算和面板相同：一條線 950 L/min，現場一分鐘（6 模擬秒）950 公升
  const c = spawnK({ k: 'mfire' });
  c.tac = {};
  for (let i = 0; i < 6; i++) wuStep(c, LPS, 0, 0, 1);
  o.rate = near(c.wu.L, 950) && near(c.wu.pk, 950);
  // 沒開現場圖：平均用水是全開的四分之一，最高流量仍寫全開的
  const d = spawnK({ k: 'mfire' });
  o.strat = near(wagUse(d, 2), wagFull(d, 2) * WAG_STRAT) && WAG_STRAT === 0.25;
  wuStep(d, LPS * WAG_STRAT, 0, 0, 1);
  o.stratPk = near(d.wu.pk, 950);
  delete c.tac;
  o.ton = wuTon(950) === '1 噸' && wuTon(9960) === '10 噸' && wuTon(1234567) === '1,235 噸';
  return o;
})()`);
check('591. 用水紀錄：水箱的水歸給誰、流量換算與噸數寫法', Object.values(b).every(Boolean), b);
