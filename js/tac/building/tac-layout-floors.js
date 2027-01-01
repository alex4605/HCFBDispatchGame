// 各樓層的差異：同一棟樓柱位與樓梯相同，但有的樓層把隔間打通、有的換了用途（書房、堆雜物、健身房、餐廳…）
'use strict';

/** 只在這一層打通兩個相鄰空間（L.opF 給門的判斷、n.nbF 給找路與火煙） @param {any} B @param {number} f @param {any} a @param {any} b */
function tacFloorOpen(B, f, a, b) {
  const L = B.L,
    s = L.opF || (L.opF = {});
  (s[f] || (s[f] = new Set())).add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const m = x.nbF || (x.nbF = {}),
      l = m[f] || (m[f] = x.nb.slice());
    if (!l.includes(y.c)) l.push(y.c);
  }
}

/** 商辦各層的用途 @type {Array<[number, string[] | null]>} */
const TAC_FL_OFFICE = [
  [0.6, null],
  [0.72, ['meet', 'office', 'office']],
  [0.86, ['food', 'food', 'store']],
  [1, ['act', 'act', 'office']],
];

/** 決定每一層和標準層哪裡不同；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacFloorVary(inc, B, T, use) {
  if (T.out || inc.train || T.blast || (T.sc && !/^(forced|odor|lift|gas)$/.test(T.sc))) return;
  const { L, F, bf } = B,
    N = L.N,
    rooms = N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court),
    house = T.lay === 'house',
    unit = !!L.nu;
  for (let f = bf + 1; f < F; f++) {
    // 隔間打通：同一戶做成開放式、兩戶買下來打通、辦公室合併
    let two = unit && rng() < 0.12;
    for (const a of rooms)
      for (const o of a.wl.concat(a.nb)) {
        const b = N[o];
        if (o <= a.c || b.ty !== 'room' || b.court || a.walled || b.walled || a.ofc || b.ofc) continue;
        if (L.op.has(Math.min(a.c, o) * 1000 + Math.max(a.c, o))) continue;
        const k = [a.kind, b.kind].sort().join('+'),
          same = a.u !== undefined && a.u === b.u,
          wet = /bath|wc|mech/.test(k);
        if (wet || a.kind === 'nurse' || b.kind === 'nurse') continue;
        if (same) {
          if (rng() < (k === 'kitchen+living' ? 0.4 : 0.1)) tacFloorOpen(B, f, a, b);
        } else if (a.u !== undefined && b.u !== undefined) {
          if (two && !!a.uent === !!b.uent) {
            two = false;
            tacFloorOpen(B, f, a, b);
          }
        } else if (!L.thinW && a.u === b.u && rng() < (house ? 0.12 : 0.15)) tacFloorOpen(B, f, a, b);
      }
    // 用途
    if (inc.k === 'skyscraper') {
      const r = rng(),
        ks = (TAC_FL_OFFICE.find((x) => r < x[0]) || TAC_FL_OFFICE[0])[1];
      for (const n of rooms)
        if (!n.small && !/mech|bath|wc|pantry|store/.test(n.kind)) {
          if (ks) use(f, n.c, ks[Math.floor(rng() * ks.length)]);
          else if (n.kind === 'living') use(f, n.c, 'office');
        }
    } else if (inc.k === 'hospfire' && rng() < 0.18) {
      for (const n of rooms) if (n.kind === 'ward') use(f, n.c, rng() < 0.7 ? 'clinic' : 'office');
    } else if (unit && !L.thinW)
      for (const n of rooms) {
        const r = n.kind === 'bed' ? rng() : 1;
        if (r < 0.12) use(f, n.c, 'office');
        else if (r < 0.2) use(f, n.c, 'store');
      }
  }
}
