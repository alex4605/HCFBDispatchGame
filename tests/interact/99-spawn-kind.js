// 指定案類進線：抽到大車進不去的巷弄時換地點，不可以悄悄變成一般救護；沒有火的案件不送水上樓
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 2 }).run(`(() => {
  const o = {};
  for (const k of ['ship', 'balcony', 'hifire', 'landfill']) {
    let bad = 0;
    for (let i = 0; i < 25; i++) { S.inc.length = 0; const x = spawn({ k }); if (!x || x.k !== k) bad++; }
    o[KIND[k].n] = !bad;
  }
  S.inc.length = 0;
  const inc = spawn({ k: 'balcony' }); inc.rev = 1; tacInit(inc);
  o['單純救人不必先把水打上樓'] = !tacStandNeed(inc.tac);
  S.inc.length = 0;
  const f = spawn({ k: 'hifire' }); f.rev = 1; tacInit(f);
  o['火警要先把水打上樓'] = tacStandNeed(f.tac);
  return o;
})()`);
check('267. 指定的案類一定成案，不會變成一般救護', Object.values(r).every(Boolean), r);

const big = [2, 4, 7, 13].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    S.spawn = 9e9; tacHistLaunchScenario('gasblast');
    const inc = S.inc.find((i) => i.id === sel); inc.rev = 1; tacInit(inc);
    TAC.see = { f: 0, c: 99, t: 0 }; TAC.mnu = { f: 0, c: 99 }; tacOpen(inc);
    return [tacHistScale(inc) >= HIST_MIN_VIC, !TAC.see && !TAC.mnu];
  })()`),
);
check('268. 連環氣爆情境的傷患一定夠多可以宣告；換案件時清掉上一案標示的位置', big.flat().every(Boolean), big);

const bare = createAppSandbox({ seed: 1 }).run(
  `Object.entries(KIND).filter(([, v]) => !v.n || !v.ch || !/^#/.test(v.col || '')).map(([k]) => k)`,
);
check('269. 每個案類都有名稱、圖示字和顏色（案件標籤看得到字）', !bare.length, bare);
