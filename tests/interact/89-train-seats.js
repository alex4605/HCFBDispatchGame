// 民力戰術訓練基地（四樓設施與民力運用科專案是同一座）、證照班同時受訓席位隨教室增加
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const day = (n) => { while (S.day < n) { S.day++; stnBuildDaily(); } };
  const at = (n) => SPOT.findIndex((s) => s.n === n), L = at('苓和');
  S.money = 60000;
  // 從民力運用科核定：設在四樓空著的大型分隊，只扣一次造價，完工才生效
  const cost0 = civTrainCost(CIV_TRAIN[0], 'rural'), p0 = civEnsure().sectors.urban.prof, m0 = S.money;
  o.run = civRunProj('base_build') === '' && S.stnX[L].w.k === 'vol' && m0 - S.money === CIV_BASE_COST && !civBaseOn();
  o.wip = civRunProj('base_build').includes('施工') && stnStart('鳳翔', 'L', 'vol') !== '' && S.money === m0 - CIV_BASE_COST;
  day(S.day + STN_FAC.vol.days);
  o.on = civBaseOn() && stnFac(L) === 'vol' && civGlobalMetrics().baseBuilt && civEnsure().sectors.urban.prof === p0 + 6;
  o.both = civTrainCost(CIV_TRAIN[0], 'rural') < cost0;
  o.once = stnVolWhy() !== '' && civRunProj('base_build') !== '' && S.money === m0 - CIV_BASE_COST;

  // 舊存檔：只有其中一項也算完整的一座，不能再買；兩項都有時維護只算一次
  S.stnX = {}; S.civ.baseBuilt = true;
  const u0 = stnUpkeep();
  o.oldProj = civBaseOn() && stnFacBuild(L, 'vol') !== '';
  S.stnX = { [L]: { z: 'L', fac: 'vol' } };
  o.oldBoth = stnUpkeep() === u0;
  S.civ.baseBuilt = false;
  o.oldFac = civBaseOn() && stnUpkeep() === u0 + STN_FAC.vol.up;
  // 沒有空的大型四樓：不能核定，不扣錢
  S.stnX = { [L]: { z: 'L', fac: 'edu' } };
  const m1 = S.money;
  o.noRoom = civRunProj('base_build') !== '' && S.money === m1;
  // 席位：上課中的人不超過席位；教室越多，同時上課的人越多
  const run = (x) => {
    S.stnX = x; S.money = 1e6; S.cert.pipe = []; S.cert.cnt = {};
    let top = 0;
    for (let d = 0; d < 12; d++) { S.day++; certDaily(); top = Math.max(top, certInClass()); }
    return [top, certSeats()];
  };
  certEnsure();
  for (let p = 0; p < 6; p++) for (const c of CERTS) if (!c.rec && !c.init && !c.usar && c.id !== 'emtp' && !certOpened(c.id)) certOpen(c.id);
  for (const c of CERTS) if (S.cert.open[c.id]) S.cert.tgt[c.id] = 3;
  const hall = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { z: 'L', fac: 'hall' }]));
  const a = run({}), b = run(hall(1)), c = run(hall(3));
  o.base = a[0] === CERT_SEATS && a[1] === CERT_SEATS;
  o.more = b[0] > a[0] && c[0] > b[0] && b[0] <= b[1] && c[0] <= c[1];
  o.cap = (S.stnX = hall(5), certSeats()) === c[1] && (S.stnX = { [L]: { z: 'L', fac: 'emsed' } }, certSeats()) === CERT_SEATS + 8;
  o.html = hqTrainHTML().includes('/ ' + certSeats());
  // 席位滿了，不佔名額的特考招募照常
  const rec = CERTS.find((x) => x.rec);
  S.cert.open[rec.id] = 1; S.cert.tgt[rec.id] = 3;
  S.cert.pipe = Array.from({ length: 200 }, () => ({ id: 'ff2', si: 0, day: S.day + 9 }));
  S.day++; certDaily();
  o.rec = S.cert.pipe.some((p) => p.rec) && certInClass() === 200;
  o.n = [a, b, c];
  return o;
})()`);
check(
  '254. 民力戰術訓練基地全市一處、兩邊是同一座、舊存檔保留效果；證照班同時受訓的席位隨教室增加',
  Object.entries(r).every(([k, v]) => k === 'n' || v === true),
  r,
);
