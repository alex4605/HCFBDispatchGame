// 水庫車不算中繼車、水源就在火場旁也畫得出水帶、離場的車從圖上消失、爆管的間隔與說明
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {};
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; step(0.05); } };
  const put = (v, n, code) => {
    v.rev = 1;
    for (const u of S.units.filter((u) => u.st === 'idle' && u.code === code).slice(0, n)) { u.st = 'work'; u.inc = v.id; u.crew = 4; u.x = v.ax; u.y = v.ay; }
    reindex();
  };
  const make = (f) => {
    for (let i = 0; i < 3000; i++) {
      S.inc.length = 0;
      const v = spawnK({ k: 'mfire' });
      if (f(v, wspSrc(v))) return v;
      release(v, 0);
    }
  };
  const open = (v) => { wmpMirror(v); Object.assign(WMU, { on: true, id: v.id, box: wmpBox(v) }); return wmpOf(v); };
  const far = (v, s) => /^hyd/.test(s.kind) && !wspFate(v, s) && s.m > 200 && v.relay === 1;

  // 兩台幫浦車加一台水庫車：沒有車可以再中繼
  const a = make(far);
  put(a, 2, '11');
  put(a, 1, '61');
  adv(a, 40);
  const n = wspChain(a).n;
  o['水庫車不能當中繼'] = wspAddRelay(a, 'player') !== '' && wspChain(a).n === n;

  // 爆管：水庫車還在補水就不寫沒有水；換好之後一段時間不會再爆
  const w = wspOf(a), W = open(a);
  w.burst = 5;
  o['寫水庫車補水中'] = inflowOf(a) > 0 && /水庫車補水中/.test(wmAtkHTML(a)) && /水庫車補水/.test(wmState(a, W));
  const next = wspNext;
  wspNext = () => 0;
  adv(a, 6);
  const rest = w.burst === 0 && w.burstR > 100;
  adv(a, 60);
  o['換過水帶先不爆'] = rest && w.burst === 0;
  adv(a, 70);
  o['之後仍可能爆'] = w.burst > 0;
  wspNext = next;
  WMU.on = false;
  release(a, 0);

  // 長線執行前先說會爆管，短線不說
  const say = (m) => {
    const p = wmpPreview;
    wmpPreview = () => ({ now: 0, q: 100, cut: 0, T: 10, src: { kind: 'hyd2', m } });
    try { return wmpPreviewSay(null).t; } finally { wmpPreview = p; }
  };
  o['長線提醒爆管'] = /爆管/.test(say(1000)) && !/爆管/.test(say(200));

  // 魚塭就在火場那一格：水帶畫得出來
  const b = make((v, s) => s.kind === 'draft' && s.at[0] === v.x && s.at[1] === v.y);
  put(b, 3, '11');
  adv(b, 90);
  const B = open(b);
  o['水源在火場旁'] = b.hooked === 1 && B.lines.length === 2 && wmAtkState(b).lv === 3;
  WMU.on = false;
  release(b, 0);

  // 自己接的線斷了之後，剩下那台也被借走：圖上不留
  const c = make(far);
  put(c, 5, '11');
  adv(c, 40);
  const C = open(c);
  C.lines = C.lines.map((l) => ({ ...l, off: l.off.map((v) => [v[0] * 0.99, v[1]]) }));
  wmpRun(c);
  adv(c, 1);
  const spare = wmpUnits(c).find((u) => !C.cars[u.id]);
  C.cars[spare.id] = [c.ax, c.ay];
  C.live.cars[spare.id] = [c.ax, c.ay];
  borrowFree(spare);
  reindex();
  adv(c, 1);
  o['離場的車不留在圖上'] = !C.cars[spare.id] && !C.live.cars[spare.id] && !!wspChain(c).ids && C.lines.length > 0;
  return o;
})()`);
check(
  '210. 水庫車不算中繼車，水源在火場旁也畫得出水帶，離場的車從圖上消失，爆管有間隔並先提醒',
  Object.values(r).every(Boolean),
  r,
);
