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
  check('574. 樓梯被路障擋住時，搜索小組不會在原地一直報「往下一層續行」', r.closed && r.most < 10 && r.on < 10, r);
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
  check('575. 機械夾傷與受困：救護組留在受困者身邊，不會重複前往', Object.values(r).every((x) => x.closed && x.most < 6), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('rtc');
    LOG.length = 0;
    const q = B.sq[0];
    for (let i = 0; i < 60; i++) tacEnterDebris(inc, B, q, { farCel: { f: 0, c: 0, char: 1, h: 1 } });
    return { out: B.out, hit: LOG.filter((s) => s.includes('天花板')).length };
  })()`);
  check('576. 戶外現場不會有天花板掉落物砸中人員', r.out && !r.hit, r);
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const [inc] = arrive('mci');
    if (!inc.hist) tacHistDeclare(inc, true);
    LOG.length = 0;
    play(inc);
    return { closed: !S.inc.includes(inc), ask: LOG.filter((s) => s.includes('醫療站') && s.includes('增派救護車')).length, died: LOG.filter((s) => s.includes('待送期間不治')).length };
  })()`);
  check('577. 歷史性案件：醫療站沒有救護車時會請求增派，傷患都送走、案件結案', r.closed && r.ask > 0 && !r.died, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 21 }).run(`(() => {${HEAD}
    const [inc] = arrive('derail');
    if (!inc.hist) tacHistDeclare(inc, true);
    const Bs = tacHistBoards(inc);
    play(inc);
    return { closed: !S.inc.includes(inc), sum: Bs.map((B) => [B.vtot, B.resc + B.lost]) };
  })()`);
  check('578. 歷史性案件：救護組還在場內帶人時不把車開走，受困人數等於救出加罹難', r.closed && r.sum.every(([a, b]) => a === b), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 11 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('officefire');
    LOG.length = 0;
    play(inc);
    const i = LOG.findIndex((s) => s.includes('任務目標達成'));
    return { i, after: LOG.slice(i).filter((s) => /續行|爆管|隨手關門/.test(s)), gap: [tacSayGap(B, 'x', 9), tacSayGap(B, 'x', 9)] };
  })()`);
  check('579. 收尾之後小組不再回去搜索、不再爆管；同一句話隔一段時間才再說', r.i > 0 && !r.after.length && r.gap[0] && !r.gap[1], r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('mfire');
    const q = B.sq.find((y) => y.ty === 'pump');
    const o = { ...q, u: 'z', task: 'attack' };
    B.bf = B.bf || 0;
    const x = B.cells.find((y) => y.f === B.bf && y.ty === 'room' && B.L.N[y.c].win && y.f + 1 < B.F);
    Object.assign(x, { h: 0.9, v: 1 });
    const up = tacCel(B, x.f + 1, x.c);
    Object.assign(up, { h: 0, fu: 1, ae: 0.5 });
    Object.assign(o, { f: x.f, c: x.c, tf: x.f, tc: x.c });
    Object.assign(q, { f: up.f, c: up.c, task: 'idle', line: 1 });
    B.sq = [q, o];
    LOG.length = 0;
    const ok = [1, 2, 3].map(() => ((q.task = 'idle'), tacAiAbove({ inc, B, burning: [x], spare: 1, entryOK: 1 }, q)));
    return { ok, task: q.task, at: q.tf === up.f && q.tc === up.c, said: LOG.length };
  })()`);
  check('580. 守在起火層上方窗口的小組留在原地，不每隔一兩秒重新下令一次', r.ok.every(Boolean) && r.task === 'hold' && r.at && !r.said, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('height');
    const x = B.cells.find((y) => y.ledge && y.vic > 0);
    for (let n = 0; !B.sq.some((q) => q.ty === 'resc') && n < 6000; n++) step(0.05);
    const q = B.sq.find((y) => y.ty === 'resc');
    q.task = 'rit';
    q.pc = 0;
    B.sq = [q];
    LOG.length = 0;
    tacMajorAI(inc, B, [], () => {});
    const task = q.task;
    x.pin = 1;
    x.pT = 99;
    const p = { ...q, u: 'z', ty: 'med', task: 'idle' };
    B.sq.push(p);
    tacRescAI(inc, B, [p], () => {});
    return { led: !!x, task, said: LOG.some((s) => s.includes('改執行繩索救援')), care: p.task };
  })()`);
  check('581. 懸在外牆的人：會繩索救援的只剩 RIT 那組時改去救人，不派人到室內醫療處置', r.led && r.task === 'rope' && r.said && r.care === 'idle', r); // prettier-ignore
}
