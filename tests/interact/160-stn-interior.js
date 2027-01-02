// 互動回歸測試 560：分隊內部平面圖的底圖（stn-shell.js、stn-fit*.js）——每種房間都有傢俱、各種寬度都畫得出來、不改狀態、狀態沒變不重畫
'use strict';

const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {}, g = document.createElement('canvas').getContext('2d'), miss = [], out = [];
  const s0 = JSON.stringify([S.stnX, S.money, RNG_ST]);
  const opt = { used: 3, sky: 'day', poster: true, mess: false, board: true, vol: true, extractor: true };
  const mk = (si, W, key) => {
    const geo = stnGeo(si, stnUnits(si));
    const L = stnKindLayout(stnLayout(W, geo.H, stnLevels(geo.slots), geo.top), stnKind(si));
    L.slots = geo.slots;
    L.topKey = geo.top ? key || stnTopKey(si) : '';
    return L;
  };
  // 傢俱不超出房間（牆 2 像素以內）
  const box = StnKit.prototype.box;
  let room = null, where = '';
  StnKit.prototype.box = function (x, y, w, h, c, q) {
    if (room && (x < room.x - 2 || y < room.y - 2 || x + w > room.x + room.w + 2 || y + h > room.y + room.h + 2)) out.push(where + Math.round(x - room.x) + ',' + Math.round(y - room.y));
    return box.call(this, x, y, w, h, c, q);
  };
  const big = SPOT.findIndex((s, i) => i < S.nst && stnSize(i) === 'L' && !stnKind(i));
  const list = Array.from({ length: S.nst }, (_, si) => [si, '']).concat([...Object.keys(STN_FAC), 'work', 'spare'].map((k) => [big, k]));
  for (const W of [300, 380, 430]) for (const [si, key] of list) {
    const L = mk(si, W, key);
    stnPaintBase(g, L, si, opt);
    stnPaintBase(g, L, si, { ...opt, sky: 'night', poster: false, mess: true, extractor: false });
    for (const [k, R] of stnRoomList(L)) {
      if (!STN_STILL[k]) { miss.push(k); continue; }
      room = R; where = W + k;
      STN_STILL[k](new StnKit(g, si), R, opt);
      room = null;
    }
  }
  StnKit.prototype.box = box;
  o.all = !miss.length;
  o.inside = !out.length;
  o.pure = JSON.stringify([S.stnX, S.money, RNG_ST]) === s0;
  // 條件沒變就不重畫；換時段才重畫一次
  let n = 0;
  const paint = stnPaintBase;
  stnPaintBase = (...a) => { n++; };
  g.getTransform = () => ({ a: 2 });
  const L = mk(0, 380, '');
  for (let k = 0; k < 5; k++) stnBase(g, L, 0, opt);
  stnBase(g, L, 0, { ...opt, sky: 'night' });
  stnPaintBase = paint;
  o.cache = n === 2;
  o.ok = o.all && o.inside && o.pure && o.cache;
  return { ...o, n, miss: [...new Set(miss)], out: [...new Set(out)].slice(0, 20) };
})()`);
check(
  '560. 分隊內部底圖：每種房間都有傢俱且不超出房間、三種寬度都畫得出來、不改模擬狀態、狀態沒變就沿用同一張圖',
  r.ok,
  r,
);
