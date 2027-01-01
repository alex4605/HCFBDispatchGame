// 入室人員的低姿勢與爬行：依煙層、濃煙與火勢切換；只管畫面，不動模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const bad = [], ok = (n, v) => { if (!v) bad.push(n); };
  // 門檻與遲滯
  const X = (lay, s = 0, h = 0) => ({ lay, s, h });
  ok('無煙站著', tacLowLv(X(1), 0) === 0);
  ok('煙層壓低就蹲低', tacLowLv(X(0.55), 0) === 1);
  ok('煙層很低就爬行', tacLowLv(X(0.3), 0) === 2);
  ok('濃煙爬行', tacLowLv(X(0.7, 0.7), 0) === 2);
  ok('有火蹲低', tacLowLv(X(1, 0, 0.4), 0) === 1);
  ok('門檻上下不來回切換', tacLowLv(X(0.62), 0) === 0 && tacLowLv(X(0.62), 1) === 1 && tacLowLv(X(0.43), 0) === 1 && tacLowLv(X(0.43), 2) === 2);
  // 慢慢蹲下，不是一瞬間
  const v = {};
  tacLowEase(v, 0, 0, 0.05);
  const e = tacLowEase(v, 0, 2, 0.05);
  ok('漸進', e > 0 && e < 0.5);
  for (let i = 0; i < 20; i++) tacLowEase(v, 0, 2, 0.05);
  ok('到位', v.lowM[0] === 2);

  // 兩組爬行的人在同一間：第二組往旁邊讓開，但不超出房間
  const q = { u: 1, f: 2 };
  TAC.vis = { 1: { low: 2 } };
  const g0 = tacRoomAt;
  tacRoomAt = () => [0, 0, 300, 200, 0];
  const sh = (k, y) => tacLowApart({}, {}, q, [50, y], k, 7)[1];
  ok('第一組不動', sh(1, 100) === 100);
  ok('第二組讓開', sh(2, 100) > 120);
  ok('不超出房間', sh(2, 185) < 200 && sh(3, 15) > 0);
  TAC.vis[1].low = 1;
  ok('站著或蹲著不動', sh(2, 100) === 100);
  tacRoomAt = g0;

  // 實際畫一場：同一組在同一間，煙層不同時畫出來的姿勢
  quickStart('apt', 5);
  const inc = S.inc.find((i) => i.id === QT.inc), B = inc.tac, c = B.L.N.find((n) => n.ty === 'room' && !n.court).c, f = B.bf + 1;
  const man0 = tacMan;
  const at0 = tacRoomAt;
  tacRoomAt = () => [0, 0, 400, 300, c]; // 測試殼的畫布沒有尺寸
  let got = [];
  tacMan = (g, x, y, rr, col, a, o) => { got.push(o); return man0(g, x, y, rr, col, a, o); };
  const q0 = B.sq.find((k) => k.ty === 'pump');
  const draw = (ty, lay, o) => {
    const q = Object.assign(q0, { ty, f, c, tf: f, tc: c, mt: 0, wkS: 0, task: 'hold', carry: 0, down: 0, rdy: 1, gearT: 0, n: 3, mil: 0 }, o);
    B.sq = [q];
    const x = tacCel(B, f, c);
    x.lay = lay; x.s = 0.3; x.h = 0;
    TAC.vf = f; TAC.vis = {};
    got = [];
    const r0 = RNG_ST, s0 = JSON.stringify([q.f, q.c, q.mt, q.task, x.lay, x.s]);
    drawTac();
    if (RNG_ST !== r0 || JSON.stringify([q.f, q.c, q.mt, q.task, x.lay, x.s]) !== s0) bad.push('畫面動到模擬');
    return got.map((k) => k.low || 0).join();
  };
  const run = (n, want, ...a) => { const s = draw(...a); if (s !== want) bad.push(n + ' ' + s); };
  run('滅火組站著', '0,0,0', 'pump', 1);
  run('滅火組蹲低', '1,1,1', 'pump', 0.5);
  run('滅火組爬行', '2,2,2', 'pump', 0.1);
  run('救助組爬行', '2,2,2', 'resc', 0.1);
  run('拖救時不趴下', '1,1,1', 'resc', 0.1, { carry: 1 });
  run('倒地不套用', '0,0,0', 'pump', 0.1, { down: 1 });
  tacMan = man0;
  tacRoomAt = at0;
  return bad;
})()`);
check('480. 入室人員依煙層蹲低或爬行，拖救時最低到跪姿，不動模擬', r.length === 0, r);
