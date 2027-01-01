// 從攻擊車拉水帶、收掉後它仍是攻擊車、水帶用光時重拉同一條、拖出框外不關圖、水庫車離開的標題
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {};
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; step(0.05); } };
  const make = (f, n, code) => {
    for (let i = 0; i < 3000; i++) {
      S.inc.length = 0;
      const v = spawnK({ k: 'mfire' });
      if (f(v, wspSrc(v))) {
        v.rev = 1;
        for (const u of S.units.filter((u) => u.st === 'idle' && u.code === code).slice(0, n)) { u.st = 'work'; u.inc = v.id; u.crew = 4; u.x = v.ax; u.y = v.ay; }
        reindex();
        return v;
      }
      release(v, 0);
    }
  };
  const a = make((v, s) => /^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1, 5, '11');
  adv(a, 40);
  wmpMirror(a);
  Object.assign(WMU, { on: true, id: a.id, box: wmpBox(a), note: '' });
  const W = wmpOf(a), u = wmAtk(a)[0], n0 = wmAtk(a).length, c = wmpCellOf(wmpAt(a, u));

  // 從攻擊車的藍點往外拉：車算擺在圖上，收掉水帶後又是攻擊車
  const l = { from: { t: 'car', id: u.id }, to: null, cells: [c], off: [[0, 0]], hose: '65' };
  WMU.drag = { from: l.from, line: l, moved: true, x: 0, y: 0 };
  $('wmCv').getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300 });
  wmUp();
  o['拉出水帶的車有擺上圖'] = W.lines.includes(l) && !!W.cars[u.id];
  W.lines = W.lines.filter((v) => v !== l);
  wmpFree(W);
  o['收掉後仍是攻擊車'] = !W.cars[u.id] && wmAtk(a).length === n0 && !wmpEdited(W);

  // 車上的水帶都用完了，重拉同一個出水口可以用原來那條的水帶
  const k = W.lines.find((v) => v.from.t === 'car'), code = WMP_HOSE[11];
  const D = { from: k.from, to: null, cells: [k.cells[0].slice()], off: [[0, 0]], hose: '65' };
  WMP_HOSE[11] = 1;
  for (const q of k.cells.slice(1)) wmPull(a, D, q, false);
  WMP_HOSE[11] = code;
  o['重拉同一條夠長'] = D.cells.length === k.cells.length && !WMU.note;
  // 右側的按鈕還沒更新，水帶已經不在
  o['按鈕對應的水帶不在了'] = /收起來/.test(wmOp(a, 'i99'));
  // 拖曳途中車子離開轄區（例如支援車返回）：放手與點一下都不出錯
  const gone = { car: 'x', x: 10, y: 10 };
  WMU.drag = { ...gone, moved: true };
  wmUp();
  WMU.drag = { ...gone, moved: false };
  wmUp();
  o['拖到一半車子離開'] = /已經離開/.test(WMU.note) && !WMU.drag;
  WMU.on = false;
  release(a, 0);

  // 水庫車離開：標題不寫送水中 0
  S.hyd = S.hyd.filter((h) => inCity(h[0], h[1])); // 鄉間沒有消防栓的地方才會用到水庫車
  const b = make((v, s) => s.kind === 'fill', 3, '11'), t = S.units.find((v) => v.st === 'idle' && v.code === '61');
  Object.assign(t, { st: 'work', inc: b.id, crew: 2, x: b.ax, y: b.ay });
  reindex();
  adv(b, 60);
  const wet = /送水中/.test(wmState(b, wmpOf(b)));
  t.inc = null;
  t.st = 'idle';
  reindex();
  o['水庫車離開的標題'] = wet && !/送水中 0/.test(wmState(b, wmpOf(b)));
  return o;
})()`);
check('213. 從攻擊車拉水帶與收回，水帶用完仍可重拉同一條，水庫車離開的標題正確', Object.values(r).every(Boolean), r);
