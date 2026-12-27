// 鐵皮鋼構燒久塌屋頂（tac-steel.js）、坍塌後的外圍射水與倒塌的俯視圖（tac-draw-rubble.js）
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `const go = (k) => {
    let inc = null;
    for (let i = 0; i < 80 && !(inc && inc.k === k); i++) { S.inc.length = 0; inc = spawn({ k }); }
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacInit(inc);
    inc.pm.stab = '中';
    return inc;
  };
  // 整棟房間都在猛燒，過幾秒（模擬秒）會塌；沒塌回傳 0
  const burn = (inc, max, wet) => {
    const B = inc.tac;
    for (let t = 0; t < max; t += 0.5) {
      for (const x of B.cells) if (x.ty === 'room' && x.f >= B.bf) { x.h = 0.9; x.wet = wet ? 1 : 0; }
      if (B.sw2) B.sw2T = 99;
      tacStruct(inc, B, 0.5);
      if (B.cz) return t;
    }
    return 0;
  };`;

const a = createAppSandbox({ seed: 6 }).run(`(() => {
  ${START}
  const o = {};
  // 四種鐵皮建物都算鋼構，水泥住宅不算
  o.kinds = ['tinfire', 'farmfire', 'fact', 'warehouse'].every((k) => go(k).tac.steel === 1) && !go('mfire').tac.steel;
  // 同樣整棟猛燒：鐵皮約 100 模擬秒塌，水泥住宅還沒事
  const t = burn(go('warehouse'), 400), rc = go('mfire');
  o.fast = t > 80 && t < 130;
  o.rc = burn(rc, 130) === 0 && !rc.tac.sw1;
  // 有射水就慢得多；耐燒程度低的更快
  o.wet = burn(go('warehouse'), 300, 1) > t * 2 || !burn(go('warehouse'), t * 2, 1);
  const low = go('warehouse'); low.pm.stab = '低';
  o.low = burn(low, 400) < t;
  return o;
})()`);
check(
  '416. 鐵皮鋼構燒久塌屋頂：比水泥建物快得多，射水能拖慢，耐燒程度有影響',
  Object.values(a).every((v) => v === true),
  a,
);

const b = createAppSandbox({ seed: 6 }).run(`(() => {
  ${START}
  const o = {}, inc = go('warehouse'), B = inc.tac, x = B.cells.find((y) => y.ty === 'room' && y.f === B.bf);
  let q = null;
  for (let i = 0; i < 2000 && !(q = B.sq.find((y) => y.ty === 'pump')); i++) step(0.05);
  B.dmg = 0;
  // 先警告兩次才塌；有一組正要進去、一組在裡面
  const text = () => B.ev.map((e) => JSON.stringify(e)).join();
  Object.assign(q, { f: -1, task: 'attack', tf: x.f, tc: x.c, tmv: 0 });
  burn(inc, 90);
  o.warn = !!B.sw1 && !!B.sw2 && !B.cz && text().includes('鐵皮屋頂開始變形');
  o.deny = !!tacCan(B, q, 'attack', x.f, x.c);
  o.out = !tacCanStruct(B, q, 'sky', x.f) && !tacCanStruct(B, q, 'trans', x.f);
  const up = B.rfCells[x.c]; up.h = 0.6; B.rf = { h: 0.6 };
  burn(inc, 200);
  o.roof = up.h === 0 && up.fu === 0 && B.rf.h === 0;
  o.fall = !!B.cz && B.cz.has(B.bf) && text().includes('鐵皮屋頂坍塌');
  // 正要進去的停下來，裡面每一間都能從外面打；「下一步」不再叫人進去
  o.stop = q.task !== 'attack';
  o.open = tacSkyOpen(B, x.c);
  o.next = tacHowDefend(B, x).includes('不要再派人進去');
  // 塌開之後隔壁烤得更兇
  const near = (cz) => {
    const k = B.cz, z = B.cells.find((y) => y.ty === 'room' && y.f === B.bf && B.L.N[y.c].edge.length), s = B.L.N[z.c].edge[0], sd = B.sd[s];
    for (const y of B.cells) y.h = 0;
    Object.assign(z, { h: 0.9, v: 0 });
    B.cz = cz ? k : null; B.sd[s] = { road: 0, nm: '鄰棟' }; B.exp[s] = 0;
    tacExpo(inc, B, 1);
    const r = B.exp[s];
    B.cz = k; B.sd[s] = sd; delete B.exp[s];
    return r;
  };
  o.expo = near(1) > near(0) * 2.5;
  o.side = tacStructHTML(inc, B, false).includes('鐵皮鋼構');
  // 火小了就不會再塌
  const c2 = go('warehouse'), C = c2.tac;
  C.dmg = 0.99; C.sw1 = C.sw2 = 1; C.sw2T = 99;
  for (const y of C.cells) y.h = 0.2;
  for (let i = 0; i < 100; i++) tacStruct(c2, C, 0.5);
  o.cool = !C.cz;
  return o;
})()`);
check(
  '417. 鐵皮屋頂坍塌：先警告再塌，正要入室的停下來，改從屋外射水；火壓下來就不會塌',
  Object.values(b).every((v) => v === true),
  b,
);
