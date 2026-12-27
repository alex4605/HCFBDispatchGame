// 店鋪住宅、三合院、公車、辦公大樓機房火警（戰術）與大地圖上的火焰
'use strict';
const { check, createAppSandbox } = require('./harness.js');

// mk：前一場的車先收回分隊，免得連開幾場把全市的人用光
const HEAD = `
  S.spawn = 9e9;
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; for (const u of S.units) if (u.inc != null) { crewDown(u); Object.assign(u, { st: 'idle', inc: null, path: [], x: SPOT[u.si].p[0], y: SPOT[u.si].p[1] }); } reindex(); return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const run = (inc, cap, stop) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc) && !(stop && stop()); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const bad = [], seen = {};
    for (let i = 0; i < 40; i++) {
      const inc = mk('shopfire'); inc.rev = 1; tacInit(inc);
      const B = inc.tac, k = tacK(B, B.of, B.oc);
      seen[k] = 1;
      if (B.of !== B.bf) bad.push('起火樓層 ' + B.of);
      if (!/^(shop|motoshop)$/.test(k)) bad.push('起火點 ' + k);
      if (B.cells.some((x) => x.f === B.bf && x.vic > 0)) bad.push('一樓有受困者');
      if (!B.cells.some((x) => x.ty === 'stair' && x.s >= 0.4)) bad.push('樓梯沒有煙');
    }
    const inc = mk('shopfire'); arrive(inc);
    return { bad, seen, t: run(inc, 900), closed: !S.inc.includes(inc) };
  })()`);
  check('320. 店鋪住宅：從一樓店面起火、樓梯有煙、受困者都在樓上；能結案', !r.bad.length && r.seen.shop && r.seen.motoshop && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const bad = [], seen = {};
    for (let i = 0; i < 30; i++) {
      const inc = mk('oldhouse'); inc.rev = 1; tacInit(inc);
      const B = inc.tac, sd = tacDirOf(inc.ax - inc.x, inc.ay - inc.y);
      seen[tacK(B, B.of, B.oc)] = 1;
      if (inc.z !== 'rural') bad.push('不在鄉間');
      if (!B.L.N[B.L.ent[sd]].sky) bad.push('入口不是稻埕');
      for (const n of B.L.N) if (n.ty === 'room' && !n.nb.length) bad.push('沒有門');
    }
    // 屋頂沒斷：火傳到隔壁；斷了就不再傳
    const go = (cut) => {
      const inc = mk('oldhouse'), B = arrive(inc), o = tacCel(B, B.of, B.oc), n = B.L.N[B.oc];
      B.sop = 0; B.played = 1; o.h = 0.9;
      for (const x of B.cells) if (x !== o) x.h = 0;
      if (cut) B.ridge.st = 'cut';
      for (let i = 0; i < 40; i++) { o.h = 0.9; tacRidgeStep(inc, B, 1); }
      return Math.max(...[...n.nb, ...n.wl].map((c) => tacCel(B, B.of, c).h));
    };
    const inc = mk('oldhouse'), B = arrive(inc); B.sop = 0; B.played = 1;
    const o = { html: /data-tridge/.test(tacStructHTML(inc, B, false)) };
    tacRidgeAsk(inc, B); o.st = B.ridge.st;
    for (const x of B.cells) if (x.h > 0) x.h = 0.5;
    for (let i = 0; i < 2000 && !B.sq.some((z) => z.ty !== 'ems'); i++) step(0.05);
    for (const x of B.cells) if (x.h > 0) x.h = 0.5;
    B.ridge = { st: 'wait', t: 0, w: 0 };
    const q = B.sq.find((z) => z.ty !== 'ems'), safe = B.cells.find((x) => x.ty === 'room' && x.h < 0.05); q.f = safe.f; q.c = safe.c;
    for (let i = 0; i < 20 && B.ridge.st !== 'cut'; i++) { safe.h = 0; tacRidgeStep(inc, B, 1); }
    o.st2 = B.ridge.st;
    const no = go(0), cut = go(1), i2 = mk('oldhouse'); arrive(i2);
    return { bad, seen, no, cut, ...o, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('321. 三合院：入口是稻埕、每間都有門；屋頂沒斷火會傳到隔壁間，掀瓦斷火路後不再傳；能結案',
    !r.bad.length && Object.keys(r.seen).length >= 3 && r.no > 0.12 && r.cut === 0 && r.html && r.st === 'wait' && r.st2 === 'cut' && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const bad = [];
    for (const k of ['deptfire', 'warehouse', 'ktvfire', 'hotelfire', 'garbtruck', 'landfill', 'oldhouse', 'mfire']) {
      const inc = { k, pm: {} };
      if (!scBurns(inc) || !(scFireSev(inc) > 0.4 && scFireSev(inc) <= 1.7)) bad.push(k);
    }
    for (const k of ['alarm', 'smokerep', 'cookodor', 'gyminj', 'shutter']) if (scBurns({ k, pm: {} })) bad.push(k + ' 不該有火');
    return bad;
  })()`);
  check('322. 大地圖：倉庫、百貨、車輛等火警看得到火焰與濃煙，誤報與救護不會', !r.length, r);
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const go = (f) => { const inc = mk('busfire'), B = arrive(inc); B.sop = 0; B.played = 1; return f(inc, B, B.busf, tacBusX(B)); };
    return {
      shut: go((inc, B, G, x) => {
        const n = G.n, o = { how: tacBusHow(B).how, html: /data-tbus="valve"/.test(tacStructHTML(inc, B, false)), item: tacBusItems(B)[0].ok };
        for (let i = 0; i < 40; i++) { x.h = 0.5; tacBusStep(inc, B, 1); }
        return { ...o, hurt: G.hurt, vic: x.vic, left: n - G.n };
      }),
      valve: go((inc, B, G, x) => {
        const n = G.n; tacBusCab(B).h = 0; tacBusGo(inc, B, 'valve');
        for (let i = 0; i < 30; i++) tacBusStep(inc, B, 1);
        return { n, out: G.out, hurt: G.hurt, how: tacBusHow(B), ok: tacBusItems(B)[0].ok };
      }),
      cab: go((inc, B, G) => { tacBusCab(B).h = 0.8; const no = tacBusGo(inc, B, 'valve'); tacBusGo(inc, B, 'glass'); return { no, st: G.st, how: tacBusHow(B).how }; }),
      all: go((inc, B) => { B.sop = 1; B.played = 0; const t = run(inc, 700); return { t, closed: !S.inc.includes(inc) }; }),
    };
  })()`);
  const r2 = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const bad = [];
    const inc = mk('busfire'), B = arrive(inc); B.sop = 0; B.played = 1;
    const h = tacNextHTML(inc, B, tacBusHow(B));
    if (!/class="go" data-tbus="valve"/.test(h) || /結構與設施/.test(h) || /看位置/.test(h)) bad.push(h);
    if (/class="go"/.test(tacNextHTML(inc, B, { how: '派幫浦組去公車車廂「滅火攻擊」', f: 0, c: 1 }))) bad.push('不該有按鈕');
    for (const [n, d] of Object.entries(TAC_HOW_BTN)) { const k = /data-(\\w+)=/.exec(d)[1]; if (!TAC_OPS_CLICK[k]) bad.push(n); }
    return bad;
  })()`);
  check('326. 「下一步」提到一次性動作時旁邊直接有按鈕，每個按鈕都有對應的處理', !r2.length, r2);
  check('323. 公車火警：門打不開時陸續有人嗆倒，下一步指到開門閥；門開後乘客自己下車；車頭在燒改擊破車窗；能結案',
    /扳緊急開門閥/.test(r.shut.how) && r.shut.html && !r.shut.item && r.shut.hurt === 2 && r.shut.vic === 2 && r.shut.left === 2 &&
      r.valve.out === r.valve.n && !r.valve.hurt && r.valve.ok && /擊破車窗/.test(r.cab.no) && r.cab.st === 'glass' && /派一組到/.test(r.cab.how) && r.all.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 8 }).run(`(() => {${HEAD}
    const mk2 = (inn) => { for (let i = 0; i < 60; i++) { const inc = mk('officefire'), B = arrive(inc); if (B.gasx && (inn === undefined || !!B.gasx.inn === inn)) { B.sop = 0; B.played = 1; return [inc, B, B.gasx, tacCel(B, B.gasx.f, B.gasx.c)]; } } };
    const miss = []; for (let i = 0; i < 20; i++) { const inc = mk('officefire'); inc.rev = 1; tacInit(inc); if (!inc.tac.gasx) miss.push(i); }
    const ok = (() => { const [inc, B, G, x] = mk2(false), o = { k: tacK(B, G.f, G.c), early: tacGasxGo(inc, B), v0: x.vic };
      tacGasxStep(inc, B, 4); x.h = 0.45; o.how = tacGasxHow(B).how; o.html = /data-tgasx/.test(tacStructHTML(inc, B, false)); tacGasxGo(inc, B); tacGasxStep(inc, B, 9); return { ...o, st: G.st, h: x.h }; })();
    const big = (() => { const [inc, B, G, x] = mk2(false); tacGasxStep(inc, B, 4); x.h = 0.9; const how = tacGasxHow(B); tacGasxGo(inc, B); tacGasxStep(inc, B, 9); return { how, h: x.h }; })();
    const hurt = (() => { const [inc, B, G, x] = mk2(true); TAC.open = true; TAC.id = inc.id; tacGasxStep(inc, B, 4); const o = { rep: x.rep, dec: B.dec && B.dec.id, how: tacGasxHow(B).how }, r0 = S.rep; tacGasxGo(inc, B); tacGasxStep(inc, B, 9); return { ...o, vh: x.vh, why: x.why, lost: r0 - S.rep }; })();
    TAC.open = false;
    const i2 = mk('officefire'); arrive(i2);
    return { miss, ok, big, hurt, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('324. 機房氣體滅火：主管確認前不能按；火小會熄、火大只壓小；裡面有人時先提醒，硬放人會倒下；能結案',
    !r.miss.length && r.ok.k === 'srvroom' && /確認/.test(r.ok.early) && !r.ok.v0 && /放出氣體滅火/.test(r.ok.how) && r.ok.html && r.ok.st === 'done' && r.ok.h === 0 &&
      r.big.how === null && r.big.h === 0.45 && r.hurt.rep === 1 && r.hurt.dec === 'gasx' && /先不要放/.test(r.hurt.how) && r.hurt.vh < 0.45 && r.hurt.why === 'hurt' && r.hurt.lost > 0 && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 9 }).run(`(() => {${HEAD}
    const bad = [];
    for (let i = 0; i < 20; i++) { const inc = mk('ductfire'); inc.rev = 1; tacInit(inc); const B = inc.tac;
      if (!B.duct || B.of !== B.bf || B.oc !== B.duct.c || tacK(B, B.of, B.oc) !== 'kitchen') bad.push(i); }
    const go = (off) => { const inc = mk('ductfire'), B = arrive(inc), D = B.duct; B.sop = 0; B.played = 1; D.lv = 0; D.w = 0;
      const o = { how: tacDuctHow(B).how, html: /data-tduct/.test(tacStructHTML(inc, B, false)), item: tacDuctItems(B)[0].ok };
      for (const q of B.sq) q.f = -1;
      if (off) tacDuctOff(inc, B);
      for (let i = 0; i < 40; i++) tacDuctStep(inc, B, 1);
      return { ...o, lv: D.lv, st: D.st, inc, B, D }; };
    const a = go(0), b = go(1), q = b.B.sq[0]; if (q) { q.ty = 'pump'; q.down = 0; q.f = b.B.F - 1; q.c = b.D.c; }
    tacDuctStep(b.inc, b.B, 1); if (q) q.f = -1; for (let i = 0; i < 9; i++) tacDuctStep(b.inc, b.B, 1);
    const i2 = mk('ductfire'); arrive(i2);
    return { bad, how: a.how, html: a.html, item: a.item, on: a.lv, off: b.lv, st: b.st, out: b.D.st, ready: tacDuctItems(b.B)[0].ok, t: run(i2, 900), closed: !S.inc.includes(i2) };
  })()`);
  check('325. 餐廳油煙管：從一樓廚房起火往樓上跑，關排油煙機後慢很多，小組到頂樓灌水才熄；能結案',
    !r.bad.length && /關排油煙機/.test(r.how) && r.html && !r.item && r.on > r.off * 1.8 && r.st === 'off' && r.out === 'out' && r.ready && r.closed, r); // prettier-ignore
}
