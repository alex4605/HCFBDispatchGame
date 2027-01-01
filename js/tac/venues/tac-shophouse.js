// 店鋪住宅火警：一樓是機車行或店面，樓上是住家，只有一座樓梯。火和煙從一樓往上，樓上的人下不來，要從外面架梯接人
'use strict';

Object.assign(TACK, {
  shopfire: { f: [3, 4], lay: 'house', k: [1, 1], b: 0, ofF: 0, ofK: 'shop', vic: [2, 4], gas: 0.2 },
});
TAC_KINDS.shopfire = ['bed'];
TAC_VAR.shopfire = [
  [/電動|充電|電池/, { li: 1, moto: 1, ofK: 'motoshop' }],
  [/機車|輪胎|機油/, { moto: 1, ofK: 'motoshop' }],
];

/**
 * 一樓的房間，適合當店面的排前面：店面要面向馬路，靠路的房間優先，再比大小
 * @param {any} inc @param {any} B @param {boolean} [dry] 不算浴廁
 */
function tacFrontRooms(inc, B, dry) {
  const L = B.L,
    s = tacDirOf(inc.ax - inc.x, inc.ay - inc.y),
    at = (/** @type {any} */ n) =>
      s === 'n'
        ? n.gy < 0.01
        : s === 's'
          ? n.gy + n.gh > L.GH - 0.01
          : s === 'w'
            ? n.gx < 0.01
            : n.gx + n.gw > L.GW - 0.01,
    v = (/** @type {any} */ n) => n.gw * n.gh * (at(n) ? 2.5 : 1);
  return L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && !(dry && n.kind === 'bath')).sort(
    (/** @type {any} */ a, /** @type {any} */ b) => v(b) - v(a),
  );
}

/** 1F 店面、樓上住家 @param {any} inc @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacShopFloors(inc, B, T, use) {
  if (inc.k !== 'shopfire') return;
  B.L.nm = '店鋪住宅';
  const rooms = tacFrontRooms(inc, B);
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    if (n.kind !== 'bath') use(B.bf, n.c, i > 1 ? 'store' : T.moto ? 'motoshop' : i ? 'store' : 'shop');
    // 二樓起是住家，廚房只留二樓的
    for (let f = B.bf + 1; f < B.F; f++)
      if (n.kind === 'living') use(f, n.c, f === B.bf + 1 ? 'living' : 'bed');
      else if (n.kind === 'kitchen' && f > B.bf + 1) use(f, n.c, 'bed');
  });
}

/** 接報時煙已經進樓梯間；要在受困者決定之後、tacSelfInit 之前呼叫 @param {any} inc @param {any} B @param {any} T */
function tacShopPost(inc, B, T) {
  if (inc.k !== 'shopfire') return;
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.6);
  o.s = Math.max(o.s, 0.8);
  for (const x of B.cells) if (x.ty === 'stair' || (x.ty === 'hall' && x.f === B.of)) x.s = Math.max(x.s, 0.4);
  // 住在樓上：受困者不會在起火的店面裡
  for (const x of B.cells) {
    if (x.f !== B.bf || !(x.vic > 0)) continue;
    const up = B.cells.filter(
      (/** @type {any} */ y) => y.f > B.bf && y.ty === 'room' && /^(bed|living)$/.test(tacK(B, y.f, y.c)),
    );
    if (!up.length) break;
    up[(x.c * 7 + inc.id) % up.length].vic += x.vic;
    x.vic = 0;
  }
  B.hint = -1;
  for (const x of B.cells) if (x.vic > 0 && B.hint < 0) B.hint = x.f;
  B.intro =
    '店鋪住宅火警：一樓' +
    (T.moto ? '機車行' : '店面') +
    '在燒，樓上是住家，只有一座樓梯，煙已經往上跑。一組從一樓壓制火勢、守住樓梯，另一組架梯從窗戶接人。' +
    (T.moto ? '店裡有機油和輪胎' + (T.li ? '，還有充電中的電池，滅了也可能再燒起來' : '') + '。' : '');
}
