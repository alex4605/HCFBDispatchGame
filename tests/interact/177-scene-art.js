// 案件現場示意圖（js/render/scene-art*.js、scene-fire.js）：每種案類都有畫法、到場前不透露、看得到火的案件有起火點，且不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 11 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  paused = true;
  const bad = [], g = ctx, err0 = console.error;
  for (const k in KIND) {
    const L = scLook({ k });
    if (!L.length) bad.push(k + '：沒有寫 look');
    for (const [t] of L) if (!SC_ART[t]) bad.push(k + '：沒有 ' + t + ' 這種畫法');
  }
  let n = 0;
  for (const k in KIND) {
    S.inc.length = 0;
    let inc;
    for (let i = 0; i < 30 && !inc; i++) inc = spawn({ k });
    if (!inc || inc.wf) continue;
    n++;
    const r0 = RNG_ST;
    SC_SHEET.clear();
    inc.rev = false;
    scArt(g, inc, 84, 0, 0, 0);
    if (SC_SHEET.size) bad.push(k + '：到場前就畫出現場');
    inc.rev = true;
    try {
      for (const nf of [0, 1]) for (const w of [0, 0.5, 1]) {
        inc.work = inc.dur * w;
        const P = scSite(inc, g, KIND[k], nf, 84, (v) => v * 84, (v) => v * 84, 0, 0);
        scFireSmoke(inc, g, KIND[k], 84, 0, 0, P, 1, 0);
        if (scBurns(inc) && !inc.ldg && !quayShipOn(inc) && !P.fire.length) bad.push(k + '：看得到火卻沒有起火點');
      }
    } catch (e) {
      bad.push(k + '：' + e.message);
    }
    if (RNG_ST !== r0) bad.push(k + '：用掉了模擬亂數');
  }
  if (n < 150) bad.push('只測到 ' + n + ' 種');
  if (SC_SHEET.size > 8) bad.push('存圖沒有上限');
  return [...new Set(bad)];
})()`);
check(
  '656. 案件現場示意圖：每種案類都有畫法，到場前不透露，火警有起火點，不動模擬亂數',
  r.length === 0,
  r.slice(0, 20),
);
