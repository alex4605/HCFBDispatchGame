// 工程車俯視圖（拖吊車、緩衝車、垃圾車斗、槽車等）與軍警、民眾的低姿勢；只負責畫，不動模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  paused = true;
  const bad = [], g = ctx, ok = (n, v) => { if (!v) bad.push(n); };

  for (const f of [() => tacRdTowDraw(g, 90, 30, 1), () => tacRdTowDraw(g, 120, 30, 1, true), () => wkPower(g, 90, 30, 1),
    () => wkEpa(g, 90, 30, 1), () => wkMsu(g, 90, 30, 1), () => wkForklift(g, 40, true)]) f();
  for (const d of [-1, 0, 1]) tacRdTmaDraw(g, 90, 30, 1, d);
  // 投入口與槽車車尾都在離車頭遠的那一端，車頭在哪一邊都一樣；燒毀時也認得出來
  let rot = 0, burn = [], rear = [];
  const gb = tacGarbBody, tb = tacTankBody, rt = g.rotate;
  tacGarbBody = (q, l, w, o) => { burn.push(!!o.burn); g.rotate = rt; return gb(q, l, w, o); };
  tacTankBody = (q, x, y, l, w, o) => { rear.push(o.rear); burn.push(!!o.burn); return tb(q, x, y, l, w, o); };
  for (const right of [0, 1]) for (const dark of [0, 1]) {
    const mk = (k) => { const a = { c: 0, gx: right, kind: 'cab', vid: 1 }, t = { c: 1, gx: 1 - right, kind: k, vid: 1 }; return [t, { L: { N: [a, t] }, sc: { k: 'garb' }, garb: { st: '', to: 9, c: 1 } }]; };
    const box = [right ? 0 : 200, 0, 200, 60], [t, B] = mk('garb'), [t2, B2] = mk('tankr');
    rot = []; burn = []; rear = [];
    g.rotate = (a) => rot.push(a);
    tacGarbDraw(g, {}, B, t, {}, box, 'garb', dark, () => 0.5);
    g.rotate = rt;
    // tacLongVeh 車頭在左時轉一次，車斗再轉一次
    ok('垃圾車投入口方向 ' + right, rot.length === (right ? 0 : 2));
    tacVehGasDraw(g, {}, B2, t2, {}, box, 'tankr', dark, () => 0.5);
    ok('槽車車尾方向 ' + right, rear[0] === (right ? -1 : 1));
    ok('燒毀 ' + dark, burn.length === 2 && burn.every((v) => v === !!dark));
  }
  tacGarbBody = gb; tacTankBody = tb;

  // 低姿勢：軍警與民眾用同一套腿；輪椅、輔具與蹲著的人不再壓低
  let legs = [];
  const l0 = tacPLowLegs;
  tacPLowLegs = (...a) => { legs.push(a[2]); return l0(...a); };
  const n = (f) => { legs = []; f(); return legs.join(); };
  for (const t of ['patrol', 'swat', 'npasog', 'marine', 'infantry', 'reserve']) {
    ok(t + ' 站著', n(() => tacRtfOfficer(g, t, 8, { gun: 'rifle' })) === '');
    ok(t + ' 爬行', n(() => tacRtfOfficer(g, t, 8, { low: 2, step: 0.5 })) === '2');
  }
  ok('民眾站著', n(() => tacCivFig(g, 8, { seed: 3 })) === '');
  ok('民眾彎腰', n(() => tacCivFig(g, 8, { seed: 3, low: 1, walk: 0.5 })) === '1');
  for (const o of [{ chair: 1 }, { aid: 'walker' }, { crouch: true }]) ok('不壓低 ' + JSON.stringify(o), n(() => tacCivFig(g, 8, { seed: 3, low: 2, ...o })) === '');
  tacPLowLegs = l0;

  // 依所在房間的煙決定，不寫回模擬；屋頂照常站著
  quickStart('apt', 5);
  const B = findInc(QT.inc).tac, c = B.L.N.find((k) => k.ty === 'room' && !k.court).c, f = B.bf + 1,
    p = { f, c }, x = tacCel(B, f, c);
  x.h = 0; x.s = 0.2; x.lay = 1;
  ok('沒煙', tacFreeLow(B, p).to === 0);
  x.lay = 0.3;
  ok('濃煙', tacFreeLow(B, p).to === 2);
  ok('屋頂', tacFreeLow(B, { f: B.F, c }).to === 0);
  ok('不寫回', Object.keys(p).join() === 'f,c');
  const st = RNG_ST;
  drawTac();
  ok('不用模擬亂數', RNG_ST === st);
  return bad;
})()`);
check('496. 工程車俯視圖方向與燒毀正確，軍警與民眾在煙裡壓低，不動模擬亂數', r.length === 0, r);
