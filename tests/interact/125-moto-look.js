// 機車俯視圖：各處共用 js/render/moto-art.js；停著的沒有騎士、行駛的有騎士、車禍的倒在地上；只負責畫，不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  paused = true;
  const bad = [], up0 = motoArt, dn0 = motoDown, car0 = tacRdCivCar, g = ctx, VEH = { N: [] };
  let up = [], dn = [], car = 0;
  motoArt = (g, len, wid, o) => { up.push(Object.assign({ len, wid }, o)); return up0(g, len, wid, o); };
  motoDown = (g, len, o) => { dn.push(Object.assign({ len }, o)); return dn0(g, len, o); };
  tacRdCivCar = (...a) => { if (a[1] !== 'scoot') car++; return car0(...a); };
  const run = (n, fn, want) => {
    up = []; dn = []; car = 0;
    const r0 = RNG_ST;
    fn();
    if (RNG_ST !== r0) bad.push(n + '：用掉了模擬亂數');
    if (!want()) bad.push(n + ' ' + JSON.stringify({ up: up.slice(0, 2), nu: up.length, nd: dn.length, car }));
  };
  const civ = (o) => tacRdCivCar(g, 'scoot', 38, 15, '#4b6a8a', Object.assign({ T: 0, h: 0.9 }, o));
  run('行駛中', () => civ({}), () => up.length === 1 && up[0].ride);
  run('路邊停放', () => civ({ park: true }), () => up.length === 1 && !up[0].ride);
  run('園區停車', () => artCiv(g, 0, 0, 0, 'scoot', 3), () => up.length === 1 && !up[0].ride);
  run('警用', () => tacRtfMoto(g, 38, 15, 0, 1), () => up.length === 1 && up[0].police);
  run('騎樓', () => tacMrowDraw(g, { mrow: { c: 0, n: 9, hot: 3, st: 'run' } }, [0, 0, 300, 90]), () => up.length === 9 && up.filter((o) => o.burn).length === 3);
  run('機車列', () => tacVehGasDraw(g, {}, { L: VEH, cells: [] }, { c: 0, kind: 'scoot' }, {}, [0, 0, 120, 60], 'scoot', true, () => 0.5), () => up.length > 1 && up.every((o) => o.burn));
  run('機車行', () => tacFurn(g, [0, 0, 200, 140], 'motoshop', 3, false, 0), () => up.length >= 4);
  run('事故車', () => tacRdWreckCar(g, 'scoot', 20, 8, '#4b6a8a', { cf: 0.5, cr: 0, roll: false }, false, 0), () => dn.length === 1 && !up.length);

  // 「禁行機車」的內側車道沒有機車，外側車道有；單車道不受限
  const lane = (ln, opp, l) => Array.from({ length: 200 }, (_, i) => tacRdCivPick({ k: 'city', sd: 5, ln, opp }, l, i).v.k).filter((k) => k === 'scoot').length;
  const ln = [lane(2, 2, 1), lane(2, 2, 2), lane(2, 2, 0), lane(2, 2, 3), lane(1, 1, 0), lane(1, 1, 1)];
  if (ln[0] || ln[1] || ln.slice(2).some((n) => !n)) bad.push('車道 ' + ln);

  // 大地圖：機車車禍畫出倒地的機車，台數和報案內容一致，位置在馬路上
  const sc = (re) => {
    for (let i = 0; i < 400; i++) {
      S.inc.length = 0;
      const inc = spawn({ k: 'moto' });
      if (inc && re.test(String(inc.pm.sc))) return inc;
    }
    throw new Error('抽不到 ' + re);
  };
  for (const [n, re, nd, nc] of [['對撞', /兩台機車/, 2, 0], ['與轎車', /被轎車/, 1, 1], ['自摔', /自摔/, 1, 0]]) {
    const inc = sc(re);
    inc.rev = true;
    run(n, () => scArt(g, inc, 60, 0, 0, 0), () => dn.length === nd && car === nc);
  }
  motoArt = up0; motoDown = dn0; tacRdCivCar = car0;
  return bad;
})()`);
check('458. 機車俯視圖：各處共用同一套畫法，騎士、倒地與燒毀的狀態正確，不動模擬亂數', r.length === 0, r);
