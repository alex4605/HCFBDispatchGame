'use strict';
// 評鑑入口：訓練不計、每筆有原因、日報說得出為什麼變；以及山火編組與戰術面板的救護車數量
const fs = require('fs');
const path = require('path');
const { check, createAppSandbox } = require('./harness');

const root = path.resolve(__dirname, '..', '..');
/** @param {string} d @returns {string[]} */
const walk = (d) =>
  fs
    .readdirSync(path.join(root, d), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : /\.(js|ts)$/.test(e.name) ? [d + '/' + e.name] : []));

const rep101 = (() => {
  /** @type {string[]} */
  const bad = [];
  let n = 0;
  for (const f of walk('js').concat(walk('src'))) {
    if (f === 'js/sim/rating.js') continue;
    fs.readFileSync(path.join(root, f), 'utf8')
      .split('\n')
      .forEach((l, i) => {
        const at = f + ':' + (i + 1) + ' ' + l.trim();
        if (/\bS\.rep *([-+*/]=|=[^=])/.test(l) && !(f === 'js/sim/sim.js' && /S\.rep = 0;/.test(l)))
          bad.push('要用 repLose／repGain／repAdd ' + at);
        if (!/\brep(Lose|Gain|Add)\(/.test(l)) return;
        n++;
        if (!/, '[^']+'(, inc)?\)/.test(l)) bad.push('沒寫原因 ' + at);
        if (f.startsWith('js/tac/') && !/, inc\)/.test(l)) bad.push('戰術現場要帶 inc（訓練才不會計入） ' + at);
      });
  }
  const sb = createAppSandbox({ seed: 9 });
  const o = sb.run(`(() => {
    const o = {};
    // 訓練現場爆炸、罹難：評鑑、媒體關係都不動，無線電也不說扣評鑑
    S.rep = 100; S.repWhy = {};
    trainStart(1);
    const inc = findInc(TRAIN.inc);
    for (let i = 0; i < 4000 && !inc.rev; i++) step(0.05);
    if (!inc.tac) tacInit(inc);
    const r0 = S.rep, B = inc.tac, x = B.cells.find((c) => c.ty === 'room');
    const med0 = hazEnsure().rel.med;
    const boom = (i, b) => { const y = b.cells.find((c) => c.ty === 'room'); y.vic = 2; b.bv = { n: '桶', f: y.f, c: y.c, p: 1, r: 1 }; tacBleve(i, b); };
    boom(inc, B);
    hazRel('med', -5, inc);
    o.train = S.rep === r0 && hazEnsure().rel.med === med0 && B.lost >= 2 && !inc.log.some((l) => /評鑑/.test(l.s));
    // 訓練期間，原本的真實案件照樣計
    repLose(3, '案件逾時', { k: 'fire' });
    o.real = Math.abs(S.rep - (r0 - 3)) < 1e-9;
    trainEnd('');
    // 真實現場同樣的爆炸會扣，並說得出原因
    inc.train = 0;
    S.repWhy = {};
    const r1 = S.rep;
    boom(inc, B);
    o.hit = r1 - S.rep >= 14 && S.repWhy['BLEVE 爆炸'] === -8 && S.repWhy['受困者罹難'] <= -6 && inc.log.some((l) => /評鑑 -8/.test(l.s));
    // 不低於 0，記錄的是實際扣掉的量
    S.rep = 2; S.repWhy = {};
    repLose(5, '甲');
    o.floor = S.rep === 0 && S.repWhy['甲'] === -2;
    // 日報：原因加總等於評鑑變化，寫入後重新累計
    S.rep = 100; S.repWhy = {};
    dayRepDaily();
    for (const [w, d] of [['a', -4], ['b', 3], ['c', 2], ['d', 1], ['e', 0.6], ['f', 0.4], ['g', 0.3]]) repAdd(d, w);
    S.day++;
    dayRepDaily();
    const R = S.dayRep.list[0];
    const sum = R.why.reduce((a, x) => a + x.d, 0);
    o.day = R.why[0].w === 'a' && R.why.length === 6 && R.why[5].w === '其他' && Math.abs(sum - 3.3) < 0.05 && !Object.keys(S.repWhy).length && /評鑑為什麼變：a -4/.test(dayRepBody(R));
    return o;
  })()`);
  return { ok: !bad.length && n > 90 && Object.values(o).every(Boolean), n, bad, ...o };
})();
check('101. 評鑑只有一個入口：訓練不計、每筆有原因、不低於 0，局長日報說得出評鑑為什麼變', rep101.ok, rep101);

const amb102 = (() => {
  const sb = createAppSandbox({ seed: 4 });
  return sb.run(`(() => {
    for (const P of [POOL, POOLB]) for (const z in P) for (const l in P[z]) P[z][l] = ['forest'];
    let inc;
    for (let i = 0; i < 80 && !inc; i++) { spawn(); inc = S.inc.find((x) => x.k === 'forest'); }
    S.spawn = 9e9;
    inc.rev = 1;
    const id = {};
    for (const c of ['11', '71', '91', '95', '99', '指']) {
      let u = S.units.find((x) => x.code === c);
      if (!u) { addU(0, c, true); u = S.units[S.units.length - 1]; }
      Object.assign(u, { inc: inc.id, st: 'work', x: inc.ax, y: inc.ay, path: [] });
      id[c] = u.id;
    }
    reindex();
    wfInit(inc);
    for (let i = 0; i < 100; i++) step(0.1);
    const as = inc.wf.as;
    const o = { fight: !!as[id['11']] && !!as[id['71']], back: ['91', '95', '99', '指'].every((c) => !as[id[c]]) };
    // 戰術面板：能載人數，大傷巴士算 3 人
    const f = spawnK({ k: 'mfire' });
    f.rev = 1;
    for (const c of ['91', '95']) Object.assign(S.units.find((x) => x.id === id[c]), { inc: f.id, st: 'work', load: 0 });
    reindex();
    tacInit(f);
    TAC.tab = 'ics';
    const m = /還能載 (\\d+) \\/ 全部 (\\d+)/.exec(tacSideHTML(f));
    o.panel = m && m.slice(1).join('/');
    return Object.assign(o, { ok: o.fight && o.back && o.panel === '4/4' });
  })()`);
})();
check('102. 山火不把救護與指揮車排進火線；戰術面板的救護車載運人數含大傷巴士', amb102.ok, amb102);
