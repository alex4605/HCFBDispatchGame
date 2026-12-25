// 水源部署圖：同時接 2 個以上水源、匯流、消防栓沒水時改用別條線，以及顯示自動接好的供水線
'use strict';
const { check, createAppSandbox } = require('./harness.js');

// 找一處附近有三支不同管網消防栓的火場；四台幫浦車在場
const SETUP = `
  S.spawn = 9e9;
  let inc = null, alt = [];
  for (let i = 0; i < 900 && !inc; i++) {
    const v = spawnK({ k: i % 2 ? 'mfire' : 'hifire' }), s = wspSrc(v), seen = new Set([s.main]);
    alt = KIND[v.k].w ? wspAlts(v).filter((a) => a !== s && /^hyd/.test(a.kind) && !wspNeedRelay(a) && !seen.has(a.main) && seen.add(a.main)) : [];
    if (/^hyd/.test(s.kind) && !v.relay && alt.length >= 2 && s.m >= 70) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 6);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const s0 = wspSrc(inc);
  for (const x of wspAlts(inc)) x.chk = 1;
  const run = (sec) => { for (let t = 0; t < sec * 20; t++) { inc.work = 0; inc.left = 9e3; inc.wrap = 0; step(0.05); S.spawn = 9e9; } }; // 不讓案件結束
  const W = wmpOf(inc), w = () => wspOf(inc), sup = () => Math.round(wspSupply(inc));
  const lay = (s, u) => {
    const p = wmpRoute(inc, s.at), off = wmpAutoOff(p);
    wmpPutCar(inc, u, p[0][0], p[0][1]);
    W.lines.push({ from: { t: 'hyd' }, to: { t: 'car', id: u.id }, cells: [p[0]], off: [off[0]], hose: '65' },
      { from: { t: 'car', id: u.id }, to: { t: 'fire' }, cells: p, off, hose: '65' });
  };`;

const multi = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP}
  const o = {}, v = [];
  lay(s0, us[0]);
  o['一條接得通'] = wmpRun(inc) === '';
  run(60);
  v.push(sup());
  const n = W.n;
  lay(alt[0], us[1]);
  o['加第二個水源'] = wmpRun(inc) === '' && w().chains.length === 2 && W.n === n + 1;
  o['原來的線不斷水'] = inc.hooked === 1 && sup() === v[0] && w().sel === s0.id;
  run(60);
  v.push(sup());
  lay(alt[1], us[2]);
  wmpRun(inc);
  run(60);
  v.push(sup());
  o['三個水源水量相加'] = w().chains.length === 3 && v[1] > v[0] && v[2] > v[1];
  o['每條線都有水'] = W.lines.every((l) => wmpOwner(W, l).length === 1) && [0, 1, 2].every((i) => wmpWet(inc, i));
  const h = wspCardHTML(inc, 3 * LPS, 3);
  o['卡片列出每一條'] = h.split('💧').length === 3 && !h.includes('data-wsp="x"');
  o['攻擊車不重複編'] = wspRoles(inc, us).atk.length === 3 && wspRoles(inc, us).sup2.length === 2;
  // 車被抽走，只少那一條
  us[2].st = 'back'; reindex();
  o['少一台車只少一條'] = sup() === v[1];
  us[2].st = 'work'; reindex();
  // 拆水帶讓路，只斷被跨過的那條
  wmpCut(inc, [w().chains[1].src]);
  o['讓路只斷一條'] = sup() < v[2] && sup() > 0 && !(w().open > 0);
  run(6);
  o['讓路後恢復'] = sup() === v[2];
  // 被煙逼退的車只收掉自己那一條
  o['退一台車其他照常'] = wmpDrop(inc, us[0].id) && w().chains.length === 2 && inc.hooked === 1 && sup() > 0;
  // 存讀檔用的是一般資料
  o['可以存檔'] = JSON.stringify(JSON.parse(JSON.stringify(w().chains))) === JSON.stringify(w().chains);
  // 交回自動
  wspClick(inc, 'a');
  o['交回自動'] = w().chains.length === 1 && !w().chains[0].ids && !W.on;
  return { o, v };
})()`);
check(
  '191. 水源部署圖：同時接三個水源水量相加，新加的線不會讓原來的斷水',
  Object.values(multi.o).every(Boolean),
  multi,
);

const merge = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP}
  const o = {};
  lay(s0, us[0]);
  wmpRun(inc);
  run(60);
  const one = sup();
  // 第二支消防栓的水帶接進同一台車
  const p = wmpRoute(inc, alt[0].at).concat(wmpRoute(inc, s0.at).reverse());
  W.lines.push({ from: { t: 'hyd' }, to: { t: 'car', id: us[0].id }, cells: p, off: wmpAutoOff(p), hose: '65' });
  wmpRun(inc);
  run(80);
  const c = w().chains[1], two = sup(), cap = wspChainCap(c.trunk, 1, 0, '65');
  o['匯流成兩條'] = w().chains.length === 2 && c.join === 0;
  o['共用段有上限'] = two >= one && two <= Math.round(cap);
  // 主水源打開沒水：改用另一條
  const x = createCase();
  function createCase() {
    wmpOff(inc);
    inc.hooked = 0; inc.hook = 0;
    lay(s0, us[0]); lay(alt[0], us[1]);
    wmpRun(inc);
    const m = wspSrc(inc);
    m.flt = 'dry';
    return [m, wmpRescue(inc)];
  }
  o['沒水就換一條'] = x[1] && wspSrc(inc) !== x[0] && w().chains.length === 2;
  run(80);
  o['換過之後有水'] = inc.hooked === 1 && sup() > 0;
  // 還有一條沒接完：能執行，但會說
  W.lines.push({ from: { t: 'hyd' }, to: null, cells: [alt[1].at], off: [[0, 0]], hose: '65' });
  const k = wmpWalk(inc);
  o['沒接完的有說明'] = k.all.length === 2 && !k.gap && !!k.loose;
  return { o, v: [one, two, Math.round(cap)] };
})()`);
check(
  '192. 水源部署圖：兩支消防栓可以匯進同一台車，主水源沒水時自動改用另一條',
  Object.values(merge.o).every(Boolean),
  merge,
);

const auto = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP}
  const o = {};
  run(40);
  o['自動接好'] = inc.hooked === 1 && !W.lines.length;
  wmpMirror(inc);
  o['圖上看得到'] = W.lines.length === 2 && wmpWalk(inc).all.length === 1 && W.lines.every((l) => wmpOwner(W, l)[0] === s0.id);
  o['只是照抄'] = !wmpEdited(W) && !W.on && !W.live && !!wmpRun(inc);
  wspClick(inc, 'd');
  wmpMirror(inc);
  o['加開的也畫出來'] = wmpWalk(inc).all.length === 2;
  run(40);
  const two = sup();
  // 直接在圖上加第三條再執行：自動接好的兩條不斷水
  const s3 = wspAlts(inc).find((a) => /^hyd/.test(a.kind) && !w().chains.some((c) => c.src === a.id));
  lay(s3, us.find((u) => !W.cars[u.id]));
  wmpMirror(inc);
  o['改過就不覆寫'] = wmpEdited(W) && wmpWalk(inc).all.length === 3;
  o['執行後原來的照常'] = wmpRun(inc) === '' && inc.hooked === 1 && sup() === two;
  run(60);
  o['第三條出水'] = w().chains.length === 3 && sup() > two;
  wspClick(inc, 'a');
  run(40);
  wmpMirror(inc);
  o['交回後重新顯示'] = W.lines.length === 2;
  wmpUnmirror(inc);
  o['關圖不留資料'] = !W.lines.length && !W.mir;
  return o;
})()`);
check('193. 水源部署圖：看得到自動接好的供水線，可以直接從這裡加水源', Object.values(auto).every(Boolean), auto);

const draft = createAppSandbox({ seed: 9 }).run(`(() => {
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 500 && !inc; i++) {
    const v = spawnK({ k: 'mfire' });
    if (wspSrc(v).kind === 'draft') inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 3);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  for (let t = 0; t < 3000 && !inc.hooked; t++) { step(0.05); S.spawn = 9e9; }
  const o = { hooked: inc.hooked === 1 }, src = wspSrc(inc), q = src.q;
  wmpMirror(inc);
  const k = wmpWalk(inc);
  o['吸水點畫得出來'] = k.all.length === 1 && k.all[0].kind === 'draft' && wmpOwner(inc.wmp, inc.wmp.lines[0])[0] === src.id;
  inc.wmp.lines.at(-1).off[0] = [0.1, 0.1];
  wmpRun(inc);
  o['同一個水源'] = wspSrc(inc) === src && src.q === q;
  return o;
})()`);
check('194. 水源部署圖：自動架設的吸水點也畫得出來，改動後仍是同一個水源', Object.values(draft).every(Boolean), draft);
