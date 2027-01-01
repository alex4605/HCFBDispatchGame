// 互動回歸測試 436：現場把病人推上車（scene-board.js）與到院壓胸不中斷（hosp-crew.js）
'use strict';

const { check, createAppSandbox } = require('./harness');

const board = createAppSandbox({ seed: 47 }).run(`(() => {
  paused = true;
  const o = {}, g = document.createElement('canvas').getContext('2d');
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a), amb = S.units.find((u) => isAmb(u) && u.code === '91');
  const mk = (dx, pm) => {
    const i = makeInc('ems', c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
    Object.assign(i.pm, { cc: MED.findIndex((m) => m.dx === dx), ohca: false, noTx: false }, pm); i.log = []; i.rev = 1; S.inc = [i];
    Object.assign(amb, { inc: i.id, st: 'work', at: S.t - 60, x: i.ax, y: i.ay, path: [], tp: 1, load: 0, crew: 3, mode: 'ALS', volEms: 0 }); reindex();
    return i;
  };
  const i = mk('stemiAnt', {}), full = i.dur * i.phs.indexOf('車內照護') / i.phs.length, r0 = RNG_ST;
  const at = (q) => { i.work = full * q; return scBoardQ(i, amb); };
  // 處置前半還在病人旁，後半推回來；出發後、載了病人、不送醫的都不演
  o.when = at(0.3) === 0 && Math.abs(at(0.7) - 0.7) < 1e-6 && at(0.95) > 0.9 && at(1.01) === 0;
  i.work = full * 0.7;
  i.pm.noTx = true; o.noTx = scBoardQ(i, amb) === 0; i.pm.noTx = false;
  amb.load = 1; o.load = scBoardQ(i, amb) === 0; amb.load = 0;
  amb.st = 'tx'; o.tx = scBoardQ(i, amb) === 0; amb.st = 'work';
  for (const ohca of [false, true]) for (const crew of [2, 3]) for (const to of [[60, 20], [-90, -30], [-30, 0]]) for (let q = 0.59; q < 0.99; q += 0.05) { i.pm.ohca = ohca; amb.crew = crew; scBoardCrew(g, i, amb, q, 40, 16, 8, to); }
  i.pm.ohca = false;
  // 到院：三人編組由救護員壓胸、兩人編組進門後護理師接手、有自動心肺復甦機就沒有人壓
  const who = [], G = { g, t: 1, fig: () => who.push('ems'), at: () => who.push('lucas'), staff: (...a) => who.push(a[3] + ':' + (a[5] || {}).pose) },
    w = (y) => ({ st: { x: 5, y, a: 0, pat: 1 }, man: [{ mv: 1 }] }), run = (crew, luc, y, d) => {
      who.length = 0; amb.crew = crew; amb.hpt = [{ d, c: 1, z: 0 }]; amb.vstats = { ...amb.vstats, lucasOn: luc };
      hospCprRun(G, amb, w(y), 3); return who.join();
    };
  o.lucas = run(3, 1, 5, 'ohca') === 'lucas'; o.out2 = run(2, 0, 5, 'ohca') === ''; o.in2 = run(2, 0, HOSPV_TOP + 3, 'ohca') === 'nurse:aid'; o.other = run(3, 1, 5, 'cath') === '';
  o.crew3 = run(3, 0, 5, 'ohca') === 'ems';
  o.rng = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('436. 現場推病人上車只在出發前那一段演、到院途中壓胸不中斷', board.ok, board);
