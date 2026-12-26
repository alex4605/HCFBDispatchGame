// 供水車被借走會斷水、水庫車送水的說明、自動接與自己接算出同樣的水量、點一下的提示
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {};
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; step(0.05); } };
  const make = (f) => {
    for (let i = 0; i < 2000; i++) {
      S.inc.length = 0;
      const v = spawnK({ k: 'mfire' });
      if (f(v, wspSrc(v))) {
        v.rev = 1;
        const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 5);
        for (const u of us) { u.st = 'work'; u.inc = v.id; u.crew = 4; u.x = v.ax; u.y = v.ay; }
        reindex();
        return v;
      }
      release(v, 0);
    }
  };
  const open = (v) => { wmpMirror(v); Object.assign(WMU, { on: true, id: v.id, box: wmpBox(v) }); return wmpOf(v); };

  // 自己照同樣位置重接：水量一樣
  const a = make((v, s) => /^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1);
  adv(a, 60);
  const W = open(a), auto = inflowOf(a);
  o['自動接好'] = a.hooked === 1 && auto > 0;
  W.lines = W.lines.map((l) => ({ ...l, off: l.off.map((v) => [v[0] * 0.99, v[1]]) }));
  o['接得一樣水就一樣'] = Math.abs(wmpPreview(a).q - auto) <= 1;
  o['可以執行'] = wmpRun(a) === '';
  adv(a, 60);

  // 自己接的線：佔水車被借走，馬上斷水，再由別的車接起來
  const u = findUnit(wspChain(a).ids[0]);
  o['認得正在供水'] = wmpChainAt(a, u) === 0;
  borrowFree(u);
  reindex();
  adv(a, 1);
  o['自己接的會斷水'] = !a.hooked && !wmOnLine(wmpOf(a)).has(u.id) && !wspChain(a).ids && wspOf(a).auto === true;
  adv(a, 40);
  open(a);
  o['換車重新接上'] = a.hooked === 1 && wmAtkState(a).lv === 3 && !wmpOf(a).cars[u.id];
  // 自動接的線也一樣
  const h = findUnit(wspChain(a).hook);
  borrowFree(h);
  reindex();
  o['自動接的也會斷水'] = !a.hooked;
  // 攻擊車被借走不影響供水
  adv(a, 40);
  const t = wmpUnits(a).find((v) => wmpChainAt(a, v) < 0);
  if (t) {
    borrowFree(t);
    reindex();
    o['借走攻擊車不斷水'] = a.hooked === 1;
  }
  // 點一下有提示
  o['點車有提示'] = /拖曳/.test(wmTapNote(a, { car: wmpUnits(a)[0].id })) && /拉出水帶/.test(wmTapNote(a, { from: { t: 'hyd' }, at: S.hyd[0] }));
  release(a, 0);

  // 水庫車循環：不寫還沒接上，標題寫實際送來的水
  S.hyd = S.hyd.filter((h) => inCity(h[0], h[1])); // 鄉間沒有消防栓的地方才會用到水庫車
  const b = make((v, s) => s.kind === 'fill'), B = open(b);
  o['等水庫車'] = wmAtkState(b).lv === 5 && !/還沒接上/.test(wmAtkHTML(b));
  const k = S.units.find((v) => v.st === 'idle' && v.code === '61');
  Object.assign(k, { st: 'work', inc: b.id, crew: 2, x: b.ax, y: b.ay });
  reindex();
  adv(b, 60);
  o['水庫車送水中'] = b.hooked === 1 && wmAtkState(b).lv === 3 && /水庫車送水中/.test(wmAtkHTML(b));
  o['標題是實際水量'] = wmState(b, B).includes(String(wspLpm(inflowOf(b))));
  return o;
})()`);
check(
  '209. 供水車離場會斷水並重新接水，水庫車送水寫對狀態，自動與自己接的水量一致',
  Object.values(r).every(Boolean),
  r,
);
