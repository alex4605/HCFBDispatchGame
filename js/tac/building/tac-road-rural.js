// 越往鄉間，現場的道路越舊：補丁、不平的人行道與偶爾的違停；筆法在 js/render/road-wear.js
// 違停只是畫面：不佔車位、不擋動線，消防車停進來的地方就不畫
'use strict';

/** @type {WeakMap<any, number>} */
const TAC_RURALK = new WeakMap();
/** 鄉間程度：0 市中心到 1 鄉間，看案發地點周圍七格有多少農田、魚塭與山林 @param {any} B @returns {number} */
function tacRural(B) {
  const o = TAC_RURALK.get(B);
  if (o !== undefined) return o;
  const inc = findInc(TAC.id);
  if (!inc || inc.tac !== B) return 0;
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

/** 常見的違停車：鄉間多小貨車 @type {Array<[string, number, number, number]>} */
const TAC_ILLEGAL = [
  ['car', 4.5, 1.75, 0.45],
  ['suv', 4.6, 1.85, 0.6],
  ['van', 4.9, 1.8, 0.75],
  ['truck', 4.9, 1.75, 1],
];
/**
 * 違停：停在對側路緣，兩輪壓上人行道或路肩。回傳每台的位置，已經有消防車、消防栓的地方不畫
 * @param {any} G @param {any} B @param {any[]} cars 已停妥的救災車輛（tacParkPlan）
 */
function tacIllegal(G, B, cars) {
  const /** @type {any[]} */ out = [];
  // 車禍與國道的現場有自己的車流與事故車，不再加
  const inc = findInc(TAC.id);
  if (B.ship || airYard(B) || (B.T && B.T.yard === 'hwy') || (inc && inc.k === 'rtc')) return out;
  const M = G.vs || 4,
    R = tacRoadCut(G, B),
    sd = tacRoadSeed(B),
    p = 0.05 + 0.3 * tacRural(B);
  for (const r of Object.values(R)) {
    // 太窄的路停了就過不去，不放
    if (r.v.hwy || r.v.quay || r.v.site || r.d.road === 6 || r.d.road === 5 || (r.k1 - r.k0) / M < 5) continue;
    const [A, Z] = tacBandSeg(G.band)[/** @type {'n'} */ (r.s)],
      far = r.up ? r.k0 : r.k1,
      sn = r.up ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const h = (/** @type {number} */ k) => hsh(sd + r.s.charCodeAt(0) * 11 + i * 5, k + 110);
      if (h(1) >= p) continue;
      const t = TAC_ILLEGAL.find((q) => h(2) < q[3]) || TAC_ILLEGAL[0],
        len = t[1] * M,
        wid = t[2] * M,
        a = A + ((Z - A) * (i + 0.3 + h(3) * 0.4)) / 4,
        l = far + sn * (wid * 0.5 - (r.v.walk ? 0.55 : 0.2) * M),
        [x, y] = r.hz ? [a, l] : [l, a];
      // 路口 10 公尺內是紅線，多半還是有人停，但不擋枕木紋
      if (a - len / 2 < A + 6 * M || a + len / 2 > Z - 6 * M) continue;
      const hw = (r.hz ? len : wid) / 2 + 0.5 * M,
        hh = (r.hz ? wid : len) / 2 + 0.5 * M,
        hit = (
          /** @type {number} */ cx,
          /** @type {number} */ cy,
          /** @type {number} */ w2,
          /** @type {number} */ h2,
        ) => Math.abs(cx - x) < hw + w2 && Math.abs(cy - y) < hh + h2;
      if (cars.some((c) => hit(c.x, c.y, (c.vert ? c.wid : c.len) / 2, (c.vert ? c.len : c.wid) / 2))) continue;
      const hy = r.hz ? G.bx + G.bw + 40 : G.by + G.bh + 40; // 消防栓的位置（tacDrawVehicles）
      if (B.hyd && B.hyd.side === r.s && Math.abs(hy - a) < len / 2 + 5 * M) continue;
      out.push({
        k: t[0],
        x,
        y,
        len,
        wid,
        // 靠路邊停，偶爾逆向，車身略歪
        ang:
          (r.hz ? 0 : Math.PI / 2) + (r.up === r.hz ? Math.PI : 0) + (h(4) < 0.25 ? Math.PI : 0) + (h(5) - 0.5) * 0.09,
        col: t[0] === 'truck' ? '#3a5f8f' : TAC_RD_CIVCOL[Math.floor(h(6) * TAC_RD_CIVCOL.length)],
        h: h(7),
      });
    }
  }
  return out;
}
/** @param {any} g @param {any} G @param {any} inc @param {any} B */
function tacIllegalDraw(g, G, inc, B) {
  for (const c of tacIllegal(G, B, tacParkPlan(inc, B, G).cars)) {
    g.save();
    g.translate(c.x, c.y);
    g.rotate(c.ang);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-c.len / 2 + 1.5, -c.wid / 2 + 1.5, c.len, c.wid);
    tacRdCivCar(g, c.k, c.len, c.wid, c.col, { park: true, T: 0, h: c.h });
    g.restore();
  }
}
