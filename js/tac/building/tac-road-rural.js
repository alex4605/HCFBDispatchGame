// 越往鄉間，現場的道路越舊：補丁與不平的人行道（違停在 tac-illegal.js）；筆法在 js/render/road-wear.js
'use strict';

/** @type {WeakMap<any, number>} */
const TAC_RURALK = new WeakMap();
/** 鄉間程度：0 市中心到 1 鄉間，看案發地點周圍七格有多少農田、魚塭與山林 @param {any} B @param {any} [by] 案件，開場時 inc.tac 還沒設定就要傳 @returns {number} */
function tacRural(B, by) {
  const o = TAC_RURALK.get(B);
  if (o !== undefined) return o;
  const inc = by || findInc(TAC.id);
  if (!inc || (!by && inc.tac !== B)) return 0;
  let n = 0,
    a = 0;
  for (let y = -7; y <= 7; y++)
    for (let x = -7; x <= 7; x++) {
      const t = ter(inc.x + x, inc.y + y);
      if (t === 1) continue; // 水面不算
      n++;
      if (t === 2 || t === 5 || t === 6) a++;
    }
  const k = Math.min(1, (n ? (a / n) * 1.3 : 0) + (inCity(inc.x, inc.y) ? 0 : 0.25));
  TAC_RURALK.set(B, k);
  return k;
}
/** 道路的老舊程度：市區也有一點 @param {any} B */
const tacRoadWear = (B) => 0.16 + 0.84 * tacRural(B);
/** 每個案子的補丁位置不同 @param {any} B */
function tacRoadSeed(B) {
  const inc = findInc(TAC.id);
  return inc && inc.tac === B ? (K(inc.x, inc.y) % 9973) + 3 : 3;
}

/** 四周道路的老舊樣子，畫在標線之後 @param {any} g @param {any} G @param {any} B @param {Record<string, any>} R */
function tacRoadAged(g, G, B, R) {
  const w = tacRoadWear(B),
    sd = tacRoadSeed(B);
  for (const r of Object.values(R)) {
    if (r.v.hwy || r.v.quay || r.d.road === 6) continue;
    const X = rdaAx(g, r.hz, G.vs || 4),
      [a0, a1] = tacRoadSpan(G, r),
      near = r.up ? r.k1 : r.k0,
      far = r.up ? r.k0 : r.k1,
      sn = r.up ? 1 : -1,
      s = sd + r.s.charCodeAt(0) * 7,
      J = tacRoadCross(r, R);
    for (const [u, v] of tacRoadKeep(a0, a1, J, 0)) {
      rdaRoadWear(X, u, v, r.k0, r.k1, s, r.v.site ? w * 0.5 : Math.min(1, w + (r.v.alley ? 0.15 : 0)));
      if (r.v.walk) {
        rdaWalkWear(X, u, v, near, near + sn * (r.wn + 6), s + 1, w);
        rdaWalkWear(X, u, v, far, far - sn * r.wf, s + 2, w);
      } else if (r.v.rural && r.d.road !== 5 && !/山區/.test(r.d.nm))
        rdaDrainLid(X, u, v, Math.min(near, near + sn * r.wn), Math.max(near, near + sn * r.wn), s + 3, w);
    }
  }
}
