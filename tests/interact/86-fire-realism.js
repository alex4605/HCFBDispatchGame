// 火場真實度：航空器案件的位置與油火先打、室外機火、污染區不硬闖、深層悶燒與門控時間
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `
  S.spawn = 1e9; S.dspawn = 1e9;
  for (const u of S.units) if (u.code === '11' || u.code === '16') vehInitUnit(u, false, true);
  const go = (k) => {
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacInit(inc);
    return inc;
  };
  const run = (inc, min, end) => {
    for (let t = 0; t < min * 120 && S.inc.includes(inc) && !inc.tac.done && !end(inc.tac); t++) {
      step(0.05); S.spawn = 1e9;
      if (inc.req && t % 20 === 0) answer(inc, true, false);
    }
  };`;

const a = createAppSandbox({ seed: 9 }).run(`(() => {
  ${START}
  const o = {}, inc = go('airlanding');
  // 看有油火的那一區（機身區不一定燒起來）
  const oil = (b) => b.cells.some((x) => x.fuel && x.h > 0.05), B = inc.tacS.find(oil);
  o.fire = !!B;
  o.zone = isAirportInc(inc);
  o.arff = S.units.some((u) => u.inc === inc.id && u.code === '機');
  // 泡沫車先用砲塔壓油火：油還在燒時不去搜索
  let sky = 0;
  run(inc, 45, () => { if (B.sq.some((q) => q.task === 'sky' && tacHasB(q))) sky = 1; return sky && !oil(B); });
  o.sky = !!sky;
  o.out = !oil(B);
  return o;
})()`);
check('247. 航空器案件在機場、機場消防車先用砲塔壓油火', Object.values(a).every(Boolean), a);

const b = createAppSandbox({ seed: 14 }).run(`(() => {
  ${START}
  const o = {}, inc = go('acfire'), B = inc.tac;
  o.ext = B.ext.h > 0;
  run(inc, 60, (X) => X.ext.h <= 0 && !X.cells.some((x) => x.h > 0.03));
  // 沒有雲梯也能從窗口打熄室外機，不會越燒越大
  o.out = B.ext.h <= 0;
  o.small = B.cells.filter((x) => x.bd).length <= 4;
  return o;
})()`);
check('248. 室外機起火：入室組留在窗口打到熄，門口降溫不會拖太久', Object.values(b).every(Boolean), b);

const c = createAppSandbox({ seed: 4 }).run(`(() => {
  ${START}
  const o = {}, inc = go('chemfire'), B = inc.tac;
  const q = B.sq.find((x) => x.ty === 'pump') || { ty: 'pump', f: -1, c: 0, side: B.ents[0].side }, x = B.cells.find((y) => y.ty === 'room' && y.f === B.bf);
  B.chem = { n: '甲苯', lv: 2, fl: 1 };
  for (const y of B.cells) y.hz = 0;
  o.clean = tacGearOK(inc, B, q, x);
  x.hz = 2;
  o.dirty = !tacGearOK(inc, B, q, x);
  o.suit = tacGearOK(inc, B, { ...q, ppe: 'B' }, x);
  o.robot = tacGearOK(inc, B, { ...q, ty: 'robot' }, x);
  // 貨櫃與倉庫高架深層悶燒，殘火處理比一般房間久，瞄子全開
  const cg = go('cargo').tac, dp = cg.cells.find((y) => y.deep);
  o.deep = !!dp && tacOvhT(cg, dp) > tacOvhT(cg, {}) && wagOpen({ line: 1, pf: 1, task: 'overhaul', f: dp.f, c: dp.c }, cg) === 1;
  // 大型場所一格比較大；大樓的隔間跟住宅一樣
  o.span = tacSpan({ k: 'fact', F: 1 }) > 1.5 && tacSpan({ k: 'hifire', F: 12 }) === 1;
  return o;
})()`);
check('249. 污染區不穿消防衣硬闖、貨櫃深層悶燒、大型場所滅火較久', Object.values(c).every(Boolean), c);

const d = createAppSandbox({ seed: 7 }).run(`(() => {
  ${START}
  const o = {}, inc = go('gasstn'), B = inc.tac, x = B.cells.find((y) => y.fuel);
  // 沒有 B 類泡沫：油面壓到剩小火以後很難完全打熄；有 B 類泡沫就蓋得住
  const q = { u: 'x', cs: '測', code: '11', ty: 'pump', n: 3, f: x.f, c: x.c, tf: x.f, tc: x.c, task: 'attack', line: 1, pf: 1, side: B.arr, cafs: 1 };
  const put = (fbL) => {
    Object.assign(q, { fbL, vstats: { foamSys: 'x', foamLiq: 'arafff' } });
    x.h = 0.25;
    tacInAttack(inc, B, q, x, 0.5, 1, 1);
    return 0.25 - x.h;
  };
  const a = put(0), b = put(100);
  o.oil = a > 0 && b > a * 4;
  // 加油站按緊急遮斷鈕約 2 分鐘；化學桶槽要慢慢堵
  const plug = () => { B.leak = { f: 0, c: 0, on: 1 }; tacPlug(inc, B, { f: 0, c: 0, ty: 'pump', cs: '測' }, 6); return B.leak.pw; };
  B.chem = TAC_FUEL;
  const p1 = plug();
  B.chem = { n: '氨氣', lv: 2 };
  o.plug = p1 >= 0.5 && plug() < 0.2;
  // 沒有除污站：幫浦車水線緊急粗除污後才能再受命
  const c = { cs: '測', ty: 'pump', task: 'idle', cont: 2, f: -1 };
  B.st.decon = null;
  tacGrossDecon(inc, B, c, TAC_GROSS_T - 1); const mid = c.cont;
  tacGrossDecon(inc, B, c, 2);
  o.gross = mid === 2 && c.cont === 0;
  // 出水口不夠時，暫停射水的屋外水線排在後面
  o.standby = tacStandby({ task: 'trans', tHold: 1 }) > tacStandby({ task: 'attack' }) && tacStandby({ task: 'trans', tHold: 0 }) === 0;
  return o;
})()`);
check('250. 油面沒有 B 類泡沫很難打熄、加油站緊急遮斷、緊急粗除污、水先給屋內', Object.values(d).every(Boolean), d);

const e = createAppSandbox({ seed: 52 }).run(`(() => {
  ${START}
  const o = {}, inc = go('forest'), B = inc.tac;
  run(inc, 25, () => 0);
  // 山裡沒有消防栓：路窄由幫浦車往返補水，路寬叫水庫車，不會水用完就全部停下來
  const k = wspSrc(inc).kind;
  o.src = k !== 'fill' || tenderUnits(inc).length > 0;
  o.go = k !== 'shuttle' || S.units.some((u) => u.back === inc.id) || tankPool(inc)[0] > 0;
  // 化災車只有化災車能補，人手先留給它
  o.haz = HAZ_ONLY(['51', '機']) && !HAZ_ONLY(['11', '16', '機']);
  return o;
})()`);
check('251. 山林火警沒水時往返補水或叫水庫車、化災車人手優先', Object.values(e).every(Boolean), e);

const f = createAppSandbox({ seed: 97 }).run(`(() => {
  ${START}
  const o = {}, inc = go('dorm'), B = inc.tac;
  // 火已熄、煙已散、還有人沒找到：RIT 解除待命加入搜索；還有火或有人求救時不解除
  for (const x of B.cells) { x.h = 0; x.s = 0; x.hz = 0; x.hid = 0; }
  B.chem = null; B.cz = 0;
  const x = B.cells.find((y) => y.ty === 'room');
  x.char = 0.5; x.vic = 1; x.sl = 0;
  const q = { task: 'rit', ty: 'pump', cs: '測', carry: 0 };
  B.sq = [q];
  const A = { inc, B, free: [] };
  x.h = 0.4; tacAiRitFree(A); o.fire = q.task === 'rit';
  x.h = 0; B.mayday = 1; tacAiRitFree(A); o.mayday = q.task === 'rit';
  B.mayday = 0; tacAiRitFree(A); o.free = q.task === 'idle' && A.free.length === 1;
  // 能載人的救護車都離場、還有人沒找到：先叫一台待命，最多三次
  for (const u of S.units) if (u.inc === inc.id && isAmb(u)) u.inc = null;
  inc.req = null; B.ambT = 0; B.resc = 1; B.vtot = 9;
  o.amb = tacAmbStandby(inc, B);
  B.ambSb = 3; o.max = !tacAmbStandby(inc, B);
  return o;
})()`);
check('252. 滅火後 RIT 輪替搜索、還有人沒找到時救護車先到場待命', Object.values(f).every(Boolean), f);

const g = createAppSandbox({ seed: 7 }).run(`(() => {
  ${START}
  const o = {}, inc = go('mfire'), B = inc.tac, u = S.units.find((x) => x.code === '11' && x.si >= 0 && !x.ma);
  hrEnsure();
  const mk = (fat) => ({ u: u.id, cs: '測', code: '11', ty: 'pump', n: 3, f: -1, c: 0, tf: -1, tc: 0, task: 'idle', fat, air: 1, cyl: 2 });
  // 屋外休息：恢復到 0.3 以下才算休息夠；中途不會被派，也不會自己回去
  S.hr.morale = 70;
  const q = mk(1);
  tacRecover(inc, q, 40, TAC_REC.rehab);
  o.rest = q.rst === 1 && q.fat > 0.5 && !tacFreshFirst(inc, B, [q]).length;
  tacRecover(inc, q, 45, TAC_REC.rehab);
  o.ready = !q.rst && tacFreshFirst(inc, B, [q]).length === 1;
  // 沒有照護區、還在屋外做事都恢復得慢；士氣高快、士氣低慢
  const left = (task, m, full) => { S.hr.morale = m; const y = mk(1); y.task = task; tacRecover(inc, y, 30, full); return y.fat; };
  o.self = left('idle', 70, TAC_REC.self) > left('idle', 70, TAC_REC.rehab);
  o.work = left('trans', 70, TAC_REC.self) > left('idle', 70, TAC_REC.self);
  o.morale = left('idle', 20, TAC_REC.self) > left('idle', 70, TAC_REC.self) && left('idle', 100, TAC_REC.self) < left('idle', 70, TAC_REC.self);
  // 士氣低落才會有不想進火場的小組，而且不是每一組
  const shy = (m) => { S.hr.morale = m; let n = 0; for (const x of S.units) if (x.si >= 0 && !x.ma && tacShy(inc, { u: x.id, ty: 'pump' })) n++; return n; };
  const all = S.units.filter((x) => x.si >= 0 && !x.ma).length, lo = shy(10);
  o.shy = shy(70) === 0 && lo > 0 && lo < all;
  // 氣瓶：幫浦車一組備用瓶用完後，救助車只灌大家交出的空瓶，沒灌好就等
  const a = mk(0.2), r = Object.assign(mk(0.2), { ty: 'resc', cyl: 0, cs: '救' });
  Object.assign(a, { cyl: 1, air: 0.2 });
  Object.assign(r, { air: 0.2 });
  B.sq = [a, r];
  B.st.air = { side: 'n', t: 0 };
  B.airS = B.airE = 0;
  tacRefillPick(inc, B, r);
  o.borrow = r.refill === 'cyl' && a.cyl === 0 && B.airE === 3;
  tacRefillPick(inc, B, a);
  o.wait = a.refill === 'none' && B.airE === 6 && a.emp === 1;
  tacBankStep(inc, B, 1);
  o.noFill = B.airS === 0 || onScene(inc).some((x) => x.code === '71');
  B.airS = 3; B.airE = 3;
  tacRefillPick(inc, B, a);
  o.take = a.refill === 'air' && B.airS === 0 && B.airE === 3;
  S.units.find((x) => x.code === '71').inc = inc.id;
  Object.assign(S.units.find((x) => x.code === '71'), { st: 'work' });
  reindex();
  tacBankStep(inc, B, 6);
  o.fill = B.airS > 0 && B.airS + B.airE === 3;
  // 火又燒起來、沒有人在打：抽一組正在搜索的水線回去；已經有人在打就不抽
  S.hr.morale = 70;
  const w = go('fact'), W = w.tac;
  run(w, 60, () => 0);
  const p = W.sq.find((y) => y.ty === 'pump' && !y.vol);
  for (const y of W.cells) { y.h = 0; y.vic = 0; y.hz = 0; }
  const x = W.cells.find((y) => y.ty === 'room');
  x.h = 0.3;
  for (const y of W.sq) if (y !== p) y.task = 'idle';
  const go2 = (busy) => {
    Object.assign(p, { task: 'search', tf: 0, tc: 1, air: 1, fat: 0, carry: 0, pc: 0, prev: null, tmv: 0, f: -1 });
    const other = { task: busy ? 'attack' : 'idle', ty: 'x' };
    W.sq.push(other);
    tacAiBackToFire({ inc: w, B: W, M: {}, burning: [x], entryOK: true, spare: 2 });
    W.sq.pop();
    return p.task;
  };
  o.back = go2(1) === 'search' && go2(0) === 'attack';
  return o;
})()`);
check(
  '253. 休息夠了才再入室、恢復速度看照護區與士氣、空瓶要灌好才能換、復燃時抽人回去打',
  Object.values(g).every(Boolean),
  g,
);
