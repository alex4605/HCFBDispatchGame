// 垃圾車火警、垃圾掩埋場火警（戰術）與日常救護案類
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9;
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const run = (inc, cap, stop) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc) && !(stop && stop()); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const ks = ['jelly', 'wildfood', 'dialysis', 'alcgel', 'farmspray', 'eyechem', 'firewalk', 'roadrace', 'hotspring', 'gyminj', 'busfall', 'daycare', 'mealvol', 'mahjong', 'chiroinj', 'blooddon', 'examsick', 'hairdye', 'dental', 'pilgrim'], bad = [];
    for (const k of ks) {
      if (!KIND[k].dlgm.every((l) => MED[l[2]] && (MED[l[2]].hr === 0 || EMS_MED_TAGS[MED[l[2]].imp]))) bad.push(k + '：主訴');
      if (!PHX[k] || !(KIND_W[k] > 0)) bad.push(k + '：階段或頻率');
      const inc = mk(k);
      auto(inc); reindex();
      if (!S.units.some((u) => u.inc === inc.id && isAmb(u))) bad.push(k + '：沒有派救護車');
      if (S.units.some((u) => u.inc === inc.id && u.code === '41')) bad.push(k + '：帶了指揮車');
      let n = 0; for (; S.inc.includes(inc) && n < 60000; n++) { step(0.05); if (inc.req && n % 20 === 0) answer(inc, true, false); }
      if (S.inc.includes(inc)) bad.push(k + '：沒有結案');
    }
    return { bad, sea: mk('jelly').z, farm: mk('farmspray').z, night: kindHourX('jelly', 1) };
  })()`);
  check('300. 日常救護案類：主訴、階段、頻率齊全，派救護車、不帶指揮車，都能結案', !r.bad.length && r.sea === 'water' && r.farm === 'rural' && r.night === 0, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    const inc = mk('garbtruck'), B = arrive(inc), G = B.garb, x = tacCel(B, 0, G.c);
    run(inc, 5); B.sop = 0; B.played = 1;
    for (let i = 0; i < 1200; i++) { x.h = Math.max(0, x.h - 0.02); tacGarbStep(inc, B, 0.05); }
    const o = { floor: x.h, st: G.st, how: tacGarbHow(B).how, html: tacGarbHTML(inc, B) };
    tacCel(B, 0, B.L.N.find((n) => n.kind === 'cab').c).h = 0.6;
    o.no = tacGarbGo(inc, B, 'dump');
    tacCel(B, 0, B.L.N.find((n) => n.kind === 'cab').c).h = 0;
    o.go = tacGarbGo(inc, B, 'dump');
    for (let i = 0; i < 260; i++) tacGarbStep(inc, B, 0.05);
    o.after = G.st; o.pile = tacCel(B, 0, G.to).h; o.deep = x.deep;
    o.lane = B.L.N[G.to].ty;
    o.item = tacCloseItems(inc, B).some((i) => i.tx === '路面有垃圾');
    B.sop = 1; B.played = 0;
    o.t = run(inc, 400); o.closed = !S.inc.includes(inc); o.clean = G.clean;
    return o;
  })()`);
  check('301. 垃圾車：車斗關著時火壓不熄，下一步講得出按鈕；車頭在燒不能卸；卸完打得熄、路面清好才結案',
    r.floor >= 0.2 && r.st === 'shut' && /卸在路上/.test(r.how) && /data-tgarb="dump"/.test(r.html) && /車頭/.test(r.no) && r.go === '' && r.after === 'open' && r.pile > 0.4 && !r.deep && r.lane === 'hall' && r.item && r.closed && r.clean === 2, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const inc = mk('garbtruck'), B = arrive(inc), G = B.garb;
    run(inc, 200, () => G.tip);
    tacGarbGo(inc, B, 'flood');
    const t = G.t; tacGarbStep(inc, Object.assign(Object.create(B), { sq: [] }), 5);
    const o = { idle: G.t === t };
    o.t = run(inc, 500); o.closed = !S.inc.includes(inc); o.st = G.st; o.pile = !!G.pile;
    return o;
  })()`);
  check('302. 垃圾車改從投入口灌水：沒有水線不會進行；灌完能結案，路面不用清', r.idle && r.closed && r.st === 'open' && !r.pile, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const inc = mk('landfill'), B = arrive(inc), E = B.fill, o = { z: inc.z, kinds: [...new Set(B.L.N.map((n) => n.kind || n.ty))] };
    o.still = B.L.N.filter((n) => /^(soil|leach|gcov)$/.test(n.kind)).every((n) => tacCel(B, 0, n.c).fu === 0);
    tacFillSet(inc, B, 'cover');
    run(inc, 120, () => B.cells.some((x) => x.cov));
    const c = B.cells.find((x) => x.cov);
    o.cov = c && c.fu < 0.1; o.soil = E.soil;
    tacFillSet(inc, B, 'dig');
    run(inc, 200, () => B.cells.some((x) => x.dug));
    const d = B.cells.find((x) => x.dug);
    o.dug = d && !d.deep; o.fast = d && tacOvhT(B, d) < tacOvhT(B, { big: 1 }) / 2;
    o.t = run(inc, 600); o.closed = !S.inc.includes(inc);
    return o;
  })()`);
  check('303. 掩埋場：只在鄉間；土與水不會燒；覆土擋得住、翻堆後殘火處理快；能結案', r.z === 'rural' && r.still && r.cov && r.soil < 3 && r.dug && r.fast && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const out = {};
    for (let i = 0; i < 400 && !(out.rent && out.shrine); i++) {
      const inc = spawn({ k: 'rooffire' });
      if (!inc || inc.k !== 'rooffire') continue;
      inc.rev = 1; tacInit(inc);
      const B = inc.tac, k = B.radd.k, top = B.F - 1;
      if (out[k]) continue;
      out[k] = {
        inc, at: B.of === top, one: B.cells.filter((x) => x.h > 0.4).every((x) => x.f === top),
        nmTop: tacK(B, top, B.oc), names: B.L.N.filter((n) => n.ty === 'room' && !n.court).map((n) => tacK(B, top, n.c)),
        merged: Object.keys(B.L.opF || {}).map(Number), top, intro: tacBriefHTML(inc, B).includes(B.radd.nm.split('・')[1] || B.radd.nm),
      };
    }
    const f = (o) => { const inc = o.inc; S.inc = [inc]; inc.rev = 0; delete inc.tac; arrive(inc); o.t = run(inc, 700); o.closed = !S.inc.includes(inc); delete o.inc; return o; };
    return { rent: f(out.rent), shrine: f(out.shrine) };
  })()`);
  check('304. 頂樓加蓋：起火在頂樓；出租套房只有頂樓隔成小間、下面打通，神明廳在頂樓；都能結案',
    r.rent.at && r.shrine.at && r.rent.one && r.rent.merged.length && !r.rent.merged.includes(r.rent.top) && r.rent.names.every((k) => k === 'bed') && r.shrine.nmTop === 'shrine' && r.rent.closed && r.shrine.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    const inc = mk('rooffire'), B = arrive(inc), h = B.cells.find((x) => x.f === B.of && x.ty === 'hall');
    B.sop = 0; B.played = 1;
    for (const x of B.cells) { x.vic = 0; x.rep = 0; x.h = 0; x.s = 0; x.fu = 0; x.emb = 0; if (x.ty === 'room') { x.sl = 1; x.srch = 1; } }
    B.civs = []; h.vic = 1; h.vh = 1; h.srch = 0; h.call = 0; B.vtot = 1; B.saved = 0; B.dead = 0;
    const o = { how: tacCloseItems(inc, B).find((i) => /^待救/.test(i.tx)).how }, q = B.sq.find((x) => x.ty === 'pump' || x.ty === 'resc');
    q.f = h.f; q.c = h.c; tacEnterHall(inc, B, q);
    o.seen = h.srch; o.list = tacFocusList(B).some((l) => l.f === h.f && l.c === h.c);
    return o;
  })()`);
  check('305. 有人停在走道上：房間都看過時下一步會說去走道找；小組經過就會發現', /走道/.test(r.how) && r.seen === 1 && r.list, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    const inc = mk('ktvfire'), B = arrive(inc), o = { lobby: B.cells.some((x) => x.f === B.bf && tacK(B, x.f, x.c) === 'lobby') };
    B.sop = 0; B.played = 1; B.ktv.on = 1;
    const x = B.cells.find((y) => y.f !== B.of && y.ty === 'room' && tacK(B, y.f, y.c) === 'ktv');
    x.vic = 2; x.why = 'song'; x.vgo = 0; x.s = 0; x.h = 0; x.srch = 0; B.vtot += 2;
    o.how = tacCloseItems(inc, B)[0].how; o.html = /data-tktv/.test(tacStructHTML(inc, B, false));
    S.t += 10; tacSelfVics(inc, B); o.stay = x.vic === 2 && x.why === 'song';
    tacKtvCut(inc, B); tacKtvStep(inc, B, 30);
    o.off = B.ktv.on === 0; o.wake = !x.why && x.vgo > 0;
    S.t += 15; tacSelfVics(inc, B); o.left = x.vic;
    B.sop = 1; B.played = 0; o.t = run(inc, 700); o.closed = !S.inc.includes(inc);
    return o;
  })()`);
  check('306. KTV：音樂開著時包廂裡的人不會自己走；下一步指到「關掉音響」，關掉後才往外走；能結案', r.lobby && /關掉音響/.test(r.how) && r.html && r.stay && r.off && r.wake && r.left < 2 && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    const go = (pre) => {
      const inc = mk('templefire'), B = arrive(inc), I = B.idol, x = tacCel(B, I.f, I.c), o = { k: tacK(B, I.f, I.c), v0: B.vtot };
      B.sop = 0; B.played = 1; x.h = 0; I.heat = 0; I.end = undefined; I.st = 'in'; I.w = 0;
      pre(inc, B, I, x, o);
      return o;
    };
    return {
      run: go((inc, B, I, x, o) => { tacIdolStep(inc, B, 50); B.dec = null; tacIdolStep(inc, B, 1); o.v1 = B.vtot; o.rep = x.rep; }),
      hold: go((inc, B, I, x, o) => { tacIdolSet(inc, B, 'hold'); tacIdolStep(inc, B, 60); o.v1 = B.vtot; o.end = I.end; }),
      esc: go((inc, B, I, x, o) => { tacIdolSet(inc, B, 'esc'); const q = B.sq[0]; q.f = I.f; q.c = I.c; tacIdolStep(inc, B, 10); o.v1 = B.vtot; o.end = I.end; }),
      lost: go((inc, B, I, x, o) => { tacIdolSet(inc, B, 'hold'); x.h = 1; tacIdolStep(inc, B, 90); o.end = I.end; }),
      all: go((inc, B, I, x, o) => { B.sop = 1; B.played = 0; o.t = run(inc, 700); o.closed = !S.inc.includes(inc); }),
    };
  })()`);
  check('307. 宮廟：沒人管會有信徒衝進正殿；拉封鎖線不會；派小組請得出神尊；燒太久保不住；能結案',
    r.run.k === 'mainhall' && r.run.v1 === r.run.v0 + 1 && r.run.rep === 1 && r.hold.v1 === r.hold.v0 && r.esc.end === 'ok' && r.lost.end === 'lost' && r.all.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 6 }).run(`(() => {${HEAD}
    const bad = [];
    for (const k of ['escalator', 'parktower', 'shutter', 'spokefoot', 'farmroll']) {
      if (!PHX[k] || !(KIND_W[k] > 0) || !KIND_HOUR[k]) bad.push(k + '：階段、頻率或時段');
      const inc = mk(k); auto(inc); reindex();
      if (!S.units.some((u) => u.inc === inc.id && isAmb(u))) bad.push(k + '：沒有派救護車');
      if (S.units.some((u) => u.inc === inc.id && u.code === '41')) bad.push(k + '：帶了指揮車');
      let n = 0; for (; S.inc.includes(inc) && n < 60000; n++) { step(0.05); if (inc.req && n % 20 === 0) answer(inc, true, false); }
      if (S.inc.includes(inc)) bad.push(k + '：沒有結案');
    }
    return { bad, farm: mk('farmroll').z };
  })()`);
  check('308. 手扶梯夾傷、停車塔受困、農機翻覆：派得出救護車、不帶指揮車、能結案；農機只在鄉間', !r.bad.length && r.farm === 'rural', r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    let inc, B;
    for (let i = 0; i < 30 && !(B && B.hotel.st === 'no'); i++) { inc = mk('hotelfire'); B = arrive(inc); }
    B.sop = 0; B.played = 1;
    const dks = tacHotelDoors(B), o = { n: dks.length, lk: dks.filter((d) => B.lk.has(d)).length };
    const x = B.cells.find((y) => y.f > B.bf && y.f !== B.of && tacK(B, y.f, y.c) === 'guestrm');
    for (const y of B.cells) y.rep = 0;
    for (const y of B.cells) if (tacK(B, y.f, y.c) === 'guestrm' && y.f > B.bf) { y.vic = 1; y.srch = 0; }
    o.how = tacCloseItems(inc, B)[0].how; o.html = /data-tcard/.test(tacStructHTML(inc, B, false));
    tacHotelAsk(inc, B); o.w = B.hotel.st; tacHotelStep(inc, B, 40);
    o.st = B.hotel.st; o.lk2 = dks.filter((d) => B.lk.has(d)).length;
    const g = B.cells.filter((y) => tacK(B, y.f, y.c) === 'guestrm' && y.f > B.bf);
    o.rep = g.filter((y) => y.rep).length / g.length;
    const i2 = mk('hotelfire'); arrive(i2); o.t = run(i2, 900); o.closed = !S.inc.includes(i2);
    return o;
  })()`);
  check('309. 旅館：客房多半上鎖，下一步指到「拿萬用房卡」；拿到後門都能開、名冊標出多數有人的房間；能結案', r.lk > r.n * 0.6 && /拿萬用房卡/.test(r.how) && r.html && r.w === 'wait' && r.st === 'got' && r.lk2 === 0 && r.rep > 0.6 && r.rep < 1 && r.closed, r); // prettier-ignore
}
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
  check('323. 公車火警：門打不開時陸續有人嗆倒，下一步指到開門閥；門開後乘客自己下車；車頭在燒改擊破車窗；能結案',
    /扳緊急開門閥/.test(r.shut.how) && r.shut.html && !r.shut.item && r.shut.hurt === 2 && r.shut.vic === 2 && r.shut.left === 2 &&
      r.valve.out === r.valve.n && !r.valve.hurt && r.valve.ok && /擊破車窗/.test(r.cab.no) && r.cab.st === 'glass' && /派一組到/.test(r.cab.how) && r.all.closed, r); // prettier-ignore
}
