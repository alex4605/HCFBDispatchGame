// 2027-01-02 隨機操作找到的問題：瓦礫下的人沒人找、水面上的人等不到船、走不到的門、洗版的回報、過期的水源按鈕
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const mk = (k, ok = () => true) => { let inc; for (let i = 0; i < 300 && !(inc && inc.k === k && ok(inc)); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (k) => { const inc = mk(k); sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return [inc, inc.tac]; };
  const said = (inc, re) => inc.log.filter((l) => re.test(l.s)).map((l) => l.s);`;

{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('sinkhole'), x = B.cells.find((c) => c.rub), o = {};
    const set = () => Object.assign(x, { sl: 2, s2: 1, srch: 1, hid: 1, hidW: 1, loc: 0 });
    for (const q of B.sq) if (q.ty === 'resc' || q.usar) q.task = 'rit';
    set();
    B.aiT = 0;
    B.sop = 0;
    B.played = 1;
    tacAI(inc, B, 0.05, {});
    o.back = x.sl === 1 && !x.hidW && tacNeedS2(B) && tacS2Cells(B, B.sq.find((q) => q.ty === 'pump') || B.sq[0]).includes(x);
    // 還有救助組可用：留給生命探測
    const rq = B.sq.find((q) => q.ty === 'resc' || q.usar) || B.sq[0];
    Object.assign(rq, { ty: 'resc', task: 'idle', down: 0 });
    set();
    o.keep = !tacRubbleBack(B, x) && x.sl === 2;
    return o;
  })()`);
  check('560. 瓦礫下還有人、救助組都在當 RIT：退回次級搜索，一般小組找得到', r.back && r.keep, r);
}
{
  const r = createAppSandbox({ seed: 3 }).run(`(() => {${HEAD}
    const inc = mk('shorebody'), u = S.units.find((v) => v.st === 'idle' && v.code === '91');
    send(inc, u);
    for (let n = 0; !inc.rev && n < 20000; n++) step(0.05);
    Object.assign(inc, { cga: undefined });
    inc.pm.float = 1;
    let t = 0;
    for (; S.inc.includes(inc) && t < 12000; t++) step(0.1);
    return { t: t / 10, ask: said(inc, /請派救生艇/).length, fish: said(inc, /漁船過來幫忙/).length };
  })()`);
  check('561. 水邊明顯死亡、人在水面又沒派船：提醒一次，之後由漁船協助，案件會結束', r.t < 1200 && r.ask === 1 && r.fish === 1, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('crowd'), o = {};
    inc.log = [];
    for (let i = 0; i < 9; i++) tacSayMerge(inc, B, 'walk', '檢傷官');
    o.first = said(inc, /可行動民眾/);
    S.t += 20;
    tacSayFlush(inc, B);
    tacSayFlush(inc, B, true);
    o.all = said(inc, /可行動民眾/);
    // 人還在屋外、目標是裡面的門
    const q = B.sq[0];
    Object.assign(q, { f: -1, task: 'force', tf: 0, tc: 0, dside: undefined });
    tacOutForce(inc, B, q, 0.05);
    o.way = [q.task, said(inc, /undefined/).length, said(inc, /沒有路可以走到/).length];
    return o;
  })()`);
  check(
    '562. 連續疏散民眾併成兩句，人數正確',
    r.first.length === 1 && r.all.length === 2 && /8 名/.test(r.all[1]),
    r.all,
  );
  check('563. 走不到裡面的門：說明原因並待命，不會出現 undefined', r.way.join() === 'idle,0,1', r.way);
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const inc = mk('mfire');
    sendLv(inc, 2);
    return wmOp(inc, 's99');
  })()`);
  check('564. 水源部署圖：按到已經不在的水源，提示重選，不會出錯', /再選一次/.test(r), r);
}
