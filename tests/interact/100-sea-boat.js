// 海上船艇：巡防艇的位置與默契自主、救生艇戒護與接人、岸邊建築火警的海上射水、俯視圖畫法
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.entries(r).every(([k, v]) => k === 'n' || v === true);
const OPEN = `
  const open = (id, ok) => {
    for (let s = 1; s < 60; s++) {
      quickStart(id, s);
      const i = findInc(QT.inc);
      if (i && i.tac && (!ok || ok(i))) return i;
    }
  };
  const here = (inc) => { inc.cga = CGA_ST.here; tacShipCgArrive(inc, inc.tac); const c = tacSea(inc.tac).cg; c.ask = 0; inc.tac.dec = null; paused = false; return c; };
  const trust = (v) => { syncEnsure().cga.v = v; };
`;

const move = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('ship', (i) => i.pm.ves === 'cargo'), B = inc.tac, sh = B.ship, c = here(inc);
  sh.nb = null;
  const go = (n) => { c.tuT = 0; for (let i = 0; i < n; i++) tacSeaMove(inc, B, 0.1); };
  const sea = B.L.N.filter((n) => n.ty === 'room' && n.edge.includes(sh.sea)).sort((a, b) => tacSeaU(B, b.c) - tacSeaU(B, a.c));
  for (const x of B.cells) x.h = 0;
  const far = sea.find((n) => tacK(B, B.bf, n.c) !== 'deck' && tacSeaU(B, n.c) > 0.2) || sea[0];
  tacCel(B, B.bf, far.c).h = 0.9;
  // 生疏：不會自己跟著火跑，要指定；默契夠就自己移過去
  trust(20); c.u = c.tu = 0; c.m = 'fire'; go(80);
  o.low = c.u === 0;
  trust(80); go(80);
  o.follow = Math.abs(c.u - Math.min(0.7, tacSeaU(B, far.c))) < 0.01;
  o.sec = tacSeaSecSet(inc, B, 'a') && (go(80), Math.abs(c.u - SEA_SEC.a) < 0.01) && !tacSeaSecSet(inc, B, 'zz');
  // 離艇近的那一段壓得快
  o.near = tacSeaNear(B, sea[sea.length - 1].c) > tacSeaNear(B, sea[0].c);
  const nm = Object.values(tacSeaSecN(B)).join();
  o.nm = nm.includes('船頭') && nm.includes('船艉');
  const h = tacSeaCgHTML(inc, B);
  o.ui = ['data-tshcg="auto"', 'data-tshsec="a"', 'data-tshcg="fire"', '船員名冊'].every((s) => h.includes(s));
  return o;
})()`);
check('374. 巡防艇的位置：默契夠會跟著火勢移動、生疏的要指定位置，離艇近的那一段壓得快', all(move), move);

const heed = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('ship', (i) => i.pm.ves === 'cargo'), B = inc.tac, sh = B.ship, c = here(inc);
  B.civs = [];
  const q = B.sq.find((x) => x.ty === 'pump');
  for (const z of B.sq) { z.f = -1; z.tf = -1; }
  const fire = () => { q.f = -1; tacShipCgSet(inc, B, 'fire', 'ply'); q.f = B.bf; q.c = B.L.ent[sh.quay]; tacSeaHeed(inc, B); };
  // 射水途中有人上船：默契高的先停，普通的只問一聲，生疏的照打
  trust(80); fire();
  o.hi = c.m === 'cool';
  // 知道有人還是要打：照指示
  tacShipCgSet(inc, B, 'fire', 'ply'); tacSeaHeed(inc, B);
  o.insist = c.m === 'fire' && c.ovr === 1;
  tacShipCgSet(inc, B, 'cool', 'ply');
  trust(48); const n0 = inc.log.length; fire();
  o.mid = c.m === 'fire' && c.say === 1 && inc.log.length > n0;
  tacShipCgSet(inc, B, 'cool', 'ply');
  trust(20); fire();
  o.low = c.m === 'fire' && !c.say;
  // 交給艇長：默契高的看有沒有人在船上，默契低的看到火就打；再指定就收回
  for (const x of B.cells) { x.vic = 0; x.h = x.f >= B.bf ? 0.6 : 0; }
  sh.wt = 0.1; B.played = 1; TAC.open = true; TAC.id = inc.id;
  const own = (v) => { trust(v); tacSeaAuto(inc, B); B.sop = 0; tacShipCg(inc, B, 0.1); return c.by + c.m; };
  o.auto = own(80) === 'autocool' && own(20) === 'autofire';
  tacShipCgSet(inc, B, 'hold', 'ply');
  o.back = c.by === 'ply' && c.m === 'hold';
  // 船歪了，默契高的艇長自己先架抽水機
  sh.pump = {}; sh.wt = 0.4; trust(80); tacSeaHeed(inc, B);
  o.pump = !!sh.pump.cg;
  return o;
})()`);
check('375. 海巡依默契自主：有人上船先停水、問一聲或照打，堅持要打就照做；交給艇長後隨時可以收回', all(heed), heed);

const rib = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('ship', (i) => i.pm.ves === 'cargo'), B = inc.tac, sh = B.ship;
  const q = Object.assign({}, B.sq.find((x) => x.ty === 'pump'), { u: 'rib', ty: 'boat', cs: '測試艇', f: -1, tf: -1, task: 'idle', gear: 0, down: 0, gone: 0, carry: 0 });
  B.sq.push(q);
  for (const x of B.cells) x.vic = 0;
  const x = B.cells.find((y) => y.k === 'deck');
  x.vic = 1; x.vh = 0.9;
  o.has = tacSeaRib(B) === q;
  // 巡防艇還沒到：救生艇自己靠過去接
  let near = 0;
  for (let i = 0; i < 600 && x.vic; i++) { tacSeaPick(inc, B, 0.1); near = Math.max(near, sh.rib ? sh.rib.nr : 0); }
  o.pick = x.vic === 0 && near === 1 && B.ev.some((e) => e.s.startsWith('救生艇從外海側接走'));
  o.say = tacRibDoing(B, q) === '外海側戒護';
  // 巡防艇有空就由巡防艇去；正在對火射水就改由救生艇
  const c = here(inc);
  sh.nb = null;
  x.vic = 1; c.m = 'hold'; tacSeaPick(inc, B, 0.1);
  o.cg = sh.pk.by === 'cg';
  c.m = 'fire'; tacSeaPick(inc, B, 0.1); tacSeaPick(inc, B, 0.1);
  o.swap = sh.pk.by === 'rib';
  return o;
})()`);
check('376. 救生艇下水後在外海側戒護，會自己靠過去接退到露天甲板的船員；巡防艇有空時由巡防艇去', all(rib), rib);

const shore = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {}, bad = [];
  for (let s = 1; s <= 6; s++) {
    quickStart('shorefire', s);
    const i = findInc(QT.inc), B = i && i.tac;
    if (!B || !B.shore) { bad.push(s); continue; }
    const v = TAC_SDV[B.shore.sea];
    if (!seaCell(i.x + v[0], i.y + v[1]) || B.sd[B.shore.sea].nm !== '海面' || B.ents.some((e) => e.side === B.shore.sea)) bad.push([s, 'sea']);
    if (!i.cga) bad.push([s, 'call']);
  }
  o.site = !bad.length || bad;
  const inc = open('shorefire'), B = inc.tac;
  trust(80);
  const c = here(inc), sea = B.shore.sea;
  const n = B.L.N.find((y) => y.ty === 'room' && y.edge.includes(sea)), x = tacCel(B, B.bf, n.c);
  for (const y of B.cells) y.h = 0;
  x.h = 0.8; x.wq = 0;
  c.m = 'fire'; c.jet = 1; c.u = tacSeaU(B, n.c);
  for (let i = 0; i < 60; i++) tacShipCgFire(inc, B, 0.1);
  o.fire = x.h < 0.75 && x.wq > 0;
  // 冷卻外牆讓鄰棟受熱退下來
  const s2 = TAC_SIDES.find((s) => s !== sea && s !== B.shore.quay);
  B.exp[s2] = 0.5; c.m = 'cool'; c.by = 'ply'; c.jet = 1;
  for (let i = 0; i < 50; i++) tacShoreStep(inc, B, 0.1);
  o.cool = B.exp[s2] < 0.5;
  o.ui = tacShoreHTML(inc, B).includes('冷卻外牆') && !tacShoreHTML(inc, B).includes('船員名冊');
  const sc = { safe: 100 }, notes = [];
  c.pushT = 30; tacShoreGrade(B, sc, notes);
  o.grade = sc.safe < 100 && notes.length === 1;
  // 不在海邊的火警完全不受影響
  S.side = '';
  const far = spawn({ k: 'mfire', where: (a, b) => !shipSeaSide(a, b) });
  o.inland = !!far && !cgaNeeds(far) && !cgaJets(far);
  return o;
})()`);
check('377. 岸邊建築火警：海巡從海上到場，可冷卻外牆或對火射水；內陸火警不受影響', all(shore), shore);

const come = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('shorefire');
  const call = (v) => { trust(v); inc.cga = 0; inc.log.length = 0; cgaCall(inc, 1); return [inc.cgaT, inc.log.map((l) => l.s).join()]; };
  const a = call(80), b = call(30);
  // 默契夠：海上看到煙就自己先過來
  o.self = a[1].includes('我們在海上看到') && !b[1].includes('我們在海上看到') && a[0] < b[0];
  inc.cga = CGA_ST.here; inc.tac = null; inc.cgaM = 'fire';
  o.map = cgaMapJet(inc) === 'fire' && cgaModeHTML(inc).includes('冷卻外牆');
  inc.cgaM = 'hold';
  o.hold = cgaMapJet(inc) === '';
  return o;
})()`);
check('378. 默契夠的海巡看到岸邊冒煙會主動出港；大地圖上看得到巡防艇射水', all(come), come);

const art = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 各種大小都畫得出來，save／restore 成對
  let d = 0, n = 0;
  const g = new Proxy({}, { get: (t, k) => k === 'save' ? () => d++ : k === 'restore' ? () => d-- : k in t ? t[k] : (...a) => { n++; if (a.some((z) => typeof z === 'number' && !Number.isFinite(z))) throw new Error('NaN ' + String(k)); return { width: 10, addColorStop() {} }; }, set: (t, k, v) => ((t[k] = v), true) });
  for (const L of [12, 30, 48, 90, 200]) {
    cgaBoat(g, L); cgaBoat(g, L, { T: 1, sp: 1, aim: [0.4, -0.4] });
    ribBoat(g, L, { crew: 3, pt: 1, sp: 1, T: 1 }); ribBoat(g, L, { dry: 1, jet: 1 });
  }
  o.art = d === 0 && n > 200;
  for (const id of ['ship', 'shorefire']) {
    const inc = open(id), B = inc.tac, c = here(inc);
    for (const m of ['hold', 'cool', 'fire']) { c.m = m; c.jet = m === 'hold' ? 0 : 1; TAC.open = true; drawTac(); }
    o[id] = Number.isFinite(tacSea(B).cg.u);
  }
  return o;
})()`);
check('379. 巡防艇與救生艇俯視圖各種大小都畫得出來，兩種現場的三種射水方式都能繪製', all(art), art);
