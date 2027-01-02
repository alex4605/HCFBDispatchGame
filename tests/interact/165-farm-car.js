// 車輛跌落農田、魚塭：地點、車上的人一定沒有受傷、要先做的事、成就
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = 9e9; S.dspawn = 9e9;
  const KS = ['fieldcar', 'pondcar'];
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (inc) => { sendLv(inc, 1); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return inc.tac; };
  const run = (inc, cap) => { let t = 0; for (; t < cap * 20 && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } return t / 20; };`;

{
  const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
    const bad = [];
    for (const k of KS) for (let i = 0; i < 12; i++) { const inc = mk(k);
      if (inCity(inc.x, inc.y) || TR[K(inc.x, inc.y)] !== (k === 'pondcar' ? 6 : 5) || !nbRoad(inc.x, inc.y)) bad.push(k + ' ' + inc.addr);
      if (!/沒受傷|沒事|好好的/.test(inc.log.map((l) => l.s).join())) bad.push(k + ' 報案沒說平安'); }
    return { bad, pool: KS.every((k) => POOL.rural[3].includes(k) && !POOL.city[3].includes(k)) };
  })()`);
  check('620. 車輛跌落農田、魚塭只在鄉間路邊的田或魚塭；報案人會說車上的人沒受傷', !r.bad.length && r.pool, r);
}
{
  const r = createAppSandbox({ seed: 8 }).run(`(() => {${HEAD}
    const o = { bad: [], t: {} };
    for (const k of KS) for (let j = 0; j < 3; j++) { const inc = mk(k), B = arrive(inc), n = B.vtot, w0 = S.solved;
      if (n < 3 || n !== B.fcar.n || B.cells.some((x) => x.vic && (x.vh < 1 || x.pin || x.sub))) o.bad.push(k + ' 開場 ' + n);
      if (!/產業道路/.test(B.L.N.filter((m) => m.gy < 0.01).map((m) => m.qn).join())) o.bad.push(k + ' 道路不在北側');
      (o.t[k] = o.t[k] || []).push(run(inc, 900));
      if (S.inc.includes(inc)) o.bad.push(k + ' 沒結案');
      if (B.resc !== n || B.noTx !== n || B.tx || B.lost || B.pts.length || S.solved !== w0 + 1) o.bad.push([k, n, B.resc, B.noTx, B.tx, B.lost, B.pts.length].join()); 
      if (!tacPactDone(B)) o.bad.push(k + ' 沒做完該做的事'); }
    return o;
  })()`);
  check('621. 沒有人指揮時也能結案：司機加乘客三到五人，全部平安、沒有人送醫、沒有人罹難', !r.bad.length, r);
}
{
  const r = createAppSandbox({ seed: 12 }).run(`(() => {${HEAD}
    const by = (k) => { const inc = mk(k), B = arrive(inc); B.sop = 0; B.played = 1; B.sq.forEach((q) => { q.ai = 0; }); B.pact = tacPactNew(k); return [inc, B]; };
    const t = (inc, B, s) => { for (let i = 0; i < s * 10; i++) { tacPortStep(inc, B, 0.1); tacFarmStep(inc, B); } }, o = {};
    { const [inc, B] = by('fieldcar'); o.lock = tacPactCan(B, 'search'); o.how = tacPactHow(B).how; tacPactDo(inc, B, 'hold'); tacPactDo(inc, B, 'plank'); t(inc, B, 10); o.free = tacPactCan(B, 'search'); }
    { const [inc, B] = by('pondcar'), x = B.cells[B.fcar.c]; B.sq = B.sq.filter((q) => q.ty !== 'boat');
      o.pl = tacPactCan(B, 'throw'); tacPactDo(inc, B, 'aer'); t(inc, B, 6); o.pl2 = tacPactCan(B, 'throw'); tacPactDo(inc, B, 'roof'); t(inc, B, 7); o.pf = tacPactCan(B, 'throw');
      o.low = tacWCanLand(B, x.c); o.next = (tacPactHow(B) || {}).how; tacPactDo(inc, B, 'drain'); t(inc, B, 21); o.low2 = tacWCanLand(B, x.c);
      x.vh = 0.3; t(inc, B, 1); o.vh = x.vh; }
    return o;
  })()`);
  check('622. 玩家指揮：沒熄火固定、沒鋪木板不能靠近；水車沒斷電、人還在車裡不能拋繩；放水以後可以走過去；等再久也不會變成傷患',
    /熄火/.test(r.lock || '') && /結構與設施/.test(r.how) && !r.free && /水車/.test(r.pl || '') && /車頂/.test(r.pl2 || '') && !r.pf && !r.low && /放水/.test(r.next || '') && r.low2 && r.vh === 1, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const a = ACH_ALL.find((x) => x.id === 'farmcar'), o = { n: a.n, icon: !!ACH_ART.farmcar };
    mk('rtc'); o.rtc = a.v(); mk('carsea'); o.sea = a.v(); o.got = KS.map((k) => { const inc = mk(k), w = a.v(); inc.rev = 1; const v = a.v(); inc.train = 1; return [w, v, a.v()]; });
    return o;
  })()`);
  check('623. 成就「出事了阿伯!」：首車到場確認是車輛跌落農田、魚塭才解鎖，有人受傷的車禍與訓練不算',
    r.n === '出事了阿伯!' && r.icon && !r.rtc && !r.sea && JSON.stringify(r.got) === '[[0,1,0],[0,1,0]]', r); // prettier-ignore
}
