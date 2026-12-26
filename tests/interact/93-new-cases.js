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
