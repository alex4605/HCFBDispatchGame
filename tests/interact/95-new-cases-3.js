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
  const r = createAppSandbox({ seed: 6 }).run(`(() => {${HEAD}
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
    return { n: own.length, seen, idle: own.filter((i) => !used.has(i)).map((i) => MED[i].n), z: [...z] };
  })()`);
  check('329. 指定案類專用的主訴只出現在那些案類，每一種都有用到；高山不適只在山區',
    r.n >= 16 && !r.seen.length && !r.idle.length && r.z.join() === 'forest', r); // prettier-ignore
}
