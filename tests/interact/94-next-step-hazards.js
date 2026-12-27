// 危險現場的處置：毒化區火點短時間強攻、樓梯間不會一直燒、漏瓦斯先斷電、化學防護衣不能打火、船身太斜不能上船，以及「下一步」的搜索順序
'use strict';
const { check, createAppSandbox } = require('./harness.js');

// mk：前一場的車先收回分隊，免得連開幾場把全市的人用光
const HEAD = `
  S.spawn = 9e9;
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; for (const u of S.units) if (u.inc != null) { crewDown(u); Object.assign(u, { st: 'idle', inc: null, path: [], x: SPOT[u.si].p[0], y: SPOT[u.si].p[1] }); } reindex(); return inc; };
  const arrive = (inc) => { sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const crew = (B, ty) => { for (let n = 0; !B.sq.some((q) => q.ty === ty && !tacIn(q)) && n < 12000; n++) step(0.05); const q = B.sq.find((s) => s.ty === ty && !tacIn(s)); Object.assign(q, { f: -1, task: 'idle', hp: 1, air: 1, fat: 0, rst: 0, down: 0, cont: 0, prev: 0, wd: 0, ppe: 'F' }); return q; };`;

{
  // 毒化工廠：火在污染區裡、屋外射不到、也沒有機器人
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const inc = mk('chemfire'), B = arrive(inc), q = crew(B, 'pump');
    q.hzPush = 1; q.task = 'attack'; q.f = B.of; q.c = B.oc; q.tf = B.of; q.tc = B.oc; q.hp = 0.59;
    const x = tacCel(B, B.of, B.oc); x.cz = 0.9; x.hz = 3; tacHazStep(inc, B, q, 0.05);
    const out = { task: q.task, push: q.hzPush };
    Object.assign(q, { f: -1, task: 'idle', hp: 1, hzPush: 1, prev: 0, cont: 0 }); for (const y of B.cells) y.hz = y.cz = 0; x.h = 0.3; tacOrder(inc, q, 'attack', B.of, B.oc);
    out.manual = q.hzPush;
    let n = 0; const i2 = mk('chemfire'); arrive(i2);
    for (; n < 1200 * 20 && S.inc.includes(i2); n++) { step(0.05); if (i2.req && n % 20 === 0) answer(i2, true, false); }
    return { ...out, t: n / 20, closed: !S.inc.includes(i2) };
  })()`);
  check('338. 毒化工廠：短時間強攻的小組暴露到六成就自己撤出，玩家親自下令不算強攻；整件燒得完、能結案',
    r.task !== 'attack' && r.push === 0 && r.manual === 0 && r.closed, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const inc = mk('mfire'), B = arrive(inc), st = B.cells.find((x) => x.ty === 'stair' && x.f === B.of);
    B.sop = 0; B.sq.length = 0; for (const x of B.cells) { x.h = 0; x.fu = x.ty === 'stair' ? 0 : x.fu; }
    st.h = 0.7; for (let i = 0; i < 30 * 20; i++) tacFire(inc, B, 0.05);
    const a = st.h;
    const c = B.L.N.findIndex((n, i) => i !== st.c && n.nb.includes(st.c));
    st.h = 0; B.gas = c; B.gasF = B.of; B.gasOut = 0; B.gasX = 0; Object.assign(tacCel(B, B.of, c), { h: 0.9, wet: 0 }); tacGas(inc, B);
    return { a, b: st.h, boom: B.gasX, gas: tacCel(B, B.of, c).h };
  })()`);
  check('339. 樓梯間沒有東西可燒：被波及的火一會兒就熄，瓦斯桶爆炸不會把樓梯點著',
    r.a === 0 && r.boom === 1 && r.b === 0, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 6 }).run(`(() => {${HEAD}
    const inc = mk('gas'), B = arrive(inc); B.sop = 0; inc.pow = 0; B.blasted = 0;
    for (const x of B.cells) x.h = 0;
    if (B.leak) B.leak.on = 1;
    const ask = tacGasPow(B), how = tacHowLeak(inc, B).how; inc.pow = 2;
    const after = tacHowLeak(inc, B).how; tacCel(B, B.of, B.oc).h = 0.5;
    const i2 = mk('gas'), B2 = arrive(i2); let n = 0;
    for (; n < 60 * 20 && !i2.pow && S.inc.includes(i2); n++) step(0.05);
    return { ask, how, after, fire: tacGasPow(B), sop: i2.pow, lk: !!B2.leak };
  })()`);
  check('340. 室內漏瓦斯：下一步先叫人通報斷電，斷電後改講止漏，已經著火就不再提；SOP 會自己通報',
    r.ask && /通報斷電/.test(r.how) && !/通報斷電/.test(r.after) && !r.fire && r.sop > 0, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const inc = mk('mfire'), B = arrive(inc), q = crew(B, 'pump'), x = tacCel(B, B.of, B.oc); B.sop = 0; x.h = 0.8; x.hz = 0;
    q.ppe = 'B'; const no = tacRefuse(B, q, 'attack', B.of, B.oc); B.sq = [q]; const how = tacHowFire(inc, B).how;
    q.ppe = 'F'; const ok = tacRefuse(B, q, 'attack', B.of, B.oc);
    // 搜索順序：先起火層，再上一層、下一層；民眾說有人的樓層最優先
    for (const y of B.cells) y.sl = 0;
    B.hint = -1; const seq = [], fl = new Set(); let y;
    while ((y = tacFirstUn(B))) { if (!fl.has(y.f)) { fl.add(y.f); seq.push(y.f - B.of); } y.sl = 1; }
    for (const z of B.cells) z.sl = 0; const far = B.of ? 0 : B.F - 1; B.hint = far;
    return { no, how, ok, seq, up: B.of < B.F - 1, hint: tacFirstUn(B).f === far };
  })()`);
  check('341. 穿化學防護衣不能進去滅火，下一步會說先換消防衣；搜索從起火層開始，再上一層',
    /不耐火/.test(r.no) && /「消防衣」/.test(r.how) && !/不耐火/.test(r.ok) && r.seq[0] === 0 && (!r.up || r.seq[1] === 1) && r.hint, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 8 }).run(`(() => {${HEAD}
    const inc = mk('mfire'), B = arrive(inc); B.sop = 0;
    const p = crew(B, 'pump'), q = { ...p, id: 'x9', cs: '測試12' }; B.sq = [p, q];
    const rs = B.cells.filter((x) => x.ty === 'room' && x.f === B.of && x.c !== B.oc);
    for (const x of B.cells) { x.h = 0; x.hz = 0; }
    rs[0].h = 0.6; rs[0].wet = 0;
    const w = tacHowFire2(inc, B); q.rst = p.rst = 1; q.fat = p.fat = 0.8; const tired = tacHowFire2(inc, B);
    return { w, at: w && w.f === rs[0].f && w.c === rs[0].c, cs: p.cs, tired };
  })()`);
  check('342. 另一間也燒大了又有幫浦組閒著：下一步說出派誰去哪裡；小組太累就不叫他去',
    r.at && r.w.how.includes(r.cs) && !r.tired, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 9 }).run(`(() => {${HEAD}
    const inc = mk('ship'), B = arrive(inc), sh = B.ship; if (!sh) return { none: 1 };
    const seen = []; for (const y of [0, 1]) { sh.pump.fd = y; sh.wt = 0.7; sh.cg.win = 0; if (sh.seal) sh.seal.on = 0; const h = tacShipHow(B); seen.push(h && h.how); }
    return { seen, list: tacShipList(sh) };
  })()`);
  check('343. 船身太斜不能上船：下一步改叫人先抽水，抽水中就說等傾斜回來',
    /架設移動式幫浦/.test(r.seen && r.seen[0]) && /正在抽/.test(r.seen && r.seen[1]), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 10 }).run(`(() => {${HEAD}
    const inc = mk('schoollab'), B = arrive(inc), q = crew(B, 'pump'); B.sop = 0; B.sq = [q]; q.ppe = 'A'; q.tcb = 0;
    if (B.leak) B.leak.on = 0;
    B.st.decon = B.st.decon || { t: S.t }; if (B.chk) { tacCel(B, B.chk.f, B.chk.c).sl = 1; B.chk.pol = 1; }
    for (const x of B.cells) { x.cz = 0.3; x.hz = 1; x.sl = 0; }
    const go = tacHowSuitIn(B); q.ppe = 'F'; const plain = tacHowSuitIn(B);
    // 顧送風機的小組沾到化學品：氣體散掉以後自己關機去除污，不會一直坐在那裡
    Object.assign(q, { task: 'ppv', cont: 1 }); B.ppv = 1; tacHazStep(inc, B, q, 0.05); const still = q.task;
    for (const x of B.cells) x.cz = x.hz = 0;
    tacHazStep(inc, B, q, 0.05);
    return { go, cs: q.cs, plain, still, task: q.task, ppv: B.ppv };
  })()`);
  check('344. 毒氣還沒散但有人穿著防護衣閒著：下一步叫他邊通風邊找人；顧送風機的小組等氣體散掉就去除污',
    r.go && r.go.how.includes(r.cs) && /搜索/.test(r.go.how) && !r.plain && r.still === 'ppv' && r.task === 'decon' && !r.ppv, r); // prettier-ignore
}
