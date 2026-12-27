// 滑行道與跑道頭：不套一般道路的畫法（路底大門、路緣禁停線、「栓」字標線），場內消防栓在道面外
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 103 }).run(`(() => {
  const o = { n: 0, bad: [] }, G = twyGeo(AIR_CIV), at = (i, j) => K(AP.x0 + i, AP.y0 + j);
  // 滑行道兩端與聯絡道都不收成路底；塔台前的場內道路也沒有大門
  for (let y = AP.y0; y <= AP.y1; y++)
    for (let x = AP.x0; x <= AP.x1; x++) {
      const k = K(x, y);
      if (RG[k] === RGK.TWY && roadEndOf(x, y, k, roadLinks(x, y))) o.bad.push('路底 ' + (x - AP.x0) + ',' + (y - AP.y0));
    }
  if (roadEndOf(AP.x0 + 21, AP.y0 + 3, at(21, 3), roadLinks(AP.x0 + 21, AP.y0 + 3))) o.bad.push('塔台前有大門');
  // 近景：一般道路的分桶裡沒有滑行道，也沒有誤伸進機場的巷子
  const b = roadBuckets(90, AP.x0, AP.x1, AP.y0, AP.y1).buck;
  o.buck = Object.keys(b).join() === String(RGK.AIRS);
  // 消防栓都在道面（含轉角、等待坪）外，也不在跑道上
  const paved = (x, y) => (Math.abs(y - G.yc) < G.h && x > G.x0 && x < G.x1) || (y > G.yc && twyAtLink(G, x) && G.links.some((l) => x > l.a && x < l.b)) || y > AL.runways[0];
  for (const [x, y] of S.hyd) {
    if (!onAirport(x, y) || RG[K(x, y)] !== RGK.TWY) continue;
    const c = 100, g = mapHydGeom(x, y, c, false), px = x - AP.x0 + g.ox / c, py = y - AP.y0 + g.oy / c;
    o.n++;
    if (g.ty !== 'u' || !g.cb.air || [-0.08, 0.08].some((d) => paved(px + d, py) || paved(px, py + d))) o.bad.push('栓 ' + px.toFixed(2) + ',' + py.toFixed(2));
  }
  // 畫消防栓時沒有路緣線、沒有「栓」字
  const real = ctx, txt = [], keep = mapHydCurbLine;
  let curb = 0;
  mapHydCurbLine = () => curb++;
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => (k === 'fillText' && txt.push(a[0]), { addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
  const h = S.hyd.find(([x, y]) => RG[K(x, y)] === RGK.TWY);
  mapHydDrawAt(pen, mapHydGeom(h[0], h[1], 200, false), 0, 0);
  mapHydCurbLine = keep;
  o.mark = !curb && !txt.length;
  // 兩座機場的邊燈都在道面外緣，不在跑道上
  for (const F of [AIR_CIV, AFB]) for (const [x, y] of twyEdgePts(twyGeo(F))) if (y > F.ry && y < F.ry + 1) o.bad.push('燈 ' + x + ',' + y);
  return o;
})()`);
check('355. 滑行道與跑道頭：不套一般道路的大門、路緣線與「栓」字，消防栓與邊燈都在道面外', r.n > 8 && r.buck && r.mark && !r.bad.length, r); // prettier-ignore
