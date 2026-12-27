// 迫降客機落地後任務才開始、偶爾進出站的高鐵
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const a = createAppSandbox({ seed: 9 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  const o = {};
  o.msg = tacHistLaunchScenario('airlanding');
  const inc = S.inc.find((x) => x.k === 'airlanding'), t0 = S.t, left = inc.left;
  o.wait = ldgWait(inc) && inc.pm.sc[0].includes('準備迫降');
  o.grass = inc.y === AP.y0 + AL.runways[0] - 1 && RD[K(inc.ax, inc.ay)] === 2;
  sendLv(inc, 2); auto(inc); reindex();
  let stg = 0, tac = 0, n = 0, moved = 0, p0 = null;
  while (ldgWait(inc) && n++ < 9000) {
    step(0.05); S.spawn = 9e9;
    const N = onScene(inc).filter((u) => u.st === 'work').length;
    stg = Math.max(stg, N);
    if (ldgWait(inc) && (inc.rev || inc.work > 0 || inc.left < left || tacOK(inc))) tac = 1;
    if (S.t > inc.ldg.at - 25) { const p = ldgPos(inc); if (p0 && Math.hypot(p.x - p0.x, p.y - p0.y) > 0.2) moved = 9; p0 = p; }
  }
  o.staged = stg; o.held = !tac; o.smooth = moved === 0;
  o.took = Math.round(S.t - t0);
  const p = ldgPos(inc);
  o.stop = Math.abs(p.x - inc.x - 0.5) < 0.05 && Math.floor(p.y) === inc.y && p.alt === 0;
  o.open = inc.rev === 1 && tacOK(inc);
  o.log = inc.log.some((l) => l.s.includes('待命，等候客機落地')) && inc.log.some((l) => l.s.includes('偏出跑道停在草地'));
  for (let i = 0; i < 400; i++) step(0.05);
  o.go = inc.work > 0 || !!inc.tac || inc.left < left;
  return o;
})()`);
check('270. 歷史性客機迫降：車先待命，落地停妥前不揭露、不計時，停妥後才開始', a.msg === '' && a.staged > 0 && a.took > 85 && a.took < 120 && Object.entries(a).every(([k, v]) => k === 'msg' || v), a); // prettier-ignore

const b = createAppSandbox({ seed: 21 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  const o = { n: 0, wait: 0, down: 0, apron: 0, bad: 0 };
  for (let i = 0; i < 60; i++) {
    S.inc.length = 0;
    const inc = spawn({ k: i % 2 ? 'aircraft' : 'airlanding' });
    if (!inc) continue;
    o.n++;
    const t = inc.log.map((l) => l.s).join('');
    if (/迫降/.test(t)) { o.wait++; if (!ldgWait(inc)) o.bad++; }
    else if (/停機坪/.test(inc.log[1].s)) { o.apron++; if (inc.ldg) o.bad++; }
    else { o.down++; if (!inc.ldg || ldgWait(inc)) o.bad++; }
    if (inc.z !== 'airport') o.bad++;
  }
  // 沒有派車：停妥後照常計時，之後到的車直接揭露災情
  S.inc.length = 0;
  let inc = null;
  while (!inc || !ldgWait(inc)) { S.inc.length = 0; inc = spawn({ k: 'aircraft' }); }
  const left = inc.left, idle = S.units.slice();
  hrEnsure(); // 編制依車輛推算：先算好再清空車輛，不然各分隊會只剩最低人數
  S.units.length = 0; reindex();
  for (let i = 0; i < 1000; i++) step(0.05);
  o.hold = inc.left === left;
  for (let i = 0; i < 2400; i++) step(0.05);
  o.tick = !inc.rev && inc.left < left;
  S.units.push(...idle);
  for (const u of idle) Object.assign(u, { st: 'idle', inc: null, path: [] });
  auto(inc); reindex();
  for (let i = 0; i < 6000 && !inc.rev; i++) step(0.05);
  o.rev = !!inc.rev;
  // 讀檔後接著降落
  S.inc.length = 0; inc = null;
  while (!inc || !ldgWait(inc)) { S.inc.length = 0; inc = spawn({ k: 'airlanding' }); }
  o.save = JSON.stringify(JSON.parse(JSON.stringify(inc.ldg))) === JSON.stringify(inc.ldg);
  return o;
})()`);
check('271. 一般航空器案件：只有等待迫降的要等，已衝出跑道的停在跑道旁，停機坪冒煙的照舊', b.n >= 50 && b.wait > 10 && b.down > 10 && b.apron > 2 && !b.bad && b.hold && b.tick && b.rev && b.save, b); // prettier-ignore

const c = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = { in: 0, stop: 0, out: 0, none: 0, night: 0, jump: 0 };
  let p = null;
  const end = thtLine().L.at(-1);
  o.end = Math.round(end);
  for (let t = 0; t < 360 * 12; t += 0.25) {
    const T = thsrTrainAt(0, t), hr = ((t / DAY_LEN) * 24) % 24;
    if (!T) o.none++;
    else { o[T.go < 0 ? 'in' : T.go ? 'out' : 'stop']++; if (p && Math.abs(T.s - p.s) > 2.5) o.jump++; else if (!p && T.s < end - 3) o.jump++; }
    p = T;
  }
  return o;
})()`);
check('272. 高鐵偶爾進站、停靠、出站，從地圖邊緣出現與離開，不會瞬間移動', c.in > 0 && c.stop > 0 && c.out > 0 && c.none > c.in + c.stop + c.out && !c.jump, c); // prettier-ignore

// 機場草坪不出一般案件；場內案件都在有人作業的地方，名稱與報案內容是機場的說法
const g = createAppSandbox({ seed: 4 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  const o = { n: 0, grass: 0, odd: 0, home: 0, move: 0, runway: 0 }, all = SPAWNC;
  SPAWNC = all.filter((c) => onAirport(c[0], c[1]));
  o.lawn = SPAWNC.filter(airGrass).length;
  for (let i = 0; i < 400; i++) {
    S.inc.length = 0;
    const inc = spawn();
    if (!inc || !onAirport(inc.x, inc.y) || inc.ldg) continue;
    o.n++;
    if (airGrass([inc.x, inc.y]) && !RD[K(inc.x, inc.y)]) o.grass++;
    if (!POOL.airport[3].includes(inc.k)) o.odd++;
    if (/住警器|國道|住戶|鄰居/.test((inc.nm || KIND[inc.k].n) + inc.log.map((l) => l.s).join(''))) o.home++;
  }
  SPAWNC = all;
  // 指定住宅火警、車禍，範圍整塊在機場裡：改到機場外；指定燙傷：改到場內的設施
  for (let i = 0; i < 40; i++)
    for (const k of ['mfire', 'rtc', 'burn']) {
      S.inc.length = 0;
      const cx = AP.x0 + 4 + ((i * 7) % 30), cy = AP.y0 + 8,
        inc = spawn({ k, where: (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= 2 });
      if (!inc) { o.move++; continue; }
      if (k === 'burn' ? airGrass([inc.x, inc.y]) : onAirport(inc.x, inc.y)) o.move++;
    }
  // 迫降的飛機仍停在跑道旁的草地
  S.inc.length = 0;
  const L = spawn({ k: 'airlanding', ldg: 1 });
  o.runway = L && airGrass([L.x, L.y]) ? 1 : 0;
  return o;
})()`);
check('機場草坪不會出現住宅火警等一般案件，迫降的飛機照舊停在草地', g.lawn > 100 && g.n > 200 && !g.grass && !g.odd && !g.home && !g.move && g.runway === 1, g); // prettier-ignore
