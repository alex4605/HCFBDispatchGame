// 救生艇隊員：從拖車下車、在岸上步行、到水邊才上艇；艇下水後拖車是空的，同一艘艇不會畫兩次
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const b = S.units.find((u) => u.code === '艇' && !u.ma && boatTowOf(u));
  const inc = spawn({ k: 'drown' });
  o.sent = send(inc, b);
  for (let i = 0; i < 9000 && b.st !== 'work'; i++) step(0.05);
  tacOpen(inc);
  const B = TAC.B, tow = findUnit(b.towId), N0 = B.L.N, W = 20;
  const G = { t: W, r: (c) => [N0[c].gx * W, N0[c].gy * W, N0[c].gw * W, N0[c].gh * W], ctr: (c) => [(N0[c].gx + N0[c].gw / 2) * W, (N0[c].gy + N0[c].gh / 2) * W] };
  let q = B.sq.find((x) => x.u === b.id);
  for (let i = 0; i < 200 && !q; i++) { step(0.05); q = B.sq.find((x) => x.u === b.id); }
  // 下車：第一步在拖車的車門邊，不在艇旁
  const car = (x) => ({ x, y: 100, vert: false, s: 's', len: 88, wid: 30, gs: -1, ar: 1 });
  TAC.vis = {};
  TAC.tv = { [b.id]: Object.assign(car(300), { len: 112 }), [tow.id]: car(200) };
  q.f = -1; q.rdyDur = 3; b.at = S.t; q.rdy = S.t + 3;
  const al = tacAlightTime(b, q), t0 = S.t;
  S.t = al.t0 + al.arr + al.out * 0.05;
  const m = tacGearMember(B, q, 0, 3, 6, 0, [300, 100]);
  o.door = !m.hide && Math.abs(m.x - 200) < 44;
  o.hide = (TAC.tv[tow.id].ar = 0.5, !!tacGearMember(B, q, 0, 3, 6, 0, [300, 100]).hide);
  S.t = t0;
  // 整裝完、還在路上走：步行，艇在拖車上
  q.rdy = S.t - 1;
  const ramp = N0.find((n) => n.launch), lane = N0.find((n) => n.lane), deep = N0.find((n) => n.water);
  const at = (n) => { const [x, y] = G.ctr(n.c); const v = (TAC.vis[q.u] = { x, y }); tacBoatStep(B, G, q, v); return [v.afl, tacBoatOut(b)].join(); };
  q.f = 0; q.c = deep.c;
  o.land = at(lane) === 'false,false';
  o.ramp = at(ramp) === 'true,true';
  o.water = at(deep) === 'true,true';
  // 回到岸上：艇回拖車
  q.f = -1;
  o.back = at(lane) === 'false,false';
  // 船舶火警整裝完就在外海側；整裝時還沒下水
  const sea = { ship: {}, sq: [], st: {}, T: {} };
  o.sea = tacBoatWet(sea, { ty: 'boat', f: -1, rdy: S.t - 1 }) && !tacBoatWet(sea, { ty: 'boat', f: -1, rdy: S.t + 5 });
  // 拖車架接在拖車正後方
  const mk = (u, x, len) => ({ u, s: 's', x, y: 50, vert: false, len, wid: 30 });
  const T = mk(tow, 100, 88), K2 = mk(b, 400, 112);
  tacHitchPark(K2, [T, K2], { s: [0, 1000] }, 10);
  o.hitch = Math.abs(K2.x - T.x - 102) < 0.01;
  return o;
})()`);
check(
  '663. 救生艇隊員從拖車下車、岸上步行、到水邊才上艇，下水後拖車是空的',
  Object.values(r).every((v) => v === true),
  r,
);
