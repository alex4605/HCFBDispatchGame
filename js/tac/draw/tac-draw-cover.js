// 周界防護（鄰棟）的畫面：人站在靠鄰棟那一頭的屋角外，對著面向火場的外牆來回掃水
// 防火巷就站在巷口往巷子裡打；緊貼的鄰棟打在靠現場的屋簷。只管畫面，降溫數值見 tacExpo()
'use strict';

/** 正在對鄰棟做周界防護（不含船舶案件冷卻船殼） @param {any} B @param {any} q */
const tacCoverOn = (B, q) => q.task === 'cover' && !B.ship && !!q.cside && !q.tmv;
/** 站在哪一側道路：警消在自己車停的那一側，義消在指定的那一側 @param {any} q */
const tacCoverFrom = (q) => (q.vol ? q.ws : q.tside) || q.side;

/** 站位；兩組在同一個屋角時往外排開。道路現場或沒有相鄰側時回傳 null @param {any} B @param {any} G @param {any} q @returns {number[] | null} */
function tacCoverAt(B, G, q) {
  const s = tacCoverFrom(q),
    c = q.cside;
  if (G.rs || s === c || tacOpp(s, c)) return null;
  const mates = B.sq.filter(
      (/** @type {any} */ y) => tacCoverOn(B, y) && !y.down && y.cside === c && tacCoverFrom(y) === s,
    ),
    n = Math.max(0, mates.indexOf(q)),
    { gap, alley } = G.nb[c],
    // 沿鄰棟方向離外牆多遠：防火巷走中間，其餘站到鄰棟屋角前面
    out = (alley ? gap / 2 : gap + 12) + (alley ? 0 : n * 26),
    off = G.nb[s].off + (alley ? n * 26 : 0),
    /** @param {string} d @param {number} k */
    edge = (d, k) => (d === 'n' ? G.by - k : d === 's' ? G.by + G.bh + k : d === 'w' ? G.bx - k : G.bx + G.bw + k);
  return s === 'n' || s === 's' ? [edge(c, out), edge(s, off)] : [edge(s, off), edge(c, out)];
}

/** 水現在打在哪裡：沿著鄰棟面向火場的外牆慢慢來回 @param {any} G @param {any} q @param {number[]} p 站位 @param {number} T @returns {number[]} */
function tacCoverAim(G, q, p, T) {
  const c = q.cside,
    hz = c === 'n' || c === 's',
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (c)],
    { gap, alley } = G.nb[c],
    lo = hz ? G.bx : G.by,
    len = hz ? G.bw : G.bh,
    k = hz ? 0 : 1,
    near = p[k] > lo + len / 2 ? lo + len : lo,
    dir = near > lo ? -1 : 1,
    // 2.5 吋線射得到十幾公尺；小房子不超過整面牆
    reach = Math.min(len * 0.85, 15 * G.vs),
    along = near + dir * reach * (0.7 + 0.3 * Math.sin(T * 0.55 + tacUidN(q.u))),
    deep = gap + (alley ? 3 : 15);
  return hz
    ? [along, v[1] < 0 ? G.by - deep : G.by + G.bh + deep]
    : [v[0] < 0 ? G.bx - deep : G.bx + G.bw + deep, along];
}

/** 射水；人還在走過去時不出水 @param {any} X @param {any} Q */
function tacCoverJet(X, Q) {
  const { g, inc, B, G, T, fr } = X,
    { q, p, aim, moving } = Q;
  if (!aim || moving || !(wagOpen(q) > 0) || !waterOK(inc)) return;
  const L = Math.hypot(aim[0] - p[0], aim[1] - p[1]);
  if (L < fr * 3) return;
  const k = (fr * 1.6) / L,
    x0 = p[0] + (aim[0] - p[0]) * k,
    y0 = p[1] + (aim[1] - p[1]) * k,
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (q.cside)],
    F = 4000;
  // 水打在鄰棟那一邊，不會灑進起火建物裡
  g.save();
  g.beginPath();
  if (v[1]) g.rect(-F, v[1] < 0 ? G.by - F : G.by + G.bh, F * 3, F);
  else g.rect(v[0] < 0 ? G.bx - F : G.bx + G.bw, -F, F, F * 3);
  g.clip();
  const seed = tacUidN(q.u);
  if (tacNzOf(inc, B, q) === 'fog') {
    tacWaterJet(g, x0, y0, aim[0], aim[1], 3.4, 0, T, seed, 0.14);
    tacWaterSplash(g, aim[0], aim[1], 4, T, seed);
  } else tacWaterJet(g, x0, y0, aim[0], aim[1], 3.4, 0, T, seed);
  g.restore();
}
