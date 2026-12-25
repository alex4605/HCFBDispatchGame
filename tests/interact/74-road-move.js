// 道路上的移車時間：難度、移車中不算屏障、開放車道要等車開走、拖吊車就位與先到
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const go = (id, seed) => { titleOpen('quick'); quickStart(id, seed); const inc = findInc(QT.inc); return [inc, inc.tac, inc.tac.traf.rd]; };
  const o = {}, [inc, B, rd] = go('hwy', 5);
  for (let i = 0; i < 700; i++) step(0.05);
  const us = tacRdUnits(inc), big = us.find((u) => TAC_RD_BIG.includes(u.code)), amb = us.find((u) => isAmb(u));
  const A = { x: 0, ln: 0, a: 0 }, T = (u, a, b) => tacRdMoveT(inc, B, u.id, a, b);
  // 距離、換車道、倒車、大型車都會變久，並說得出原因
  const f = { x: -300, ln: 0, a: 0 };
  o.far = T(amb, f, { x: -500, ln: 0, a: 0 }).T > T(amb, f, { x: -340, ln: 0, a: 0 }).T;
  o.back = T(amb, { x: -500, ln: 0, a: 0 }, f).T > T(amb, f, { x: -500, ln: 0, a: 0 }).T;
  o.lane = T(amb, f, { x: -340, ln: 1, a: 0 }).T > T(amb, f, { x: -340, ln: 0, a: 0 }).T;
  o.big = T(big, f, { x: -500, ln: 1, a: 0 }).T > T(amb, f, { x: -500, ln: 1, a: 0 }).T;
  const c = T(big, { x: -rd.Z - 60, ln: rd.wk[0], a: 0 }, { x: rd.Z + 20, ln: rd.wk[0], a: 20 });
  o.why = c.T >= 10 && /倒車/.test(c.why.join()) && /事故車/.test(c.why.join());
  // 拖曳後開始移車：途中不算屏障，停好才算；戰術時間照樣走
  for (const u of us) if (!isAmb(u)) { tacRoadPlace(inc, B, u, -rd.Z - 40, rd.wk[0]); }
  rd.noBlk = 1;
  for (let i = 0; i < 60; i++) tacRdMoveStep(inc, B, 1);
  o.none = !tacRoadRisk(inc, B).blkU;
  tacRoadPlace(inc, B, big, rd.Z + 20, rd.wk[0]);
  tacRdMoveStep(inc, B, 0);
  const m = rd.mv[big.id];
  tacRdMoveStep(inc, B, Math.floor(m.T / 2));
  const mid = tacRdAt(rd, big.id);
  o.mid = mid.mv === 1 && mid.x > -rd.Z - 60 && mid.x < rd.Z + 20 && !tacRoadRisk(inc, B).blkU;
  tacRdMoveStep(inc, B, m.T);
  o.done = !rd.mv[big.id] && tacRoadRisk(inc, B).blkU === big;
  // 前面有車擋著：拖吊車就位變久；移走就變快；評分基準不含停車造成的時間
  const w = tacRdWx(B)[0];
  const block = (x) => { rd.pos[amb.id] = { x, ln: w.l, a: 0, man: 1 }; rd.at[amb.id] = { x, ln: w.l, a: 0 }; return tacRrCost(inc, B, w, 'tow'); };
  const c1 = block(w.a - 15), t1 = tacRrTime(B, w, 'tow'), c2 = block(w.a - 200), t2 = tacRrTime(B, w, 'tow');
  o.tow = c1.ap > c2.ap && c1.why.some((x) => x.includes(amb.cs)) && !c2.why.some((x) => x.includes(amb.cs)) && t1 === t2;
  // 翻覆：要先扶正
  const cl = tacCel(B, 0, w.cs[0]), keep = cl.vhz;
  cl.vhz = undefined; const a0 = tacRrOwnT(B, w, 'tow').t;
  cl.vhz = { roll: 1 }; o.roll = tacRrOwnT(B, w, 'tow').t > a0; cl.vhz = keep;
  // 車道上還有我方車輛：開走了才開放
  rd.wx = tacRdWx(B); rd.wx.forEach((x) => (x.st = 3)); rd.wk = []; rd.sw = {}; rd.cl = [-1, 0]; rd.op = null;
  for (const q of B.sq) { q.f = -1; q.task = 'idle'; }
  rd.pos[big.id] = { x: 40, ln: 0, a: 0, man: 1 }; rd.at[big.id] = { x: 40, ln: 0, a: 0 }; delete rd.mv[big.id];
  tacRoadOpenLane(inc, B, 0);
  for (let i = 0; i < 12; i++) tacRdTowStep(inc, B);
  o.hold = rd.cl.includes(0) && !!rd.op;
  delete rd.pos[big.id]; rd.pos[big.id] = { x: 40, ln: -1, a: 0 }; rd.at[big.id] = { x: 40, ln: -1, a: 0 };
  for (const u of us) if (u !== big) rd.at[u.id] = rd.pos[u.id] = { x: -300, ln: -1, a: 0 };
  for (let i = 0; i < 3; i++) tacRdTowStep(inc, B);
  o.open = !rd.cl.includes(0);
  // 拖吊車有時先到：一開場就在下游待命，多數案件仍要等
  let early = 0, late = 0;
  for (let s = 1; s <= 24; s++) {
    const [i2, B2, r2] = go('rtc', s);
    if (r2.early) { for (let i = 0; i < 40; i++) step(0.05); if (r2.tow === 2 && tacRdTowWait(i2, B2).x < -r2.Z) early++; }
    else if (!r2.tow) late++;
  }
  o.early = early >= 2 && early <= 12 && early + late === 24;
  return o;
})()`);
check(
  '223. 移車與拖吊車：距離、倒車、換車道、大型車與擋路的車會變久，途中不算屏障，車道要等車開走才開放，拖吊車有時先到',
  Object.values(r).every((v) => v === true),
  r,
);
