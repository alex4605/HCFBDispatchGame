// 樓層格局與電梯：版面完整、六層以上有電梯、消防升降機真的從電梯上下樓、各樓層有差異、電梯受困用同一座井道
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 275 }).run(`(() => {
  const o = { bad: [], lift: [], names: {}, thin: 0 }, E = 1e-6;
  const over = (a, b) =>
    Math.min(a.gx + a.gw, b.gx + b.gw) - Math.max(a.gx, b.gx) > E &&
    Math.min(a.gy + a.gh, b.gy + b.gh) - Math.max(a.gy, b.gy) > E;
  for (const k of ['mfire', 'hifire', 'skyscraper', 'hospfire', 'nursing', 'dorm', 'deptfire', 'fact', 'warehouse', 'campus', 'psych', 'terror', 'lift']) {
    const nm = (o.names[k] = new Set());
    for (let i = 0; i < 60; i++) {
      const T = Object.assign({}, TACK[k]), Fa = tacRint(T.f[0], T.f[1]), inc = { k, id: i };
      const L = tacLayout(T, tacRint(T.k[0], T.k[1]), k, T.lay === 'corridor' && (Fa >= 5 || k === 'hospfire' || !!T.bed), tacLiftN(inc, T, Fa));
      nm.add(L.nm);
      const N = L.N, bad = (t) => o.bad.push(k + ' ' + L.nm + ' ' + t);
      // 每一格都鋪滿、不重疊、從樓梯走得到，四側都有入口
      const area = N.reduce((s, n) => s + n.gw * n.gh, 0);
      if (Math.abs(area - L.GW * L.GH) > 1e-4) bad('沒有鋪滿');
      for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) if (over(N[a], N[b])) bad('重疊');
      const seen = new Set([0]), qu = [0];
      while (qu.length) for (const d of N[qu.pop()].nb) if (!seen.has(d)) { seen.add(d); qu.push(d); }
      if (N[0].ty !== 'stair' || seen.size !== N.filter((n) => !n.court).length) bad('走不到');
      if (Object.keys(L.ent).length < 4) bad('缺入口');
      if (N.some((n) => n.uent && !n.nb.some((c) => N[c].ty === 'hall'))) bad('戶門不通走廊');
      // 六層以上一定有電梯，門開向走廊
      if (T.lay !== 'house' && Fa >= 6 && !L.ev.length) o.lift.push(k + ' ' + L.nm);
      for (const c of L.ev) if (N[N[c].lob].ty !== 'hall' || (T.sc !== 'lift' && N[c].nb.length)) o.lift.push(k + ' 電梯口');
    }
  }
  return { bad: [...new Set(o.bad)], lift: [...new Set(o.lift)], names: Object.fromEntries(Object.entries(o.names).map(([k, s]) => [k, s.size])) };
})()`);
check('275. 各種格局都鋪滿、不重疊、每間走得到，四側有入口', !r.bad.length, r.bad.slice(0, 8));
check('276. 六層以上都有電梯，電梯口在走廊', !r.lift.length, r.lift.slice(0, 8));
check(
  '276b. 格局夠多樣：透天 6 種、住宅大樓 8 種以上、百貨 2 種',
  r.names.mfire >= 6 && r.names.hifire >= 8 && r.names.deptfire >= 2,
  r.names,
);

const q = createAppSandbox({ seed: 277 }).run(`(() => {
  S.spawn = 1e9;
  const mk = (k) => {
    let i = null;
    for (let n = 0; n < 60 && !(i && i.k === k); n++) { if (i) S.inc.splice(S.inc.indexOf(i), 1); i = spawn({ k }); }
    sendLv(i, 2);
    for (let n = 0; n < 6000 && !i.rev; n++) step(0.1);
    return i;
  };
  const o = {}, i = mk('skyscraper');
  tacInit(i);
  const B = i.tac, lob = B.L.N[B.L.ev[0]].lob, top = tacElevTop(B), sq = B.sq.find((x) => x.ty === 'pump') || B.sq[0];
  o.elev = B.elev;
  // 沒有切到消防模式：走樓梯
  const via = () => tacPath(B, B.bf, lob, top, lob, tacPathOpt(B, sq));
  o.stairs = via().some((p) => tacStair(B, p[1]));
  B.elOn = 1;
  o.ride = via().length === 1 && via()[0][0] === top;
  // 民眾與起火層以上不搭
  o.civ = tacPath(B, B.bf, lob, top, lob, true).length > 1;
  o.top = !tacLiftHops(B, B.bf, lob).some((p) => p[0] > top);
  // 真的搭一趟：車廂跟著小組到目的樓層
  Object.assign(sq, { f: B.bf, c: lob, tf: top, tc: lob, task: 'move', mt: 0, line: 0, hl: 0, hf: null, rl: null, mk: 1, prev: null });
  const c0 = B.car[0];
  for (let n = 0; n < 400 && sq.f !== top; n++) tacSquadMove(i, B, sq, true, 0.05, 0);
  o.arrive = sq.f === top && sq.c === lob && Math.round(c0.f) === top;
  // 井道旁有煙就停用
  tacCel(B, B.bf + 1, lob).s = 0.9;
  tacElevStep(i, B, 0.05);
  o.smoke = !B.elOn;
  // 某一層打通：門的判斷、找路與火煙一致，其他樓層不變
  const L = B.L, room = (c) => L.N[c].ty === 'room' && !L.N[c].court, f = B.bf + 3;
  delete L.opF;
  for (const n of L.N) delete n.nbF;
  const a = L.N.find((n) => room(n.c) && n.wl.some(room)), b = L.N[a.wl.find(room)];
  tacFloorOpen(B, f, a, b);
  o.floor = tacNb(B, f, a.c).includes(b.c) && tacOpn(B, a.c, b.c, f) && !tacNb(B, f + 1, a.c).includes(b.c) && !tacOpn(B, a.c, b.c, f + 1);
  // 電梯受困：受困的車廂就是井道，不能拿來當消防升降機
  const j = mk('lift');
  tacInit(j);
  const C = j.tac;
  o.stuck = C.L.N[C.lift.c].ev === 1 && !C.elev && C.car[0].st === 1 && tacCel(C, C.lift.f, C.lift.c).vic > 0 && C.lk.has(tacDK(C, C.lift.f, C.lift.c, C.L.N[C.lift.c].lob));
  return o;
})()`);
check('277. 消防升降機：小組從電梯口搭到定點，民眾走樓梯，進煙就停用', q.elev && q.stairs && q.ride && q.civ && q.top && q.arrive && q.smoke, q); // prettier-ignore
check('278. 個別樓層打通只影響那一層', q.floor, q);
check('279. 電梯受困用真的井道與車廂', q.stuck, q);

const use = createAppSandbox({ seed: 280 }).run(`(() => {
  const o = { home: [], work: [], floors: [], wc: 0 };
  for (const k of ['hifire', 'cook', 'skyscraper', 'campus', 'fact'])
    for (let i = 0; i < 60; i++) {
      const T = Object.assign({}, TACK[k]), Fa = tacRint(T.f[0], T.f[1]);
      const L = tacLayout(T, tacRint(T.k[0], T.k[1]), k, Fa >= 5, tacLiftN({ k, id: i }, T, Fa)), N = L.N;
      const bs = N.filter((n) => n.kind === 'bath');
      if (bs.some((a) => a.u !== undefined && a.nb.concat(a.wl).some((c) => N[c].kind === 'bath' && N[c].u === a.u))) o.home.push(k + ' ' + L.nm);
      if (k === 'hifire' || k === 'cook') continue;
      const w = N.filter((n) => n.kind === 'wc').length;
      o.wc += w;
      if (bs.length || w > 1) o.work.push(k + ' ' + L.nm);
    }
  if (TAC_FL_OFFICE.some((x) => x[1] && x[1].includes('clinic'))) o.floors.push('門診');
  return o;
})()`);
check(
  '279b. 房間用途：同一戶沒有並排的浴室；辦公室、學校、廠房沒有浴缸，一層最多一間廁所，辦公大樓不會有門診',
  !use.home.length && !use.work.length && !use.floors.length && use.wc > 30,
  use,
);
