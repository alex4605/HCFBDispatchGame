// 上屋頂（tac-roof-rescue.js）：民眾有位置、雲梯搭屋頂邊緣把人帶下來、小組走屋頂出入口；直接點門（tac-door-pick.js）
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `const go = (min) => {
    let inc = null;
    for (let i = 0; i < 300; i++) {
      S.inc.length = 0;
      inc = spawn({ k: 'mfire' });
      if (!inc || inc.k !== 'mfire') continue;
      sendLv(inc, 3); auto(inc); reindex();
      let n = 0; while (!(inc.rev && S.units.some((u) => u.inc === inc.id && u.st === 'work')) && n < 9000) { step(0.05); n++; S.spawn = 9e9; }
      tacInit(inc);
      const B = inc.tac;
      if (B.F - B.bf < min || B.F - B.bf > 7) continue;
      for (let t = 0; t < 6000 && !(B.sq.some((q) => q.ty === 'ladder') && B.sq.some((q) => q.ty === 'resc')); t++) { step(0.05); S.spawn = 9e9; }
      if (B.sq.some((q) => q.ty === 'ladder') && B.sq.some((q) => q.ty === 'resc')) break;
    }
    const B = inc.tac;
    // 火煙拿掉，只看動線
    for (const x of B.cells) Object.assign(x, { h: 0, s: 0, gh: 0, fu: 0, emb: 0, vic: 0, hid: 0, hz: 0 });
    for (const x of B.rfCells) Object.assign(x, { h: 0, s: 0, fu: 0 });
    B.civs = []; B.se = null; B.ext = null; B.rf = null; B.roofH = 1; B.roofS = 0; B.roof = 0; B.roofV = 0;
    for (const q of B.sq) { q.task = 'idle'; q.carry = 0; }
    inc.pm.ai = 0;
    return inc;
  };
  const run = (inc, q, k, max, stop) => {
    const B = inc.tac;
    for (let t = 0; t < max && !stop(); t++) { for (const o of B.sq) if (o !== q && o.f < 0) o.task = 'idle'; tacSquad(inc, B, q, 0.1, 1); S.t += 0.1; }
  };`;

const a = createAppSandbox({ seed: 11 }).run(`(() => {
  ${START}
  const o = {}, inc = go(3), B = inc.tac;
  const L = B.sq.find((q) => q.ty === 'ladder'), R = B.sq.find((q) => q.ty === 'resc');
  // 民眾站在屋頂上走得到的地方，不在樓梯間與機組上
  const sp = tacRoofSpot(B);
  o.spot = !tacStair(B, sp) && tacRoofSpot(B) === sp && (B.rfCells[sp].rfKind === 'open' || !B.rfCells.some((x) => x.rfKind === 'open' && x.ty !== 'stair'));
  // 小組：走屋頂出入口上去，出入口跟著打開，把人帶下來
  B.roofV = 1; B.vtot = 9;
  const p0 = B.pts.length + B.resc;
  o.ord = tacOrder(inc, R, "roofres", B.F - 1, 0, 1) && R.tf === B.F && R.tc === sp; 
  let hatch = 0, up = 0;
  run(inc, R, 'roofres', 9000, () => { if (R.f === B.F) { up = 1; if (B.roof) hatch = 1; } return R.carry > 0; });
  o.walk = !!up && !!hatch && R.carry === 1 && B.roofV === 0 && B.roofS === 1;
  run(inc, R, 'roofres', 9000, () => R.f < 0 && !R.carry);
  o.down = R.carry === 0 && B.pts.length + B.resc === p0 + 1;
  // 開著時「關屋頂出入口」會關上；關著時同一個指令就是上屋頂
  o.shut = tacOrder(inc, R, 'roof', B.F - 1, 0, 1) && R.task === 'roof';
  run(inc, R, 'roof', 9000, () => R.task === 'idle');
  o.shut = o.shut && B.roof === 0;
  o.merge = tacOrder(inc, R, 'roof', B.F - 1, 0, 1) && R.task === 'roofres' && !tacCmdRel(B, 'roof') && tacCmdRel(B, 'roofres');
  R.task = 'idle';
  return o;
})()`);
check(
  '427. 上屋頂：民眾有固定位置，小組走屋頂出入口上去並打開它，把人帶下來；關出入口是另一個指令',
  Object.values(a).every((v) => v === true),
  a,
);

const b = createAppSandbox({ seed: 23 }).run(`(() => {
  ${START}
  const o = {}, inc = go(3), B = inc.tac;
  const L = B.sq.find((q) => q.ty === 'ladder'), R = B.sq.find((q) => q.ty === 'resc');
  B.roofV = 3; B.vtot = 9;
  const p0 = B.pts.length + B.resc;
  o.ord = !!tacOrder(inc, L, 'roofres', B.F - 1, 0, 1);
  // 梯子搭在那一側的屋頂邊緣
  const e = tacRoofEdge(B, L.lside);
  o.edge = e[0] === 0 || e[1] === 0 || e[0] === B.L.GW || e[1] === B.L.GH;
  const seen = new Set();
  let most = 0;
  run(inc, L, 'roofres', 9000, () => { if (L.rf) { seen.add(L.rf.ph); most = Math.max(most, L.rf.n); } return L.task === 'idle'; });
  o.steps = ['look', 'go', 'back', 'down'].every((k) => seen.has(k));
  o.two = most === 2;
  o.all = B.roofV === 0 && B.pts.length + B.resc === p0 + 3 && !L.rf && B.roof === 1;
  // 中途改派：還沒下梯的人留在屋頂，人數不會少
  B.roofV = 2; B.roofS = 1;
  tacOrder(inc, L, 'roofres', B.F - 1, 0, 1);
  L.ext = 1;
  run(inc, L, 'roofres', 900, () => L.rf && L.rf.ph === 'back');
  tacOrder(inc, L, 'roof', B.F - 1, 0, 1);
  o.keep = B.roofV === 2 && tacRoofBusy(B) === 0;
  // 雲梯在接人：屋頂上的小組扶人到梯邊，不自己帶下樓
  tacOrder(inc, L, 'roofres', B.F - 1, 0, 1); L.ext = 1;
  Object.assign(R, { f: B.F, c: tacRoofSpot(B), task: 'roofres', tf: B.F, tc: tacRoofSpot(B), wk: 0 });
  for (let i = 0; i < 60; i++) tacInRoofRes(inc, B, R, null, 0.1);
  o.help = R.carry === 0 && R.rfH === 1 && B.roofV === 2;
  return o;
})()`);
check(
  '428. 雲梯上屋頂：搭在屋頂邊緣，隊員上去一次帶兩人到梯邊再下梯；中途改派人不會不見，屋頂上的小組會幫忙',
  Object.values(b).every((v) => v === true),
  b,
);

const c = createAppSandbox({ seed: 11 }).run(`(() => {
  ${START}
  const o = {}, inc = go(3), B = inc.tac, R = B.sq.find((q) => q.ty === 'resc');
  TAC.id = inc.id; TAC.open = true; TAC.vf = B.bf + 1; TAC.sq = R.u; TAC.ms = [R.u];
  const G = tacGeo(B), f = TAC.vf, D = tacDrList(B, G, f);
  o.list = D.length > 1 && D.every((d) => tacHasDoor(B, f, d.a, d.b));
  const d0 = D.find((d) => tacNb(B, f, d.a).includes(d.b)), hit = tacDrAt(B, d0.x + 2, d0.y, TAC_DR_MOUSE);
  o.near = !!hit && hit.c === d0.a && hit.o === d0.b && !tacDrAt(B, G.bx - 300, G.by - 300, TAC_DR_TOUCH);
  const key = tacDK(B, f, hit.c, hit.o), keys = () => tacDrActs(B, hit).map((x) => x[0]).join();
  // 選單只列符合這扇門現況的事；沒試過的鎖不會先說出來
  B.fd.delete(key); B.lk.delete(key); B.cd.delete(key); o.open = keys() === 'dshut';
  B.cd.add(key); o.shut = keys() === 'force,dctrl' && /關著/.test(tacDrState(B, hit).tx);
  B.lk.add(key); if (B.lkK) B.lkK.delete(key); o.secret = !/上鎖/.test(tacDrMenu(B, [R], hit));
  (B.lkK || (B.lkK = new Set())).add(key); o.lock = /上鎖/.test(tacDrMenu(B, [R], hit)) && /破門打開/.test(tacDrMenu(B, [R], hit));
  o.none = !/data-tmenu/.test(tacDrMenu(B, [], hit));
  // 直接打開：只開這一扇，其他的鎖不動
  const other = D.find((d) => d !== d0), k2 = tacDK(B, f, other.a, other.b);
  B.lk.add(k2); B.cd.add(k2);
  tacDrGo(inc, B, 'force', hit);
  o.go = R.task === 'force' && R.dto !== null && [hit.c, hit.o].includes(R.dto) && [hit.c, hit.o].includes(R.tc) && R.dto !== R.tc;
  Object.assign(R, { f, c: R.tc });
  for (let i = 0; i < 400 && R.task === 'force'; i++) tacInForce(inc, B, R, null, 0.1);
  o.one = !B.lk.has(key) && !B.cd.has(key) && B.lk.has(k2) && B.cd.has(k2);
  // 關上並守住
  tacDrGo(inc, B, 'dshut', hit);
  Object.assign(R, { f, c: R.tc });
  for (let i = 0; i < 60 && !B.cd.has(key); i++) tacInDctrl(inc, B, R, null, 0.1);
  o.close = B.cd.has(key) && !R.dsh;
  // 站在熱與煙較少的那一側
  tacCel(B, f, hit.c).h = 0.6;
  o.side = tacDrSide(B, { f, c: hit.o, side: 's' }, f, hit.c, hit.o)[0] === hit.o;
  return o;
})()`);
check(
  '429. 直接點門：選單只列這扇門能做的事，只開或關那一扇，站在比較安全的一側；沒試過的鎖不先說',
  Object.values(c).every((v) => v === true),
  c,
);
