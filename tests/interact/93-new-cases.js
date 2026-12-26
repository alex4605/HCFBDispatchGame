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
    const ks = ['jelly', 'wildfood', 'dialysis', 'alcgel', 'farmspray', 'eyechem'], bad = [];
    for (const k of ks) {
      if (!KIND[k].dlgm.every((l) => MED[l[2]] && EMS_MED_TAGS[MED[l[2]].imp])) bad.push(k + '：主訴');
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
