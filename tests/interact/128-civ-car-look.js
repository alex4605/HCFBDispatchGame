// 民車俯視圖：戰術圖上停著、燒毀、出事的民車都用 tacRdCivCar，站點裡的公務車用 tacVeh；只負責畫，不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  paused = true;
  const bad = [], car0 = tacRdCivCar, veh0 = tacVeh, g = ctx;
  let L = [], V = [];
  tacRdCivCar = (...a) => { L.push({ k: a[1], len: a[2], burn: !!a[5].burn, cab: a[5].cab || 0 }); return car0(...a); };
  tacVeh = (...a) => { V.push(a[1].code); return veh0(...a); };
  const run = (n, fn, want) => {
    L = []; V = [];
    const r0 = RNG_ST;
    fn();
    if (RNG_ST !== r0) bad.push(n + '：用掉了模擬亂數');
    if (!want()) bad.push(n + ' ' + JSON.stringify({ L: L.slice(0, 3), n: L.length, V }));
  };
  const all = (k, burn) => L.length > 0 && L.every((o) => (!k || o.k === k) && o.burn === !!burn),
    a = { c: 0, gx: 0, kind: 'cab', vid: 1 }, b = { c: 1, gx: 1, kind: 'cargo', vid: 1 },
    B = { L: { N: [a, b] }, cells: [], sc: { k: 'truck' } }, box = [0, 0, 200, 60];
  run('路邊停車', () => tacCarRow(g, box, false, () => 0.5), () => all('', 0));
  run('燒毀的停車', () => tacCarRow(g, box, true, () => 0.5), () => all('', 1));
  run('停車場', () => tacFurn(g, [0, 0, 300, 160], 'park', 3, false, 0), () => L.length > 2 && all('', 0));
  run('燒毀的停車場', () => tacFurnWreck(g, [0, 0, 300, 160], 'park', 3, 0.9), () => all('', 1));
  run('卸貨場', () => tacYardDraw(g, [0, 0, 160, 160], false), () => all('truck', 0));
  run('聯結車車頭', () => tacVehGasDraw(g, {}, B, a, {}, box, 'cab', false, () => 0.5), () => all('semi', 0) && L[0].cab > 0 && L[0].len > L[0].cab * 4);
  run('聯結車貨斗', () => tacVehGasDraw(g, {}, B, b, {}, [200, 0, 200, 60], 'cargo', true, () => 0.5), () => all('semi', 1));
  run('落海的車', () => quayCar(g, 0, 0, 60, 0.3), () => all('car', 0));
  run('歷史案件路邊', () => tacHistDrawParkedCar(g, 0, 0, 0, 3, false), () => all('', 0));
  for (const k of ['car', 'bus', 'cab', 'cargo', 'tankr'])
    for (const burn of [false, true])
      run('事故車 ' + k, () => tacRdWreckCar(g, k, 60, 24, '#4b6a8a', { cf: 0.5, cr: 0, roll: false }, burn, 0), () => L.length === 1 && all('', burn));
  run('翻覆只看得到底盤', () => tacRdWreckCar(g, 'car', 60, 24, '#4b6a8a', { cf: 0, cr: 0, roll: true }, false, 0), () => !L.length);
  run('指揮站', () => tacStnHist(g, 'icp', 0), () => V.join() === '41');
  run('集結區', () => tacStnHist(g, 'stage', 0), () => V.join() === '11,91,16,61');
  run('集結區圖示', () => tacObjBays(g, 24, 3), () => V.length === 3);
  tacRdCivCar = car0; tacVeh = veh0;
  return bad;
})()`);
check('474. 民車俯視圖：戰術圖上的民車共用同一套畫法，燒毀與長車正確，不動模擬亂數', r.length === 0, r);
