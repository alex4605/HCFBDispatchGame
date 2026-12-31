// 頂樓加蓋火警：老公寓或透天的最上層是鐵皮加蓋，隔成出租套房，或整層當神明廳
// 房間矩形整棟共用，所以下面幾層把相鄰的小間打通成一般住家，只有最上層保留窄走道與小套房
'use strict';

Object.assign(TACK, {
  rooffire: { f: [4, 5], lay: 'corridor', cv: 'studio', k: [3, 3], b: 0, ofF: 9, vic: [1, 3], poor: 0.6, radd: 'rent' },
});
TAC_KINDS.rooffire = ['bed'];
/** 神明廳：透天或小公寓，火從供桌燒起來 */
const TAC_RADD_SHRINE = { radd: 'shrine', cv: '', lay: 'house', k: [1, 1], hv: 'plain', ofK: 'shrine', vic: [0, 1] };
TAC_VAR.rooffire = [
  [/神明|拜拜|金紙|香爐/, TAC_RADD_SHRINE],
  [/透天/, { lay: 'house', cv: '', k: [1, 1], hv: 'studio' }],
];

/** 各樓層用途與隔間；要在起火點決定之前呼叫 @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacRaddFloors(B, T, use) {
  if (!T.radd) return;
  const { L, F, bf } = B,
    top = F - 1,
    rooms = L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court);
  B.radd = { k: T.radd, nm: T.radd === 'rent' ? '頂樓加蓋・出租套房' : '頂樓加蓋・神明廳' };
  if (T.radd === 'shrine') {
    // 最大間是神明廳，其餘堆雜物、曬衣服
    const big = rooms.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh)[0];
    for (const n of rooms) if (n === big || n.kind !== 'bath') use(top, n.c, n === big ? 'shrine' : 'store');
    for (let f = bf + 1; f < top; f++) for (const n of rooms) if (n.kind === 'kitchen') use(f, n.c, 'bed');
    return;
  }
  L.nm = '老公寓';
  for (const n of rooms) if (n.kind === 'living' || n.kind === 'kitchen') use(top, n.c, 'bed');
  // 下面幾層：兩三小間打通成一戶，有客廳、廚房、臥室；每層打通的位置一樣（上下管線對齊）
  const used = new Set(),
    seq = ['living', 'bed', 'kitchen'];
  for (const a of rooms) {
    if (used.has(a.c) || a.kind === 'bath') continue;
    const g = [a];
    used.add(a.c);
    for (let i = 0; i < g.length && g.length < 3; i++)
      for (const o of g[i].wl) {
        const b = L.N[o];
        if (g.length >= 3 || b.ty !== 'room' || b.court || b.kind === 'bath' || used.has(o)) continue;
        used.add(o);
        g.push(b);
        for (let f = bf; f < top; f++) tacFloorOpen(B, f, g[i], b);
      }
    g.sort((x, y) => y.gw * y.gh - x.gw * x.gh);
    for (let f = bf; f < top; f++) g.forEach((n, i) => use(f, n.c, g.length === 1 ? 'bed' : seq[i]));
  }
}

/** 樓梯口的鐵門與接報說明；要在門窗都建好之後呼叫 @param {any} inc @param {any} B @param {any} T */
function tacRaddPost(inc, B, T) {
  if (!B.radd) return;
  const top = B.F - 1,
    rent = T.radd === 'rent',
    gate = rng() < (rent ? 0.55 : 0.3);
  for (const n of B.L.N)
    if (n.ty === 'stair')
      for (const o of n.nb) {
        // 加蓋的樓層沒有防火門，只有一般鐵門
        const key = tacDK(B, top, n.c, o);
        B.fd.delete(key);
        if (!gate) continue;
        B.lk.add(key);
        B.cd.add(key);
        B.radd.gate = 1;
      }
  for (const x of B.cells) if (x.f === top && x.ty === 'room') x.fk *= rent ? 1.2 : 1.1;
  // 隔間薄、天花板矮：接報時已經燒到隔壁，走道都是煙
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.55);
  o.s = Math.max(o.s, 0.8);
  const nx = B.L.N[B.oc].wl
    .filter((/** @type {number} */ c) => B.L.N[c].ty === 'room' && !B.L.N[c].court)
    .map((/** @type {number} */ c) => tacCel(B, B.of, c))[0];
  if (nx && nx.h < 0.2) {
    nx.h = 0.2 + rng() * 0.15;
    nx.s = Math.max(nx.s, 0.6);
  }
  for (const x of B.cells) if (x.f === top && x.ty === 'hall') x.s = Math.max(x.s, rent ? 0.45 : 0.3);
  const nr = B.cells.filter(
    (/** @type {any} */ x) => x.f === top && x.ty === 'room' && tacK(B, top, x.c) === 'bed',
  ).length;
  B.intro =
    '頂樓加蓋火警：' +
    tacFlr(B, top) +
    '是鐵皮加蓋，' +
    (rent
      ? '隔成 ' + nr + ' 間出租套房。走道窄、隔間是木板，火和煙很快會到隔壁；先守住樓梯，派人逐間找還沒出來的房客。'
      : '整層當神明廳，堆了金紙、香和木頭供桌，燒起來很快。先守住樓梯，火不要往下面住家燒。') +
    (gate ? '樓梯口有一道鐵門，可能鎖著，要帶破壞器材。' : '') +
    '只有一座樓梯，雲梯可以從外面架到頂樓窗戶。鐵皮屋頂燒久會破，盡量不要讓人站上去。';
}
