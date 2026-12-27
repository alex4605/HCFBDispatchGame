// 放棄搶救、坍塌區與點名（tac-defend.js）；營建義消的怪手（tac-excavator.js）
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `const go = (k, ok) => {
    let inc = null;
    for (let i = 0; i < 200 && !inc; i++) {
      S.inc.length = 0;
      const c = spawn({ k });
      if (!c || c.k !== k) continue;
      sendLv(c, 2); reindex(); auto(c);
      let n = 0; while (!c.rev && n < 20000) { step(0.05); n++; }
      tacInit(c);
      if (!ok || ok(c.tac)) inc = c;
    }
    return inc;
  };
  const wait = (f, max) => { for (let i = 0; i < max && !f(); i++) step(0.05); return !!f(); };`;

const a = createAppSandbox({ seed: 8 }).run(`(() => {
  ${START}
  const o = {}, inc = go('mfire'), B = inc.tac;
  wait(() => B.sq.filter((y) => y.ty === 'pump').length > 1, 4000);
  const ps = B.sq.filter((y) => y.ty === 'pump'), x = B.cells.find((y) => y.ty === 'room' && y.f === B.of);
  for (const y of B.cells) { y.vic = 0; y.rep = 0; }
  x.h = 0.8; B.dmg = 0.2;
  // 知道裡面還有人救得到、結構也還穩：不准放棄
  const v = B.cells.find((y) => y.ty === 'room' && y !== x && y.h < 0.3);
  v.vic = 1; v.rep = 1;
  o.save = tacDefWhy(B).includes('先救人') && !tacDefGo(inc, B);
  o.risk = (B.dmg = 0.85, tacDefWhy(B) === '');
  v.vic = 0; v.rep = 0; B.dmg = 0.6;
  Object.assign(ps[0], { f: B.bf, c: 0, task: 'attack', tf: x.f, tc: x.c, tmv: 0 });
  Object.assign(ps[1], { f: -1, task: 'attack', tf: x.f, tc: x.c, tmv: 0 });
  o.btn = tacStructHTML(inc, B, false).includes('data-tdef="go"');
  o.go = tacDefGo(inc, B);
  o.zone = B.def.r === Math.round((B.F - B.bf) * 3.3 * 1.5);
  o.pull = ps[0].task === 'exit' && ps[1].task === 'exit' && B.def.par < 0;
  // 不能再進去；砲塔與雲梯不受限；撤完才點名
  o.deny = tacCanStruct(B, ps[0], 'attack', B.bf).includes('已放棄搶救') && !tacCanStruct(B, ps[0], 'sky', x.f);
  o.trans = !!tacCanStruct(B, ps[0], 'trans', B.bf) === B.def.r > 20;
  const keep = () => { x.h = 0.8; x.fu = 1; B.dmg = 0.6; };
  o.par = wait(() => { keep(); return B.def.ok; }, 3000) && !B.def.miss && !B.sq.some((q) => tacIn(q) && !q.down && q.ty !== 'robot');
  // 要有安全官才能恢復入室
  B.role.safety = 0;
  o.need = !tacDefUndo(inc, B) && B.def.on === 1;
  B.role.safety = 1;
  o.back = tacDefUndo(inc, B) && !tacCanStruct(B, ps[0], 'attack', B.bf);
  // 沒劃坍塌區就塌：貼著牆射水的人受傷；有劃就沒事
  const fall = (def) => {
    B.cz = null; B.wallHit = 0; B.dmg = 0.9; x.h = 0.8;
    if (def) tacDefGo(inc, B);
    Object.assign(ps[0], { f: -1, task: 'trans', line: 1, hp: 1, down: 0 });
    B.cz = new Set([B.of]); tacCollapse(inc, B, '樓板坍塌');
    return ps[0].hp;
  };
  o.hit = fall(0) < 1 && B.wallHit === 1;
  o.safe = fall(1) === 1 && !B.wallHit;
  const sc = { safe: 100, loss: 50 }, nt = [];
  tacDefGrade(B, sc, nt);
  o.grade = sc.loss === 60 && nt.join().includes('坍塌前已放棄搶救');
  // 火滅後解除，塌掉的樓層仍不准進去
  for (let i = 0; i < 200; i++) { for (const y of B.cells) y.h = 0; tacDefStep(inc, B, 0.1); }
  o.off = !B.def.on && !!tacCanStruct(B, ps[0], 'search', B.of);
  // 沒塌的樓層開放清查；火再大起來就重新封
  o.rest = B.dmg >= 0.8 && !tacCanStruct(B, ps[0], 'search', B.F - 1);
  x.h = 0.8; tacDefStep(inc, B, 0.1);
  o.shut = !!tacCanStruct(B, ps[0], 'search', B.F - 1);
  // 塌的樓層裡還在走動的民眾也算罹難，不會讓案件永遠結不了
  B.civs = [{ f: B.of, c: x.c, state: 'trapped', hp: 1 }]; B.lost = 0;
  tacCollapse(inc, B, '樓板坍塌');
  o.civ = B.lost === 1 && tacMobCivLeft(B) === 0;
  return o;
})()`);
check(
  '418. 放棄搶救：還有人救得到就不准，下令後全員撤出、逐隊點名、劃坍塌區；沒劃就塌會砸到牆邊的人',
  Object.values(a).every((v) => v === true),
  a,
);

const b = createAppSandbox({ seed: 8 }).run(`(() => {
  ${START}
  const o = {}, inc = go('collapse', (T) => T.cells.some((x) => x.rub && x.f >= T.bf && x.f < T.bf + 3)), B = inc.tac;
  const rub = B.cells.filter((x) => x.rub && tacExcReach(B, x.f)), x = rub[0];
  const run = (n) => { for (let i = 0; i < n; i++) { S.t += 0.5; tacExcStep(inc, B, 0.5); } };
  B.exc = undefined; B.played = 1; B.sop = 0;
  run(60);
  o.wait = !B.exc && tacExcHTML(B).includes('data-texc');
  o.call = tacExcCall(inc, B) && !B.exc.on && tacExcHTML(B).includes('前往中') && !tacExcCall(inc, B);
  // 到場後，沒探測過、沒支撐的地方不挖
  for (const y of rub) Object.assign(y, { vic: 0, loc: 0, shore: 0, srch: 0, clr: 0 });
  x.vic = 1;
  run(1000);
  o.hold = B.exc.on === 1 && !rub.some((y) => y.clr) && B.exc.wait === 1;
  x.loc = 1;
  run(100);
  o.live = !x.clr;
  // 有人的地方架好支撐才慢慢挖，挖完搜索比較快，不跟民間怪手疊加
  const r0 = tacExcRate(inc, x);
  x.shore = 1;
  run(20);
  o.slow = B.exc.act === 'dig' && !x.clr && tacExcHTML(B).includes('慢慢挖');
  run(60);
  o.clr = x.clr === 1 && x.vic === 1 && r0 === 1 && tacExcRate(inc, x) === TAC_EXC_RATE;
  inc.hvyT = S.t - 1;
  o.max = tacExcRate(inc, x) === TAC_EXC_RATE;
  // 畫得出來
  tacOpen(inc); TAC.vf = x.f; drawTac();
  o.draw = true;
  // 火燒塌的建物：火太大先不動，壓下來才翻開
  const f2 = go('warehouse'), C = f2.tac, y = C.cells.find((z) => z.ty === 'room' && z.f === C.bf);
  for (const z of C.cells) { z.h = 0; z.emb = 0; }
  o.none = !tacExcFit(C);
  C.cz = new Set([C.bf]); y.h = 0.9;
  o.hot = tacExcFit(C) && !tacExcPick(C);
  y.h = 0.3;
  o.turn = tacExcPick(C) === y;
  // 沒有水線跟著，翻開又冒火；有水就壓下去，而且不再留餘燼
  const dig = (wet) => {
    Object.assign(y, { h: 0.3, dug: 0, ovh: 0 });
    C.sq = wet ? [{ line: 1, pf: 1, task: 'sky' }] : [];
    C.exc = { on: 1, at: 0, f: y.f, c: y.c, to: [y.f, y.c], act: 'dig', t: 0.1, n: 0 };
    tacExcStep(f2, C, 0.5);
    return y.h;
  };
  o.dry = dig(0) > 0.3;
  o.wet = dig(1) < 0.3 && y.ovh === 1;
  return o;
})()`);
check(
  '419. 營建義消：怪手到場清瓦礫，沒探測或支撐的地方不挖，有人的地方慢慢挖；火場塌下來的瓦礫等火小了再翻開',
  Object.values(b).every((v) => v === true),
  b,
);
