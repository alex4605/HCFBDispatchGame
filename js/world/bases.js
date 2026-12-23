// 陸軍官校與兵工廠：先照原本的小尺寸佔位，其他地標都放好之後再原地放大
// （直接改 LMK_DEF 的尺寸會把後面的地標擠到別處，舊存檔的地圖就對不上）
// 海軍、空軍基地太大，生成地圖時就在 world-shape.js 的 HOLD 預留整塊地。俯視圖在 render/site-*.js
'use strict';

/** r：最遠可以離原位置幾格；w、h：放大後的尺寸 */
const BASE_GROW = { army: { r: 9, w: 4, h: 3 }, arms: { r: 9, w: 3, h: 3 } };

/** 基地能不能蓋在這格 @param {Set<number>} own 自己原本佔的格 */
function baseCell(x, y, own) {
  if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
  const k = K(x, y);
  if (own.has(k)) return true;
  return !RD[k] && !HWL[k] && !HG[k] && !inFacility(x, y) && !held(x, y) && (TR[k] === 0 || TR[k] === 5 || TR[k] === 6);
}

/** 在原位置附近找放得下的最近一塊地；找不到回傳 null */
function baseFind(m, G, own) {
  const cx = m.x0 + m.w / 2,
    cy = m.y0 + m.h / 2;
  let best = null,
    bd = G.r;
  for (const [w, h] of [
    [G.w, G.h],
    [G.h, G.w],
  ])
    for (let x0 = Math.floor(cx - G.r - w); x0 <= cx + G.r; x0++)
      for (let y0 = Math.floor(cy - G.r - h); y0 <= cy + G.r; y0++) {
        const d = Math.hypot(x0 + w / 2 - cx, y0 + h / 2 - cy);
        if (d >= bd) continue;
        let ok = true;
        for (let i = 0; i < w && ok; i++) for (let j = 0; j < h && ok; j++) ok = baseCell(x0 + i, y0 + j, own);
        if (!ok) continue;
        // 要有一般道路可以進出
        let rd = false;
        for (let i = 0; i < w; i++) rd = rd || baseRoad(x0 + i, y0 - 1) || baseRoad(x0 + i, y0 + h);
        for (let j = 0; j < h; j++) rd = rd || baseRoad(x0 - 1, y0 + j) || baseRoad(x0 + w, y0 + j);
        if (!rd) continue;
        bd = d;
        best = { x0, y0, w, h };
      }
  return best;
}
const baseRoad = (x, y) => {
  const r = cls(x, y);
  return r === 1 || r === 2 || r === 3;
};

/** 放完所有地標後呼叫：基地放大到營區應有的規模，找不到地就維持原尺寸 @param {Map<number, number>} was 佔位前的地形 */
function baseGrow(was) {
  for (const m of LMK) {
    const G = BASE_GROW[m.base];
    if (!G) continue;
    const own = new Set(m.cells.map((c) => K(c[0], c[1])));
    const B = baseFind(m, G, own);
    if (!B) continue;
    for (const k of own) {
      LMKC.delete(k);
      TR[k] = was.get(k) || 0; // 沒用到的原佔地還給農地
    }
    Object.assign(m, B, { cells: [], p: [B.x0 + (B.w - 1) / 2, B.y0 + (B.h - 1) / 2] });
    for (let i = 0; i < B.w; i++)
      for (let j = 0; j < B.h; j++) {
        const k = K(B.x0 + i, B.y0 + j);
        m.cells.push([B.x0 + i, B.y0 + j]);
        LMKC.set(k, { m, i, j });
        TR[k] = 0;
      }
  }
}
