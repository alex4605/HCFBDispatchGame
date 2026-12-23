// 軍事基地與兵工廠：先照原本的小尺寸佔位，其他地標都放好之後再原地放大
// （直接改 LMK_DEF 的尺寸會把後面的地標擠到別處，舊存檔的地圖就對不上）
// 海軍基地可以把臨海的水面一起圈進來當港池；水面格維持水域，不改成建地
// 俯視圖在 render/site-bases.js
'use strict';

/** r：最遠可以離原位置幾格；sz：由大到小試的尺寸；sea：至少要有幾格港池 */
const BASE_GROW = {
  navy: {
    r: 18,
    sz: [
      [5, 4],
      [4, 4],
      [5, 3],
      [4, 3],
    ],
    sea: 2,
  },
  afb: {
    r: 10,
    sz: [
      [8, 3],
      [7, 3],
      [6, 3],
    ],
    sea: 0,
  },
  army: { r: 9, sz: [[4, 3]], sea: 0 },
  arms: { r: 9, sz: [[3, 3]], sea: 0 },
};

/** 基地能不能蓋在這格：回傳 1 陸地、2 港池、0 不行 @param {Set<number>} own 自己原本佔的格 */
function baseCell(x, y, own, sea) {
  if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return 0;
  const k = K(x, y);
  if (own.has(k)) return 1;
  if (RD[k] || HWL[k] || HG[k] || inFacility(x, y)) return 0;
  if (sea && TR[k] === 1) return 2;
  return TR[k] === 0 || TR[k] === 5 || TR[k] === 6 || (sea && TR[k] === 3) ? 1 : 0;
}

/** 在原位置附近找放得下的最近一塊地；找不到回傳 null */
function baseFind(m, G, own) {
  const cx = m.x0 + m.w / 2,
    cy = m.y0 + m.h / 2;
  for (const [a, b] of G.sz) {
    let best = null,
      bd = G.r;
    for (const [w, h] of [
      [a, b],
      [b, a],
    ])
      for (let x0 = Math.floor(cx - G.r - w); x0 <= cx + G.r; x0++)
        for (let y0 = Math.floor(cy - G.r - h); y0 <= cy + G.r; y0++) {
          const d = Math.hypot(x0 + w / 2 - cx, y0 + h / 2 - cy);
          if (d >= bd) continue;
          const wet = [];
          let ok = true;
          for (let i = 0; i < w && ok; i++)
            for (let j = 0; j < h && ok; j++) {
              const c = baseCell(x0 + i, y0 + j, own, G.sea > 0);
              if (!c) ok = false;
              else if (c === 2) wet.push(K(x0 + i, y0 + j));
            }
          // 港池要夠停船，陸地至少佔四成，而且要有一般道路可以進出
          if (!ok || wet.length < G.sea || wet.length > w * h * 0.6) continue;
          let rd = false;
          for (let i = 0; i < w; i++) rd = rd || baseRoad(x0 + i, y0 - 1) || baseRoad(x0 + i, y0 + h);
          for (let j = 0; j < h; j++) rd = rd || baseRoad(x0 - 1, y0 + j) || baseRoad(x0 + w, y0 + j);
          if (!rd) continue;
          bd = d;
          best = { x0, y0, w, h, wet: new Set(wet) };
        }
    if (best) return best;
  }
  return null;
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
        if (!B.wet.has(k)) TR[k] = 0;
      }
  }
}
