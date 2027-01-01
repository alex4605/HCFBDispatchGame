// 2027-01-01 試玩修正：道路現場的外觀固定、風向跟著翻面、不走進深水、沒有對象的指令不能下、現場用語
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (k) => { const inc = mk(k); sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return [inc, inc.tac]; };`;

{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [, B] = arrive('pileup'), rd = B.traf.rd, W = B.L.N.filter((n) => n.kind === 'car').map((n) => ({ c: n.c, l: 0, x: 0, h: 2 }));
    const look = () => JSON.stringify([0, 1, 2, 3, 4].map((i) => tacRdCivPick(rd, 0, i).col).concat(W.map((w) => tacRdWreckPose(B, w, W).a)));
    const a = look(), sd = rd.sd; for (let i = 0; i < 100; i++) step(0.05);
    return { same: a === look(), moved: sd !== rd.sd, n: W.length };
  })()`);
  check('497. 道路現場：過幾秒之後，民車的顏色與事故車的角度都不變', r.same && r.moved && r.n > 1, r);
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {
    const B = (fl) => ({ wind: { d: [0.5, 0.7] }, traf: { rd: { fl } } });
    return [tacWindY(B(1)), tacWindY(B(0)), tacWindY({ wind: { d: [0.5, 0.7] } })];
  })()`);
  check('498. 街道火燒車的版面上下翻面時，風向標與煙也跟著翻', r.join() === '-0.7,0.7,0.7', r);
}
{
  const r = createAppSandbox({ seed: 15 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('carsea'), q = B.sq.find((x) => x.ty === 'pump'), car = tacCel(B, 0, B.qcar.c), o = {};
    tacCarSink(B);
    o.sub = car.sub;
    // 岸上其他地方都找過了，只剩水裡：不可以自己走進去
    const dry = B.cells.find((x) => x.ty === 'room' && tacWCanLand(B, x.c));
    for (const x of B.cells) if (tacWCanLand(B, x.c)) x.sl = 1;
    Object.assign(q, { f: 0, c: dry.c, tf: 0, tc: dry.c, task: 'search' });
    tacInSearchNext(inc, B, q, 'search');
    o.wet = q.task === 'search' && !tacWCanLand(B, q.tc);
    // 人被帶走之後，不再算水下失聯
    car.vic = 0;
    step(0.05);
    o.left = car.sub || car.hid;
    return o;
  })()`);
  check('499. 車輛衝落碼頭：搜索不會走進深水；人離開水裡以後不再算待救', r.sub === 1 && !r.wet && !r.left, r);
}
{
  const r = createAppSandbox({ seed: 6 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('holdgas'), q = B.sq[0], o = {};
    o.why = ['deesc', 'assess', 'guide', 'restrain'].map((k) => tacCan(B, q, k, 0, 0));
    Object.assign(q, { task: 'exit', f: 0, nf: -1, mt: 1, off: 0, ready: 1 });
    o.down = [tacDownStair(q), tacDownStair({ ...q, f: 2, nf: 1 }), tacDownStair({ ...q, f: 1, nf: 2 })];
    o.items = tacCloseItems(inc, B).map((x) => x.tx);
    let h = '';
    for (let i = 0; i < 24000 && S.inc.includes(inc); i++) { step(0.05); if (i % 20 === 0) h += tacCloseHTML(inc, B); }
    Object.assign(o, { hatch: h.includes('艙口'), man: h.includes('人孔'), safe: h.includes('氣體安全') });
    return o;
  })()`);
  check('500. 沒有情緒失控的當事人就不能下精神急症指令；走出門口不算下樓', r.why.every(Boolean) && r.down.join() === 'false,true,false', r.why.concat(r.down)); // prettier-ignore
  check('501. 貨艙缺氧：全程不寫「氣體安全」；下一步說艙口，不說人孔', r.hatch && !r.man && !r.safe, [r.hatch, r.man, r.safe]); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 200 }).run(`(() => {${HEAD}
    const [, B] = arrive('hifire'), top = () => tacFireTop(B), a = top();
    // 起火點當作在最低樓層，火已經往上燒到 5 樓
    B.of = B.bf;
    for (const x of B.cells) x.h = x.f === 4 && x.ty === 'room' ? 0.8 : 0;
    const b = top();
    let on = 0;
    for (let i = 0; i < 4000 && !on; i++) { step(0.05); on = B.sq.some((q) => q.task === 'stand') || B.sp.on ? 1 : 0; }
    return { a, b, bf: B.bf, on };
  })()`);
  check('502. 低樓層起火、火往上燒到高樓：SOP 會自己做送水口加壓', r.b === 4 && r.on === 1, r);
}
