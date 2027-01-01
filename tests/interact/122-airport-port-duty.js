// 機場與港區的其他勤務：二選一的一般案件、碼頭與機坪的戰術案件
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9; S.dspawn = 9e9;
  const mk = (k, o) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k, ...o }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;
const PORT = ['crewsick', 'oilspill', 'carsea', 'holdgas', 'dgbox', 'cranehit', 'ferryhit'];

{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const bad = [];
    for (const k of ${JSON.stringify(PORT)}) for (let i = 0; i < 6; i++) { const inc = mk(k);
      if (!shipSeaSide(inc.x, inc.y) || !KIND_SET.quay.has(k) || !TAC_SDV[inc.pm.seaSd]) bad.push(k + ' ' + inc.addr); }
    for (const k of ['turbhurt', 'precaut', 'bombair', 'aprhit']) for (let i = 0; i < 6; i++) { const inc = mk(k); if (zoneOf(inc.x, inc.y) !== 'airport') bad.push(k); }
    const c = mk('crewsick'), o = { far: quayShipOn(c) }; c.pm.ch.m = 'pilot'; c.pm.ch.ok = 1; o.near = quayShipOn(c);
    return { bad, ...o };
  })()`);
  check('453. 港區勤務都在靠海的碼頭、機場勤務都在機場；病人的船進港以後才畫在碼頭邊', !r.bad.length && !r.far && r.near, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 6 }).run(`(() => {${HEAD}
    const o = { bad: [] };
    for (const k in CHOICE) { const inc = mk(k); sendLv(inc, 1); reindex(); auto(inc);
      const pre = chHTML(inc); for (let i = 0; i < 20000 && !inc.pm.ch.on; i++) step(0.05);
      const F = inc.pm.ch; if (pre || (chHTML(inc).match(/data-chm=/g) || []).length !== 2 || ldgWait(inc)) o.bad.push(k + ' 卡片');
      inc.cga = k === 'crewsick' ? CGA_ST.here : inc.cga;
      for (let i = 0; i < 26 * 20 && !F.m; i++) step(0.05); if (F.m !== CHOICE[k].best[F.cue]) o.bad.push(k + ' 預設');
      run(inc, 900); if (S.inc.includes(inc)) o.bad.push(k + ' 沒結案'); }
    const end = (k, m, cue) => { const inc = mk(k), rep = S.rep, x = (S.xq || []).length; S.rep = 80; inc.pm.ch.cue = cue; inc.pm.ch.m = m; chClose(inc); return [S.rep - 80, (S.xq || []).length - x]; };
    o.oil = end('oilspill', 'suck', 1)[0]; o.oilOk = end('oilspill', 'boom', 1)[0]; o.sea = end('crewsick', 'sea', 1)[0]; o.neck = end('turbhurt', 'out', 1)[0];
    o.hot = end('precaut', 'clear', 1)[1]; o.cold = end('precaut', 'clear', 0)[1]; return o;
  })()`);
  check('454. 到場二選一：到場才出現、沒決定就看線索照標準作業、都能結案；選錯有後果，輪子燙還解除戒備會變成煞車過熱案件',
    !r.bad.length && r.oil < 0 && r.oilOk > 0 && r.sea < 0 && r.neck < 0 && r.hot === 1 && r.cold === 0, r); // prettier-ignore
}
for (const ks of [
  ['aprhit', 'carsea', 'holdgas'],
  ['dgbox', 'cranehit', 'ferryhit'],
]) {
  const r = createAppSandbox({ seed: 8 }).run(`(() => {${HEAD}
    const o = {};
    for (const k of ${JSON.stringify(ks)}) { const inc = mk(k), B = arrive(inc), e = []; const a = Object.keys(B.pact).join();
      if (a !== Object.keys(TAC_PACT[k]).join()) e.push('少了要先做的事 ' + a);
      if (k !== 'aprhit') { const road = B.L.N.filter((n) => n.qn === '碼頭道路'), sea = B.L.N.filter((n) => /^(hbo|hold|ship|fdeck)$/.test(n.kind)); if (!road.length || !road.every((n) => n.gy < 0.01) || sea.some((n) => n.gy < 1)) e.push('碼頭道路不在北側'); }
      run(inc, 900); if (S.inc.includes(inc)) e.push('沒結案'); if (B.resc + B.lost !== B.vtot) e.push('人數不合'); if (!tacPactDone(B)) e.push('沒做完'); if (e.length) o[k] = e; }
    return o;
  })()`);
  check((ks[0] === 'aprhit' ? '455' : '456') + '. 沒有人指揮時 SOP 會先做完該做的事再救人、能結案：' + ks.join('、'), !Object.keys(r).length, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 12 }).run(`(() => {${HEAD}
    const by = (k) => { const inc = mk(k), B = arrive(inc); B.sop = 0; B.played = 1; B.sq.forEach((q) => { q.ai = 0; }); return [inc, B]; };
    const o = {}, t = (inc, B, s) => { for (let i = 0; i < s * 10; i++) tacPortStep(inc, B, 0.1); };
    { const [inc, B] = by('cranehit'); o.lock = tacPactCan(B, 'extr'); o.how = tacPactHow(B).how; tacPactDo(inc, B, 'tug'); tacPactDo(inc, B, 'lockc'); t(inc, B, 20); o.free = tacPactCan(B, 'extr'); }
    { const [inc, B] = by('aprhit'), n = B.vtot; t(inc, B, 45); o.jet = B.vtot - n; }
    { const [inc, B] = by('ferryhit'), n = B.vtot; t(inc, B, 80); o.fell = B.vtot - n; }
    { const [inc, B] = by('carsea'), C = B.qcar, x = B.cells[C.c]; Object.assign(C, { sunk: 0, w: 0, t: 30, out: 0 }); x.sub = 0; B.pact.shout.st = 0; tacPactDo(inc, B, 'shout'); t(inc, B, 35); o.out = C.sunk && !x.sub;
      Object.assign(C, { sunk: 0, w: 0, t: 5, out: 0 }); t(inc, B, 6); o.sub = x.sub; }
    { const [, B] = by('holdgas'); o.word = tacShipWords(B, '派一組到人孔做「氣體偵測」'); }
    { const [inc, B] = by('dgbox'); tacPactDo(inc, B, 'list'); t(inc, B, 16); o.list = B.chemK; }
    return o;
  })()`);
  check('457. 玩家指揮：沒斷電鎖軌不能破壞救援；推機氣流、急著下船會再傷人；先喊話的人不會跟著車沉；查艙單就知道品名；貨艙不說人孔',
    /橋式機|貨輪/.test(r.lock || '') && /結構與設施/.test(r.how) && !r.free && r.jet === 1 && r.fell === 2 && r.out && r.sub === 1 && r.list && /艙口/.test(r.word), r); // prettier-ignore
}
