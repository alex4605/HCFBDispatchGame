// 試玩檢查找到的問題：塌樓後地下室出不來、塌樓後洩漏止不住、集結區的車沒歸隊、沒有救助組時瓦礫下的人；以及名稱檢查本身
'use strict';
const { check, createAppSandbox } = require('./harness.js');
const { checkNames } = require('../../scripts/check-names.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const mk = (k, ok = () => true) => { let inc; for (let i = 0; i < 400 && !(inc && inc.k === k && ok(inc)); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (k, ok) => { for (let i = 0; i < 40; i++) { const inc = mk(k); sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); if (!ok || ok(inc.tac)) return [inc, inc.tac]; } };
  const said = (inc, re) => inc.log.filter((l) => re.test(l.s)).length;`;

{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('fact', (b) => { if (b.bf !== 1) return false; b.cz = new Set([1]); const n = tacPath(b, 0, b.L.N.find((m) => m.ty === 'stair').c, -1, 0, null).length; b.cz = undefined; return !n; }), o = {};
    const q = B.sq[0], st = B.L.N.find((n) => n.ty === 'stair').c;
    B.cz = new Set([1]);
    Object.assign(q, { ty: 'pump', f: 0, c: st, tf: -1, tc: 0, task: 'exit', air: 1, line: 0, hoseTrail: null, mt: 0 });
    o.blocked = tacPath(B, 0, st, -1, 0, null).length;
    o.way = tacNext(B, q);
    o.same = B.cz.has(1);
    tacNext(B, q);
    o.say = said(inc, /樓梯間還有縫/);
    let n = 0;
    while (q.f >= 0 && n++ < 1200) tacSquad(inc, B, q, 0.05, 1);
    o.out = q.f;
    return o;
  })()`);
  check('590. 一樓塌了，地下室的小組沿樓梯間撤得出來', r.blocked === 0 && r.way && r.same && r.say === 1 && r.out === -1, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('chemfire', (b) => b.leak && b.leak.on), o = {};
    B.cz = new Set([B.leak.f]);
    tacLeakBuried(inc, B, 90);
    o.hot = B.leak.on;
    B.sOk = 1;
    tacLeakBuried(inc, B, 30);
    o.wait = B.leak.on;
    tacLeakBuried(inc, B, 40);
    o.off = B.leak.on;
    o.say = [said(inc, /壓在瓦礫下面/), said(inc, /從外面關掉了/)];
    return o;
  })()`);
  check('591. 洩漏點被塌掉的樓層壓住：安全官看過後由廠方從外面關斷', r.hot === 1 && r.wait === 1 && r.off === 0 && r.say.join() === '1,1', r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const inc = mk('collapse');
    sendLv(inc, 2);
    for (let n = 0; !inc.rev && n < 20000; n++) step(0.05);
    const us = S.units.filter((u) => u.inc === inc.id && u.st === 'work');
    inc.hist = inc.hist || {};
    us[0].tsec = -1;
    reindex();
    const hidden = !onScene(inc).includes(us[0]);
    delete inc.hist.med;
    release(inc, 0);
    return { hidden, left: S.units.filter((u) => u.inc === inc.id).length };
  })()`);
  check('592. 結案時還在集結區的車也會歸隊', r.hidden && r.left === 0, r);
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {${HEAD}
    const [, B] = arrive('sinkhole'), x = B.cells.find((c) => c.rub), o = {};
    for (const q of B.sq) if (q.ty === 'resc' || q.usar) q.down = 1;
    Object.assign(x, { sl: 2, s2: 0, hid: 1, hidW: 0, loc: 0 });
    B.t0 = S.t - 60;
    o.early = tacRubbleBack(B, x);
    B.t0 = S.t - 300;
    o.late = tacRubbleBack(B, x) && x.sl === 1;
    return o;
  })()`);
  check('593. 一直沒有救助組：等四分鐘後改由一般小組找瓦礫下的人', !r.early && r.late, r);
}
{
  const out = checkNames(
    [
      [
        'a.js',
        "const KIND = { mfire: { lv: 1 } };\nfunction used(inc) { return inc.k === 'mfier' || inc.k === 'mfire'; }",
      ],
      [
        'b.js',
        'function dead() { const u = { speed: 1 };\n u.ghost = 2; return u.sped + u.speed + KIND.mfire.lv; }\nused({});',
      ],
    ],
    new Set(),
    new Set(),
    new Set(),
  ).bad.map((b) => b[1] + ' ' + b[0]);
  check('594. 名稱檢查抓得到打錯的欄位、沒人讀的欄位、沒人用的函式、不存在的案類', out.sort().join() === 'a.js:2 k,a.js:2 mfier,b.js:1 dead,b.js:2 ghost,b.js:2 sped', out); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 4 }).run(`(() => {
    const keys = [];
    for (const s of [11, 12]) { reset(s); S.seed = s; miniMap(document.createElement('canvas').getContext('2d')); keys.push(MINI.key); }
    return keys;
  })()`);
  check('595. 換一座城市，右下角小地圖會重畫', r[0] !== r[1], r);
}
