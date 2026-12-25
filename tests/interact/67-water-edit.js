// 只取消改動不斷水、交回自動要先確定、車放到水帶上變中繼、斷水時的預估、縮小到看得到整張圖
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {};
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; step(0.05); } };
  let a = null;
  for (let i = 0; i < 3000 && !a; i++) {
    S.inc.length = 0;
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1) a = v;
    else release(v, 0);
  }
  a.rev = 1;
  for (const u of S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 5)) { u.st = 'work'; u.inc = a.id; u.crew = 4; u.x = a.ax; u.y = a.ay; }
  reindex();
  adv(a, 40);
  wmpMirror(a);
  Object.assign(WMU, { on: true, id: a.id, box: wmpBox(a) });
  const W = wmpOf(a), snap = () => JSON.stringify([W.cars, W.lines, a.hooked, wspChain(a).ids]);

  // 自動接好的線：車放到最後一段水帶上，切成兩段、多一台中繼
  const n0 = wmpWalk(a).c.ids.length, last = W.lines.at(-1), k = last.cells.length >> 1;
  const u = wmpUnits(a).find((v) => !W.cars[v.id]);
  const put = last.cells.length > 2 && wmpPutCar(a, u, ...last.cells[k]) === '';
  o['放上水帶變中繼'] = put && wmpSplice(a, u, last) === '' && wmpWalk(a).c.ids.length === n0 + 1 && wmRole(W, u)[0] === '中繼加壓';
  o['已接上的不重複接'] = wmpSplice(a, u, W.lines.at(-1)) === null;
  o['可以執行'] = wmpRun(a) === '';
  adv(a, 60);
  o['真的送水'] = a.hooked === 1 && wspChain(a).ids.length === n0 + 1 && inflowOf(a) > 0;

  // 斷水只是暫時的：預估不受影響
  const q = wmpPreview(a), w = wspOf(a);
  w.burst = 9;
  w.open = 3;
  const p = wmpPreview(a);
  o['斷水時預估一樣'] = p.q === q.q && p.now === q.now && p.q > 0 && w.burst === 9 && w.open === 3;
  w.burst = w.open = 0;

  // 只取消改動：圖回到現場的樣子，水照送
  const s0 = snap();
  W.lines = [];
  W.cars = {};
  WM_BTN.undo(a);
  o['取消改動不斷水'] = snap() === s0 && !wmpEdited(W) && W.by === 'player';

  // 交回自動：第一次只提醒，第二次才拆
  WM_BTN.auto(a);
  o['先提醒斷水'] = snap() === s0 && /斷水約/.test(WMU.note) && wmSure('auto');
  WM_BTN.auto(a);
  o['再按才交回'] = !a.hooked && !wspChain(a).ids && wspOf(a).auto === true && !wmSure('auto');

  // 看全圖：小畫面也放得下
  WMU.box = [100, 181, 112, 229];
  wmFit(352, 317);
  o['小畫面看得到全圖'] = wmY(181) > 0 && wmY(229) < 317;
  return o;
})()`);
check(
  '211. 取消改動不斷水，交回自動先提醒，車放到水帶上變中繼，斷水時預估不變，看得到全圖',
  Object.values(r).every(Boolean),
  r,
);
