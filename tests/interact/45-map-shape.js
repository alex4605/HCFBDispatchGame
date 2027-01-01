// 地圖外形：鄉間道路整理後不斷路、不成塊；山勢圖只蓋在山上
'use strict';
const { createAppSandbox, check } = require('./harness.js');

const tidy = createAppSandbox({ seed: 11 }).run(`(() => {
  const o = {}, real = roadTidy;
  const scan = () => {
    let blocks = 0;
    for (let x = 1; x < N - 1; x++) for (let y = 1; y < N - 1; y++)
      if (tidyZone(x, y) && cls(x, y) && cls(x + 1, y) && cls(x, y + 1) && cls(x + 1, y + 1)) blocks++;
    const F = [0, 1].map((m) => field(SPOT[0].x[0], SPOT[0].x[1], m));
    const at = (p) => F.map((f) => p.x && f.D[K(p.x[0], p.x[1])] !== INF);
    const bare = ROUTES.reduce((n, r) => n + r.cells.filter((q) => !RD[K(q[0], q[1])] && !HWL[K(q[0], q[1])]).length, 0);
    return { bare, short: ROUTES.filter((r) => r.cells.length < 2).length, blocks, parts: comps().sizes.length, reach: JSON.stringify([...SPOT, ...HOSP].map(at)), spot: JSON.stringify(SPOT.map((s) => s.p)), hosp: JSON.stringify(HOSP.map((h) => h.p)), end: RNG_ST };
  };
  RNG_ST = 777; roadTidy = () => {}; [...buildSteps()]; const a = scan();
  RNG_ST = 777; roadTidy = real; [...buildSteps()]; const b = scan();
  // 路收乾淨了：全市仍是同一張網，每個分隊與醫院能不能到（含大型車）完全一樣，位置不變
  o.blocks = b.blocks < a.blocks * 0.3;
  o.whole = a.parts === 1 && b.parts === 1;
  o.reach = a.reach === b.reach;
  o.place = a.spot === b.spot && a.hosp === b.hosp;
o.route = b.bare <= a.bare && b.short === 0; // 沒有路線掛在已收掉的路上
  // 山勢：山區內部有高有低、平地是零，算的時候不用模擬亂數
  const r0 = RNG_ST, M = reliefMask(), hs = [];
  for (let k = 0; k < N * N; k++) { if (TR[k] === 2 && M[k] === 6) hs.push(reliefH((k / N) | 0, k % N)); }
  o.flat = [...M].every((v, k) => v === 0 || TR[k] === 2 || HILL[k] > 0);
  o.hills = hs.length > 3000 && Math.max(...hs) - Math.min(...hs) > 0.4;
  o.pure = RNG_ST === r0;
  o.info = [a.blocks, b.blocks, hs.length];
  return o;
})()`);
check(
  '159. 地圖外形：鄉間道路收成一條而全市照樣通、大型車到得了的地方不變；山勢只在山區',
  Object.entries(tidy).every(([k, v]) => k === 'info' || v === true),
  tidy,
);
