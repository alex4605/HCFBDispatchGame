// 局部倒塌：塌掉的房間上面沒有樓板（tac-floor-void.js），倒塌俯視圖有好幾種（tac-draw-rubble-kinds.js）
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `const go = (min) => {
    for (let i = 0; i < 400; i++) {
      S.inc.length = 0;
      const inc = spawn({ k: 'collapse' });
      if (!inc || inc.k !== 'collapse') continue;
      reindex(); tacInit(inc); inc.rev = 1;
      if (inc.tac.F - inc.tac.bf >= min) return inc;
    }
    return null;
  };`;

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  ${START}
  const o = { rub: true, touch: true, walk: true, order: true, vic: true, stair: true, roof: true };
  for (let i = 0; i < 12; i++) {
    const inc = go(2), B = inc.tac, up = B.bf + 1, all = B.L.N.map((n) => n.c);
    const rooms = B.L.N.filter((n) => n.ty === 'room' && !n.court);
    // 瓦礫只在地面層；塌的房間不超過六成（最少兩間）
    if (B.cells.some((x) => x.rub && x.f !== B.bf) || B.rub.length > Math.max(2, Math.round(rooms.length * 0.6))) o.rub = false;
    // 缺口沒有人、也不必搜索
    if (B.cells.some((x) => tacGone(B, x.f, x.c) && (x.vic || x.hid || x.srch < 1))) o.vic = false;
    for (const c of B.rub) {
      if (!tacGone(B, up, c) || tacGone(B, B.bf, c) || !tacGone(B, B.F, c)) o.touch = false;
      const st = all.find((k) => tacStair(B, k));
      // 二樓與屋頂都走不進缺口，地面層照樣進得去
      if (all.some((k) => tacNb(B, up, k).includes(c)) || tacNb(B, up, c).length) o.walk = false;
      if (B.rfCells && all.some((k) => tacRoofNb(B, k).includes(c))) o.roof = false;
      if (!tacPath(B, B.bf, st, B.bf, c)) o.walk = false;
      const q = { ty: 'resc', f: -1, c: 0, air: 1, hp: 1, task: 'wait', cs: 'x' };
      if (!/樓板已經塌掉/.test(tacCan(B, q, 'search', up, c))) o.order = false;
    }
    if (all.some((k) => tacStair(B, k) && tacGone(B, up, k))) o.stair = false;
  }
  return o;
})()`);
check(
  '425. 局部倒塌：塌掉的房間上面每一層和屋頂都是缺口，走不進去、不能下令，樓梯與地面層不受影響',
  Object.values(a).every((v) => v === true),
  a,
);

const b = createAppSandbox({ seed: 9 }).run(`(() => {
  ${START}
  const o = {}, low = new Set(), high = new Set();
  let same = true;
  for (let i = 0; i < 60; i++) {
    const inc = go(1), B = inc.tac;
    const ks = B.rub.map((c) => tacRubKind(B, c));
    if (ks.join() !== B.rub.map((c) => tacRubKind(B, c)).join()) same = false;
    for (const k of ks) (B.F - B.bf < 2 ? low : high).add(k);
  }
  o.same = same;
  o.high = high.size >= 5;
  // 平房不會一層壓一層，也沒有吊在半空的樓板
  o.low = ![...low].some((k) => k === 3 || k === 5 || k === 0);
  o.names = TAC_RUB_NM.length === 6 && TAC_RUB_TIP.length === 6;
  o.steel = new Set(Array.from({ length: 40 }, (_, i) => tacRubSteelKind(i * 37))).size === 3;
  // 沒有局部倒塌的火場不受影響
  const m = spawn({ k: 'mfire' }); reindex(); tacInit(m);
  o.fire = !m.tac.gone;
  return o;
})()`);
check(
  '426. 倒塌俯視圖有多種樣子：同一間每次都一樣，平房只有磚瓦堆與斜靠；鐵皮屋頂三種',
  Object.values(b).every((v) => v === true),
  b,
);
