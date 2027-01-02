// 2027-01-02：一次請求多輛救護車、大型工安的化學品外洩、手機道路現場的封路按鈕收成一顆
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const arrive = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return [inc, inc.tac]; };
  const play = (inc, n = 48000) => { for (let t = 0; t < n && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } };`;

{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('pileup');
    const go = () => S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st !== 'idle').length;
    const ask = (n) => {
      for (const u of S.units) if (u.inc === inc.id && isAmb(u)) u.load = 1;
      for (const x of B.cells) x.vic = 0;
      B.pts = Array.from({ length: n }, (_, i) => ({ sev: i ? 'yellow' : 'red', t: S.t }));
      inc.req = null;
      tacAmbReq(inc, B, 1);
      return inc.req;
    };
    const gone = S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st === 'go').reduce((n, u) => n + ambSeats(u), 0);
    const a = ask(gone + 3), n3 = a.n, s = a.s, bf = go();
    answer(inc, true, false);
    const sent = go() - bf, big = ask(40).n;
    return { n3, s, sent, big, one: ask(0).n };
  })()`);
  check('582. 傷患多時一次請求多輛救護車：缺幾輛叫幾輛，一次最多四輛', r.n3 === 3 && /救護車 3 輛/.test(r.s) && r.sent >= 1 && r.sent <= 3 && r.big === 4 && r.one === 1, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const [inc] = arrive('pileup');
    for (const u of S.units) if (isAmb(u) && u.st === 'idle') u.st = 'down';
    const need = inc.need.reduce((n, g) => n + g.n, 0);
    inc.req = { t: 'need', s: '', c: '91', als: 1, n: 4, nA: 2, cs: '救護組' };
    answer(inc, true, false);
    return { add: inc.need.reduce((n, g) => n + g.n, 0) - need, last: inc.log[inc.log.length - 1].s };
  })()`);
  check('583. 全市沒有救護車可派時不會卡住，只記一輛待補派', r.add === 1 && r.last.includes('無車可派'), r);
}
{
  const out = [];
  for (const seed of [12, 18, 21])
    out.push(
      createAppSandbox({ seed }).run(`(() => {${HEAD}
      const [inc, B] = arrive('majorind');
      const src = B.chem && B.leak ? tacK(B, B.leak.f, B.leak.c) : '';
      play(inc);
      return { closed: !S.inc.includes(inc), src, lost: B.lost };
    })()`),
    );
  check('584. 大型工安意外的管線破裂在製程廠房，照程序處理時受困者救得回來', out.every((x) => x.closed && x.src === 'proc' && !x.lost), out); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('pileup');
    const rd = B.traf.rd, ids = () => TAC.rdHits.map((h) => h.id);
    const g = { measureText: (t) => ({ width: t.length * 8 }), fillText() {}, fillRect() {}, strokeRect() {} };
    const G = { sg: 1 }, draw = () => { TAC.rdHits = []; tacRoadBar(g, G, 412, inc, B, rd); return ids(); };
    const w0 = window.innerWidth;
    window.innerWidth = 400;
    TAC.mPane = ''; TAC.rdTplOp = 0;
    const shut = draw();
    TAC.rdTplOp = 1;
    const open = draw();
    window.innerWidth = 1440;
    const desk = draw();
    window.innerWidth = w0;
    return { shut, open, desk };
  })()`);
  const tpl = (L) => L.filter((x) => x.startsWith('tpl:') || x === 'auto').length;
  check('585. 手機道路現場：封路按鈕收成一顆，點開才排出來；桌機照舊', r.shut.includes('tplop') && !tpl(r.shut) && !r.shut.includes('open1') && tpl(r.open) >= 4 && r.open.includes('open1') && tpl(r.desk) >= 4 && !r.desk.includes('tplop'), r); // prettier-ignore
}
