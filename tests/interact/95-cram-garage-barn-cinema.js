// 補習班火警（點名）、汽車保養廠火警（舉升機與油品間）、指定案類專用的主訴
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9;
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const bad = [], seen = { extra: 0, wc: 0 };
    for (let i = 0; i < 30; i++) { const inc = mk('cramfire'); inc.rev = 1; tacInit(inc); const B = inc.tac, R = B.roll;
      if (!R || tacK(B, B.of, B.oc) !== 'copyrm') { bad.push('起火點'); continue; }
      seen.extra += R.extra;
      for (const x of B.cells) if (x.vic > 0) { if (x.f < R.f0 || x.f > R.f1) bad.push('樓層 ' + x.f); if (/^(bath|wc)$/.test(tacK(B, x.f, x.c))) seen.wc++; }
      if (B.cells.reduce((a, x) => a + (x.vic || 0) + (x.hid || 0), 0) > B.vtot) bad.push('人數'); }
    const inc = mk('cramfire'); inc.rev = 1; tacInit(inc); const B = inc.tac, R = B.roll; B.sop = 0; B.played = 1; R.extra = 1;
    const o = { how: tacRollHow(B).how, html: /data-troll/.test(tacRollHTML(B)), item0: tacRollItems(B)[0].ok };
    tacRollStep(inc, B, 60); o.st0 = R.st; tacRollGo(inc, B); tacRollStep(inc, B, 5); o.st1 = R.st; tacRollStep(inc, B, 5);
    const left = tacRollLeft(B); o.rep = left.length > 0 && left.every((x) => x.rep === 1); o.n1 = R.n; o.item1 = tacRollItems(B)[0].ok;
    tacRollStep(inc, B, 23); o.n2 = R.n; o.item2 = tacRollItems(B)[0].ok;
    const i2 = mk('cramfire'); arrive(i2);
    return { bad, seen, ...o, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('327. 補習班火警：學生都在補習班的樓層；沒按就不知道少了誰，點名後標出最後在哪一間，多算的那位之後會更正；能結案',
    !r.bad.length && r.seen.extra > 0 && /請老師點名/.test(r.how) && r.html && !r.item0 && r.st0 === 'wait' && r.st1 === 'count' && r.rep && !r.item1 && r.n2 === r.n1 - 1 && r.item2 && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 12 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('garagefire'); inc.rev = 1; tacInit(inc); const B = inc.tac, L = B.hoist;
      if (!L || B.oc !== L.c || tacK(B, B.of, B.oc) !== 'liftbay' || L.oc < 0 || tacK(B, B.bf, L.oc) !== 'oilrm') bad.push(i); }
    const go = (down) => { const inc = mk('garagefire'), B = arrive(inc), L = B.hoist; B.sop = 0; B.played = 1; L.st = 'up'; L.hot = 0;
      const q = B.sq[0]; q.f = B.bf; q.c = L.c; q.down = 0; q.ty = 'pump'; q.hp = 1;
      const o = { how: tacHoistHow(B).how, html: /data-thoist/.test(tacHoistHTML(B)) };
      if (down) tacHoistDown(inc, B);
      for (let i = 0; i < 70; i++) { tacCel(B, B.bf, L.c).h = 0.7; tacHoistStep(inc, B, 1); }
      return { ...o, st: L.st, hp: q.hp, inc, B, L }; };
    const a = go(0), b = go(1), x = tacCel(b.B, b.B.bf, b.L.oc); x.h = 0.4; tacHoistStep(b.inc, b.B, 1);
    const i2 = mk('garagefire'); arrive(i2);
    return { bad, how: a.how, html: a.html, st0: a.st, hp0: a.hp, st1: b.st, hp1: b.hp, fuel: x.fuel, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('328. 汽車保養廠：沒降車會掉下來壓傷旁邊的小組，降下來就不會；油品間燒起來變成油火；能結案',
    !r.bad.length && /把車降下來/.test(r.how) && r.html && r.st0 === 'fell' && r.hp0 < 0.5 && r.st1 === 'down' && r.hp1 === 1 && r.fuel === 1 && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const own = MED.map((m, i) => i).filter((i) => MED[i].w === 0), seen = [];
    for (let i = 0; i < 3000; i++) { const m = mkMed(); if (own.includes(m.pm.cc)) seen.push(MED[m.pm.cc].n); }
    const used = new Set(Object.values(KIND).flatMap((d) => (d.dlgm || []).map((l) => l[2])));
    const z = new Set(); for (let i = 0; i < 15; i++) z.add(mk('altsick').z);
    return { dry: Object.keys(KIND).filter((k) => KIND[k].w && /^救/.test(KIND[k].cls)), n: own.length, seen, idle: own.filter((i) => !used.has(i)).map((i) => MED[i].n), z: [...z] };
  })()`);
  check('329. 指定案類專用的主訴只出現在那些案類，每一種都有用到；高山不適只在山區；救護救助案不用水',
    !r.dry.length && r.n >= 16 && !r.seen.length && !r.idle.length && r.z.join() === 'forest', r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 8 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('arcadefire'); inc.rev = 1; tacInit(inc); const B = inc.tac, M = B.mrow;
      if (!M || B.oc !== M.c || tacK(B, B.of, B.oc) !== 'arcade') bad.push('起火點');
      if (B.cells.some((x) => x.f === B.bf && x.vic > 0)) bad.push('一樓有人'); }
    const go = (pull) => { const inc = mk('arcadefire'), B = arrive(inc), M = B.mrow, x = tacCel(B, B.bf, M.c); B.sop = 0; B.played = 1; M.st = 'run'; M.hot = 2; M.nx = 0; x.h = 0.4;
      const o = { how: tacMrowHow(B).how, html: /data-tmrow/.test(tacMrowHTML(B)) };
      if (pull) tacMrowPull(inc, B);
      for (let i = 0; i < 60; i++) tacMrowStep(inc, B, 1);
      return { ...o, hot: M.hot, n: M.n, h: x.h, st: M.st }; };
    const a = go(0), b = go(1), i2 = mk('arcadefire'); arrive(i2);
    return { bad, a, b, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('330. 騎樓機車連環火警：沒拉開就一台一台燒過去、火越來越大，拉開後不再增加；能結案',
    !r.bad.length && /拉開旁邊的機車/.test(r.a.how) && r.a.html && r.a.hot >= 8 && r.a.h > r.b.h + 0.2 && r.b.hot <= 4 && r.b.st === 'done' && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 9 }).run(`(() => {
    const w = {}; for (const d of [3, 10, 17, 24]) { S.day = d; w[opSeasonKey()] = [kindW('coldsnap', 'city'), kindW('jelly', 'water')]; }
    return w;
  })()`);
  check('331. 寒流長者不適只在冬天出現，水母螫傷冬天少見',
    r.winter[0] > 0 && !r.spring[0] && !r.summer[0] && !r.autumn[0] && r.winter[1] < r.summer[1] / 2, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 10 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('coldstore'); inc.rev = 1; tacInit(inc); const B = inc.tac; tacCel(B, B.of, B.oc).h = 0.6;
      const p = tacSandPick(B); if (!B.sand || !p || p[0] === p[1] || B.L.N[p[1]].ty !== 'room') bad.push(i); }
    const go = (cut) => { const inc = mk('coldstore'), B = arrive(inc), W = B.sand; for (let n = 0; !B.sq.some((q) => q.ty !== 'ems' && q.ty !== 'robot') && n < 9000; n++) step(0.05); B.sop = 0; B.played = 1; tacCel(B, B.of, B.oc).h = 0.6; Object.assign(W, { st: 'idle', c: -1, nx: 0, known: 0, hose: 0, clear: 0 });
      for (const q of B.sq) { q.f = -1; q.down = 0; }
      tacSandStep(inc, B, 1); const c = W.c, o = { c, item: tacSandItems(B)[0].ok, why: tacSandScan(inc, B) };
      for (let i = 0; i < 8; i++) tacSandStep(inc, B, 1);
      o.known = W.known; o.how = tacSandHow(B).how;
      if (cut) { const q = B.sq.find((z) => z.ty !== 'ems' && z.ty !== 'robot'); q.f = B.bf; q.c = c; }
      for (let i = 0; i < 45 && W.c === c; i++) { tacCel(B, B.of, B.oc).h = 0.6; tacSandStep(inc, B, 1); }
      return { ...o, h: tacCel(B, B.bf, c).h, cut: W.cut, inc, B, W }; };
    const a = go(0), b = go(1);
    for (const x of b.B.cells) x.h = 0; b.W.c = -1; const how2 = tacSandHow(b.B).how; tacSandScan(b.inc, b.B); for (let i = 0; i < 8; i++) tacSandStep(b.inc, b.B, 1);
    const i2 = mk('coldstore'); arrive(i2);
    return { bad, known: a.known, how: a.how, item: a.item, h0: a.h, h1: b.h, cut: b.cut, how2, ok: tacSandItems(b.B)[0].ok, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('332. 冷凍倉庫：火在牆板裡往隔壁走，熱顯像才看得到；切開就斷，不切就燒過去；滅了要再掃一次才能結案；能結案',
    !r.bad.length && r.known === 1 && /派一組過去/.test(r.how) && !r.item && r.h0 >= 0.2 && r.h1 < 0.1 && r.cut === 1 && /熱顯像掃牆板/.test(r.how2) && r.ok && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 11 }).run(`(() => {
    const seen = new Set(), bad = [];
const by = {}; for (let i = 1; i <= 400; i++) by[QUICK.mixfire.ks[Math.floor(hsh(i % 99991, 709) * QUICK.mixfire.ks.length)]] ||= i;
    for (const k of QUICK.mixfire.ks) { quickStart('mixfire', by[k]); const inc = findInc(QT.inc); if (!inc || !inc.tac || inc.k !== k) bad.push(k); else seen.add(inc.k); }
    quickStart('mixfire', 154); const sig = () => { const i = findInc(QT.inc); return JSON.stringify([i.k, i.addr, i.tac.F, i.tac.vtot]); }, a = sig(); quickStart('mixfire', 154);
    return { bad, miss: QUICK.mixfire.ks.filter((k) => !seen.has(k)), same: a === sig() };
  })()`);
  check(
    '333. 快速戰術「特殊場所火警」：每一種都抽得到、同一個種子是同一種',
    !r.bad.length && !r.miss.length && r.same,
    r,
  );
}
{
  const r = createAppSandbox({ seed: 12 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('barnfire'); inc.rev = 1; tacInit(inc); const G = inc.tac.barn; if (inc.z !== 'rural' || !G || G.n0 < 6) bad.push(i); }
    const go = (open) => { const inc = mk('barnfire'); inc.rev = 1; tacInit(inc); const B = inc.tac, G = B.barn, c = +Object.keys(G.at)[0]; B.sop = 0; B.played = 1;
      const o = { how: tacBarnHow(B).how, html: /data-tbarn/.test(tacBarnHTML(B)) };
      if (open) tacBarnOpen(inc, B);
      for (let i = 0; i < 90 && G.st !== 'done'; i++) { tacCel(B, B.bf, c).h = 0.6; tacBarnStep(inc, B, 1); }
      return { ...o, n: G.n0, out: G.out, dead: G.dead, st: G.st, left: tacBarnLeft(B) }; };
    const a = go(0), b = go(1), i2 = mk('barnfire'); arrive(i2);
    return { bad, a, b, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('334. 畜舍火警：打開畜欄豬才跑得出來，不開就一頭一頭倒下；頭數對得起來；能結案',
    !r.bad.length && /打開畜欄/.test(r.a.how) && r.a.html && r.a.dead >= 6 && !r.a.out && r.b.st === 'done' && r.b.dead * 2 < r.a.dead && r.b.out + r.b.dead === r.b.n && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 13 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('cinemafire'); inc.rev = 1; tacInit(inc); const B = inc.tac, G = B.cine;
      if (!G || tacK(B, G.f, G.c) !== 'cinehall' || tacK(B, B.of, B.oc) !== 'snackbar' || B.of !== G.f) bad.push(i); }
    const go = (k) => { const inc = mk('cinemafire'), B = arrive(inc), G = B.cine; for (let n = 0; !B.sq.some((q) => q.ty === 'pump' || q.ty === 'resc') && n < 9000; n++) step(0.05);
      B.sop = 0; B.played = 1; Object.assign(G, { st: 'sit', n: G.n0, out: 0, hurt: 0, w: 0, k: 0, t: 0 }); tacCel(B, B.of, B.oc).h = 0.6; for (const q of B.sq) q.f = -1;
      const o = { how: tacCineHow(B).how, html: (tacCineHTML(B).match(/data-tcine/g) || []).length, item: tacCineItems(B)[0].ok };
      if (k) tacCineGo(inc, B, k);
      for (let i = 0; i < 10; i++) tacCineStep(inc, B, 1);
      o.mid = G.st;
      if (k === 'door') { const q = B.sq.find((z) => z.ty === 'pump' || z.ty === 'resc'); q.f = G.f; q.c = G.c; }
      for (let i = 0; i < 50; i++) { tacCel(B, B.of, B.oc).h = 0.6; tacCineStep(inc, B, 1); }
      return { ...o, st: G.st, sum: G.n + G.out + G.hurt === G.n0, hurt: G.hurt }; };
    const none = go(''), lobby = go('lobby'), door = go('door'), i2 = mk('cinemafire'); arrive(i2);
    return { bad, none, lobby, door, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('335. 電影院火警：走大廳馬上走但會嗆傷人，太平門要小組到了才開、沒有人受傷；都不管就有人自己衝出去；能結案',
    !r.bad.length && /開太平門/.test(r.none.how) && r.none.html === 2 && !r.none.item && r.none.st === 'sit' && r.none.hurt >= 2 && r.lobby.st === 'done' && r.lobby.hurt >= 1 && r.door.mid === 'door' && r.door.st === 'done' && !r.door.hurt && r.lobby.sum && r.door.sum && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 14 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('jossshop'); inc.rev = 1; tacInit(inc); const B = inc.tac, P = B.pop;
      if (!P || P.n < 12 || tacK(B, B.bf, P.c) !== 'jossrm' || B.cells.some((x) => x.f === B.bf && x.vic > 0)) bad.push(i); }
    const go = (hold) => { const inc = mk('jossshop'), B = arrive(inc), P = B.pop; for (let n = 0; !B.sq.some((q) => q.ty === 'pump') && n < 9000; n++) step(0.05);
      B.sop = 0; B.played = 1; Object.assign(P, { st: 'run', n: 12, n0: 12, t: 0, w: 0, hit: 0 });
      const q = B.sq.find((z) => z.ty === 'pump'); q.f = B.bf; q.c = P.c; q.hp = 5;
      const o = { how: (tacPopHow(B) || {}).how, html: /data-tpop/.test(tacPopHTML(B)) };
      if (hold) tacPopHold(inc, B);
      const w1 = tacPopWait(B, q, [B.bf, P.c]) === !!hold && (!hold || /過渡射水|守在門外/.test(tacPopHow(B).how));
      let t = 0; for (; P.st !== 'done' && t < 200; t++) tacPopStep(inc, B, 0.5);
      return { ...o, t, hit: P.hit, hurt: q.hp < 5, how2: tacPopHow(B), wait: w1 && !tacPopWait(B, q, [B.bf, P.c]) }; };
    const a = go(0), b = go(1), i2 = mk('jossshop'); arrive(i2);
    return { bad, a, b, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('336. 金紙香燭店火警：鞭炮一箱一箱爆，沒守就進店面會被炸傷；守在門外射水爆得快又沒人受傷；能結案',
    !r.bad.length && /先守在門外射水/.test(r.a.how) && r.a.html && r.a.hit >= 10 && r.a.hurt && !r.b.hit && r.b.t < r.a.t * 0.7 && !r.b.how2 && r.a.wait && r.b.wait && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 15 }).run(`(() => {${HEAD}
    const inc = mk('officefire'), B = arrive(inc); for (let n = 0; !B.sq.some((q) => q.ty === 'pump') && n < 9000; n++) step(0.05);
    B.sop = 0; B.played = 1; B.sp = { side: B.sq.find((q) => q.ty === 'pump').tside, on: 0, u: null };
    const x = tacCel(B, B.F - 1, B.oc), q = B.sq.find((z) => z.ty === 'pump'), pu = B.sq.filter((z) => z.ty === 'pump'), L0 = tacLineTo;
    for (const z of pu) { z.f = -1; z.task = 'idle'; }
    tacLineTo = () => null; const far = tacHowStand(B, x, pu); q.task = 'stand'; const busy = tacHowStand(B, x, pu);
    B.sp.on = 1; const on = tacHowStand(B, x, pu); B.sp.on = 0; q.task = 'idle'; tacLineTo = () => ({}); const near = tacHowStand(B, x, pu); tacLineTo = L0;
    return { far, busy, on, near };
  })()`);
  check('337. 高樓火警水帶從車上拉不到時，下一步會先教人做送水口加壓；接好或拉得到就不提',
    /「送水口加壓」/.test(r.far) && /正在做/.test(r.busy) && !r.on && !r.near, r); // prettier-ignore
}
