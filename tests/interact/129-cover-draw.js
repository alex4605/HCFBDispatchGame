// 周界防護的畫面（tac-draw-cover.js）：人站在屋角外、水打在鄰棟外牆，不穿過起火建物也不沿著馬路噴
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = { n: 0, bad: [] };
  for (const s of TAC_SIDES) for (const c of TAC_SIDES) {
    if (s === c || tacOpp(s, c)) continue;
    for (const alley of [0, 1]) for (const vol of [0, 1]) {
      const sd = Object.fromEntries(TAC_SIDES.map((x) => [x, { road: x === s ? 2 : 0, nm: x === s ? '市道' : '鄰棟', alley: x === c ? alley : 0 }])),
        mk = (u) => ({ u, task: 'cover', cside: c, side: s, tside: vol ? c : s, ws: vol ? s : null, vol, f: -1 }),
        q = mk('a'), q2 = mk('b'), B = { sd, sq: [q, q2] },
        G = { bx: 100, by: 100, bw: 300, bh: 200, t: 60, vs: 10, nb: tacNbGaps(B, 10, false, 10) },
        p = tacCoverAt(B, G, q), p2 = tacCoverAt(B, G, q2), v = TAC_SDV[c], w = TAC_SDV[s];
      const past = (a, d) => d[0] > 0 ? a[0] - 400 : d[0] < 0 ? 100 - a[0] : d[1] > 0 ? a[1] - 300 : 100 - a[1];
      let ok = past(p, w) > 0 && past(p, v) > 0 && Math.hypot(p[0] - p2[0], p[1] - p2[1]) > 20;
      for (let T = 0; T < 15; T += 0.5) {
        const a = tacCoverAim(G, q, p, T);
        ok = ok && past(a, v) >= G.nb[c].gap && past(a, w) < 0 && !tacCrossBld(G, p, a) && Math.hypot(a[0] - p[0], a[1] - p[1]) < 220;
      }
      o.n++;
      if (!ok) o.bad.push([s, c, alley, vol].join());
    }
  }
  // 已經在射水時，進度條寫的是周界防護，不是還在拉水線
  const inc = { st: 'work', wsup: 1 }, B = { sd: {}, sq: [] };
  const q = { u: 'x', ty: 'pump', task: 'cover', cside: 'n', side: 'e', tside: 'e', f: -1, tf: -1, hl: 1, line: 1, pf: 0.9, air: 1, n: 3 };
  const keep = waterOK; waterOK = () => true;
  const a = tacTaskProg(inc, B, q);
  q.vol = 1; q.ws = 's'; q.wkS = 1;
  const b = tacTaskProg(inc, B, q);
  waterOK = keep;
  o.lb = [a && a.l, b && b.l];
  return o;
})()`);
check(
  '475. 周界防護：站在靠鄰棟的屋角外，水打在鄰棟外牆，不穿過起火建物',
  r.n === 32 && !r.bad.length,
  JSON.stringify(r),
);
check('476. 周界防護：走到定點後顯示周界防護，走過去途中才是延伸水線', r.lb[0] === '周界防護' && r.lb[1] === '延伸水線', JSON.stringify(r.lb)); // prettier-ignore
