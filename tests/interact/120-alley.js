// 鄰棟、防火巷與後門（tac-neighbor.js）：只能走人，不能停車、架梯、過渡射水
'use strict';
const { check, createAppSandbox } = require('./harness');

const START = `const go = (k, ok) => {
    for (let i = 0; i < 400; i++) {
      S.inc.length = 0;
      const inc = spawn({ k });
      if (!inc || inc.k !== k) continue;
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacInit(inc);
      if (ok(inc.tac)) return inc;
    }
    throw new Error('找不到符合的現場');
  };
  const back = (B) => B.ents.find((e) => e.back);`;

const a = createAppSandbox({ seed: 3 }).run(`(() => {
  ${START}
  const o = {}, inc = go('mfire', (B) => back(B) && B.L.N.some((n) => n.ty === 'room' && n.wins && n.wins.length && n.wins.every((s) => tacAlley(B, s)))),
    B = inc.tac, e = back(B), s = e.side, n = B.L.N.find((x) => x.ty === 'room' && x.wins && x.wins.length && x.wins.every((w) => tacAlley(B, w)));
  o.nbr = B.sd[s].nm === '鄰棟' && !B.sd[s].road && B.exp[s] === 0;
  // 同樣的火，隔著防火巷受熱慢得多，但燒得夠久還是會延燒
  const heat = (al) => {
    const keep = B.cells.map((x) => [x.h, x.v]), sq = B.sq;
    B.sq = []; B.sd[s].alley = al; B.exp[s] = 0;
    for (const x of B.cells) { x.h = x.f === B.bf ? 0.9 : 0; x.v = 0; }
    tacExpo(inc, B, 1);
    const r = B.exp[s];
    if (al) { for (let i = 0; i < 4000 && !B.expL[s]; i++) tacExpo(inc, B, 1); o.spread = !!B.expL[s]; delete B.expL[s]; }
    B.cells.forEach((x, i) => ([x.h, x.v] = keep[i]));
    B.sq = sq; B.exp[s] = 0;
    return r;
  };
  const h0 = heat(0), h1 = heat(1);
  o.heat = h1 > 0 && Math.abs(h1 / h0 - TAC_ALLEY.heat) < 1e-6;
  o.radio = tacSideNm(B, s).includes('有後門');
  // 同一個地點重來一次，防火巷與後門都一樣
  const B2 = { sd: JSON.parse(JSON.stringify(B.sd)), arr: B.arr, L: B.L, ents: B.ents.filter((x) => !x.back) };
  for (const x of TAC_SIDES) delete B2.sd[x].alley;
  tacAlleyInit(inc, B2);
  o.same = TAC_SIDES.every((x) => B2.sd[x].alley === B.sd[x].alley) && !!back(B2);
  let p = null;
  for (let i = 0; i < 4000 && !(p = B.sq.find((q) => q.ty === 'pump' && !tacIn(q) && !q.tmv)); i++) step(0.05);
  o.truck = tacCanSide(B, p, s).includes('防火巷');
  o.trans = tacCan(B, p, 'trans', B.bf, n.c).includes('防火巷');
  o.lad = tacPickLadSide(B, p, B.bf + 1, n.c, false).why.includes('防火巷');
  o.aer = tacPickLadSide(B, p, B.bf + 1, n.c, true).why.includes('防火巷');
  // 後門走得進去：指定破壞後門，走過去破開，再從後門進屋
  B.sq = [p]; B.mode = 0;
  Object.assign(p, { task: 'idle', ws: null, tf: -1, ent: null, sop: 0 });
  e.lock = 1;
  o.shut = !tacAdj(B, B.bf, e.c, null).some((x) => x[0] < 0) || B.ents.some((x) => x.c === e.c && !x.back);
  o.menu = tacClickOrd(B, p, 'force', s, -1) === 'force' && tacClickOrd(B, p, 'attack', s, -1) === 'cover';
  o.ord = tacOrder(inc, p, 'force', -1, 0, 1, s) && p.dside === s;
  for (let i = 0; i < 60 && p.side !== s; i++) tacOutStep(inc, B, p, 0.5);
  o.walk = p.side === s;
  e.lock = 0;
  for (const x of B.ents) if (!x.back) x.lock = 1;
  o.enter = tacBestEnt(B, s, B.bf, e.c, false, p) === e;
  return o;
})()`);
check('470. 防火巷只能走人：不能停車、架梯、過渡射水，後門可以走過去破壞並進入；隔著防火巷延燒較慢', Object.values(a).every((v) => v === true), a); // prettier-ignore

const b = createAppSandbox({ seed: 4 }).run(`(() => {
  ${START}
  const o = {}, inc = go('mfire', (B) => TAC_SIDES.some((s) => tacWalled(B, s)) && TAC_SIDES.some((s) => tacAlley(B, s))), B = inc.tac;
  TAC.open = 1; TAC.id = inc.id;
  TAC.vr = { x: 0, y: 0, w: 1440, h: 900 };
  const G = tacGeo(B), P = tacNbPlan(G, B),
    hit = (r) => r[0] < G.bx + G.bw - 1 && r[0] + r[2] > G.bx + 1 && r[1] < G.by + G.bh - 1 && r[1] + r[3] > G.by + 1,
    onRoad = (r) => TAC_SIDES.some((s) => { const b = G.band[s], h = s === 'n' || s === 's';
      return B.sd[s].road && (h ? r[1] < b[1] + b[3] - 2 && r[1] + r[3] > b[1] + 2 : r[0] < b[0] + b[2] - 2 && r[0] + r[2] > b[0] + 2); });
  o.lots = P.lots.length > 20;
  // 屋頂不壓到現場、不壓到路、不壓到緊鄰現場的防火巷
  o.clear = !P.lots.some((q) => hit(q.r)) && !P.lots.some((q) => onRoad(q.r));
  const near = P.lanes.filter((q) => q.near).map((q) => q.r);
  o.alley = near.length > 0 && !P.lots.some(({ r }) => near.some((n) => r[0] < n[0] + n[2] - 1 && r[0] + r[2] > n[0] + 1 && r[1] < n[1] + n[3] - 1 && r[1] + r[3] > n[1] + 1));
  o.same = JSON.stringify(P) === JSON.stringify(tacNbPlan(G, B));
  // 人站在防火巷裡，不踩到鄰房
  const s = TAC_SIDES.find((x) => tacAlley(B, x)), p = tacStage(G, s, 0, B), g = G.nb[s].gap;
  o.stand = s === 'n' ? p[1] > G.by - g : s === 's' ? p[1] < G.by + G.bh + g : s === 'w' ? p[0] > G.bx - g : p[0] < G.bx + G.bw + g;
  return o;
})()`);
check('471. 鄰棟畫成屋頂：不壓到現場、道路與防火巷，人站在巷子裡', Object.values(b).every((v) => v === true), b); // prettier-ignore
