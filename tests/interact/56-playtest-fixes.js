// 試玩回饋的修正：水源部署圖看得到道路、快捷鍵不重複、訓練中 Esc 不會放棄、停在消防栓旁就接水、結案清單不提早打勾
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const keys = createAppSandbox({ seed: 7 }).run(`(() => {
  const seen = {}, dup = [];
  for (const o of TAC_ORD) if (o[2]) { const k = o[2].toLowerCase(); if (seen[k]) dup.push(k); seen[k] = o[0]; }
  // 方向鍵 WASD 移動畫面，不能拿來下指令
  return { dup, pan: 'wasd'.split('').filter((k) => seen[k]), g: TAC_KEYS.g, t: TAC_KEYS.t, x: TAC_KEYS.x };
})()`);
check(
  '187. 戰術快捷鍵：一個鍵只給一個指令，G 入室攻擊、T 初期搜索、X 次級搜索與教學一致',
  !keys.dup.length && !keys.pan.length && keys.g === 'attack' && keys.t === 'search' && keys.x === 'search2',
  keys,
);

const escApp = createAppSandbox({ seed: 7 });
escApp.run(
  `trainStart(1); { const i = S.inc.find((x) => x.train); for (let n = 0; n < 4000 && !i.rev; n++) step(0.05); if (!TAC.open) tacOpen(i); }`,
);
const press = () => escApp.fireKey('Escape');
for (let i = 0; i < 4; i++) press();
const trainEsc = escApp.run(`({ open: TAC.open, train: S.inc.some((i) => i.train), msg })`);
escApp.run(`tacClose(); S.inc.length = 0; quickStart('apt', 7); msg = ''; TAC.ord = TAC.pin = null;`);
press();
const quickOne = escApp.run('TAC.open');
press();
const quickTwo = escApp.run('TAC.open');
check(
  '188. 按 Esc：訓練中只提醒不放棄；快速戰術模式要按兩次才離開',
  trainEsc.open && trainEsc.train && /訓練/.test(trainEsc.msg) && quickOne && !quickTwo,
  { trainEsc, quickOne, quickTwo },
);

const water = createAppSandbox({ seed: 6 }).run(`(() => {
  S.spawn = 9e9;
  const o = {};
  let inc = null, path = null;
  for (let i = 0; i < 400 && !inc; i++) {
    const v = spawnK({ k: 'mfire' });
    path = v.hy && wspIsHyd(v) ? wmpRoute(v, v.hy) : [];
    if (v.relay === 1 && path.length > 9 && path.length < 20 && path.every((c) => wmpLanes(K(c[0], c[1])) >= 2)) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 2);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const W = wmpOf(inc), u = us[0], off = wmpAutoOff(path), gap = () => wmpWalk(inc).gap;
  o['一開始說明還沒接水源'] = gap().includes('水源') && wmpRun(inc) === gap();
  wmpPutCar(inc, u, path[3][0], path[3][1]);
  o['不在消防栓旁不會接'] = !wmpHydHook(inc, u, '65') && !W.lines.length;
  wmpPutCar(inc, u, path[0][0], path[0][1]);
  o['停在消防栓旁自動接上'] = wmpHydHook(inc, u, '65') && W.lines.length === 1;
  o['不重複接'] = !wmpHydHook(inc, u, '65') && W.lines.length === 1;
  o['說明哪台車還沒往下接'] = gap().startsWith(u.cs);
  const l = { from: { t: 'car', id: u.id }, to: null, cells: path.slice(), off: off.slice(), hose: 'ldh' };
  W.lines.push(l);
  o['說明水帶沒接到'] = gap().includes('水帶');
  l.to = { t: 'fire' };
  const c = wmpWalk(inc).c;
  o['接通'] = !gap() && !!c && c.ids[0] === u.id && c.hose === 'ldh';
  wmpPutCar(inc, u, path[2][0], path[2][1]);
  o['車開走不留短水帶'] = !W.lines.length;
  // 底圖要畫道路
  let n = 0;
  const f = roadPass;
  roadPass = (...a) => { n++; return f(...a); };
  WMU.box = wmpBox(inc);
  wmBake();
  roadPass = f;
  o['底圖有道路'] = n === 1;
  // 需要中繼時，入口在卡片外面
  const h = wspCardHTML(inc, 0, 2);
  o['水源部署圖入口在卡片外'] = wspOf(inc).chains[0].relayN > 0 && h.includes('data-wmap') && h.indexOf('data-wmap') < h.indexOf('<details');
  return o;
})()`);
check(
  '189. 水源部署圖：畫出道路，停在消防栓旁自動接水，不能執行時說明斷在哪裡，入口不必展開',
  Object.values(water).every(Boolean),
  water,
);

const close = createAppSandbox({ seed: 7 }).run(`(() => {
  quickStart('apt', 7);
  const inc = findInc(TAC.id), B = inc.tac, o = {};
  const get = () => tacCloseItems(inc, B).find((x) => x.tx.includes('後送'));
  const c = B.cells.find((x) => x.ty === 'room');
  for (const x of B.cells) x.vic = x.hid = 0;
  B.vtot = 1; B.roofV = 0; c.vic = 1;
  o.start = get();
  c.vic = 0;
  B.civs = [];
  o.end = get();
  return o;
})()`);
check(
  '190. 結案條件：還有人沒救出來時，不會先打勾「後送完成」',
  !close.start.ok && close.start.tx === '尚無人後送' && close.end.ok && close.end.tx === '後送完成',
  close,
);
