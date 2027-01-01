// 2027-01-02 夜間打磨第二輪：到不了的樓層、救護組原地重複、戶外沒有天花板
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const LOG = [];
  const r0 = radio;
  radio = function (i, cs, s) { const n = i.log.length; const v = r0.apply(this, arguments); for (const e of i.log.slice(n)) LOG.push(e.cs + '：' + e.s); return v; };
  const arrive = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return [inc, inc.tac]; };
  const play = (inc, n = 48000) => { for (let t = 0; t < n && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } };
  const most = () => { const c = {}; for (const s of LOG) c[s] = (c[s] || 0) + 1; return Math.max(0, ...Object.values(c)); };`;

{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const [inc] = arrive('lonewolf');
    LOG.length = 0;
    play(inc);
    return { closed: !S.inc.includes(inc), most: most(), on: LOG.filter((s) => s.includes('續行初期搜索')).length };
  })()`);
  check('544. 樓梯被路障擋住時，搜索小組不會在原地一直報「往下一層續行」', r.closed && r.most < 10 && r.on < 10, r);
}
{
  const r = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
    const out = {};
    for (const k of ['machine', 'stuck']) {
      const [inc] = arrive(k);
      LOG.length = 0;
      play(inc);
      out[k] = { closed: !S.inc.includes(inc), most: most() };
    }
    return out;
  })()`);
  check('545. 機械夾傷與受困：救護組留在受困者身邊，不會重複前往', Object.values(r).every((x) => x.closed && x.most < 6), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('rtc');
    LOG.length = 0;
    const q = B.sq[0];
    for (let i = 0; i < 60; i++) tacEnterDebris(inc, B, q, { farCel: { f: 0, c: 0, char: 1, h: 1 } });
    return { out: B.out, hit: LOG.filter((s) => s.includes('天花板')).length };
  })()`);
  check('546. 戶外現場不會有天花板掉落物砸中人員', r.out && !r.hit, r);
}
