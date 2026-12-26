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
