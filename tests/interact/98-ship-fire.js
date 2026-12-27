// 船舶火警：碼頭地點、船型與船員、積水與沉船、海巡射水的利弊、船主反應；海巡署南部分署頁面與快速戰術情境
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.entries(r).every(([k, v]) => k === 'n' || v === true);
/** 開一場固定種子的船舶火警 */
const OPEN = `
  const open = (ves, from) => {
    for (let s = from || 1; s < 60; s++) {
      quickStart('ship', s);
      const i = findInc(QT.inc);
      if (i && i.pm.ves === ves) return i;
    }
  };
  const run = (inc, sec, fn) => { for (let i = 0; i < sec * 10 && S.inc.includes(inc); i++) { if (fn) fn(i / 10); step(0.1); } };
`;

const site = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {}, seen = {}, bad = [];
  for (let s = 1; s <= 14; s++) {
    quickStart('ship', s);
    const i = findInc(QT.inc), B = i && i.tac;
    if (!B || !B.ship) { bad.push(s); continue; }
    const v = TAC_SDV[B.ship.sea], c = i.pm.crew;
    seen[i.pm.ves] = 1;
    // 外海側真的是海、碼頭在對面；漁港才有漁船；人車只能從碼頭側上船
    if (!seaCell(i.x + v[0], i.y + v[1]) || B.ship.quay !== SHIP_OPP[B.ship.sea]) bad.push([s, 'sea']);
    if ((i.pm.ves === 'fish') !== shipAtFishPort(i.x, i.y) || !i.addr.includes('碼頭')) bad.push([s, 'port']);
    if (B.ents.some((e) => e.side !== B.ship.quay)) bad.push([s, 'ent']);
    if (!(c.fr > 0 && c.fr <= c.n) || !SHIP_NAT.includes(c.nat)) bad.push([s, 'crew']);
    if (!B.cells.some((x) => x.f < B.bf && x.h > 0.4) || i.cga !== CGA_ST.going) bad.push([s, 'fire']);
  }
  o.sites = !bad.length || bad;
  o.both = !!seen.fish && !!seen.cargo;
  // 沒指定地點的船舶火警也一定靠在海邊
  titleStageReset(3);
  S.side = '';
  const L = [];
  for (let n = 0; n < 6; n++) { const i = spawn({ k: 'ship' }); if (i) L.push(!!shipSeaSide(i.x, i.y) && i.nm.startsWith('船舶火警（')); }
  o.any = L.length > 2 && L.every(Boolean);
  return o;
})()`);
check('295. 船舶火警：一定靠在海邊碼頭，漁港是漁船、商港是貨輪，只有碼頭側能上船，船員名冊有外籍船員', all(site), site);

const water = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('fish'), B = inc.tac, sh = B.ship;
  run(inc, 12);
  // 水只進不出就會歪，抽水會退；漁船比貨輪載得少
  sh.wt = 0.5;
  tacShipPump(inc, B, 'fd');
  sh.pump.fd.t = 0.01;
  const a = sh.wt;
  for (let i = 0; i < 100; i++) tacShipWater(inc, B, 0.1);
  o.pump = sh.out > 0 && (sh.wt < a || sh.ln > sh.out);
  o.cap = SHIP_CAP.fish < SHIP_CAP.cargo && tacShipList({ wt: 1 }) > tacShipList({ wt: 0.3 });
  // 傾斜太大不再上船，安全官把人撤下來
  const q = B.sq.find((x) => x.ty === 'pump');
  sh.wt = 0.7;
  o.refuse = tacRefuse(B, q, 'search', B.bf, B.L.ent[sh.quay]).includes('傾斜');
  // 沉船：船上的人落水、火熄滅、之後不能再上船
  sh.wt = 0.2;
  q.f = B.bf; q.c = B.L.ent[sh.quay]; q.task = 'search';
  sh.wt = 1.01;
  tacShipWater(inc, B, 0.1);
  o.sunk = sh.sunk === 1 && sh.fell >= 1 && q.f < 0 && (q.inj === 1 || q.down > 0) && !B.cells.some((x) => x.h > 0) && B.ev.some((e) => e.s.startsWith('船沉沒'));
  o.no = tacRefuse(B, q, 'search', B.bf, 0).includes('沉');
  run(inc, 90, () => { if (B.sq.some((x) => x.f >= 0 && x.ty !== 'robot' && !x.down)) o.back = '又有人回到沉船上'; });
  o.end = !!B.report && inc.pm.shipEnd.sunk === 1 && ['sad', 'complain'].includes(inc.pm.shipEnd.own) && B.report.notes.some((s) => s.includes('沉船時還有')) && B.report.sum.some((r) => r[0] === '船體' && r[1] === '沉沒') && B.report.sum.some((r) => r[0] === '船主' && r[1]);
  return o;
})()`);
check('296. 船舶火警的積水：抽水會退、傾斜太大拒絕上船、沉船時船上的人落水受傷，報告寫明原因', all(water), water);

const guard = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('cargo'), B = inc.tac, sh = B.ship;
  o.off = !tacShipCgSet(inc, B, 'fire', 'ply');
  inc.cga = CGA_ST.here;
  tacShipCgArrive(inc, B);
  sh.cg.ask = 0;
  // 船上有人：照規矩只冷卻或不射；對火射水把煙熱推到碼頭側
  const q = B.sq.find((x) => x.ty === 'pump');
  q.f = B.bf; q.c = B.L.ent[sh.quay]; q.task = 'search';
  o.best = tacShipCgBest(B) !== 'fire';
  const sea = B.L.N.find((n) => n.ty === 'room' && n.edge.includes(sh.sea) && !n.edge.includes(sh.quay) && tacK(B, B.bf, n.c) !== 'deck'),
    land = B.L.N.find((n) => n.ty === 'room' && n.edge.includes(sh.quay) && !n.edge.includes(sh.sea) && tacK(B, B.bf, n.c) !== 'deck'),
    x = tacCel(B, B.bf, sea.c), y = tacCel(B, B.bf, land.c);
  x.h = 0.8; y.h = 0; y.s = y.gh = 0;
  o.set = tacShipCgSet(inc, B, 'fire', 'ply') && sh.cg.m === 'fire' && B.ev.some((e) => e.s === '海巡對火射水');
  sh.cg.jet = 1;
  for (let i = 0; i < 60; i++) tacShipCgFire(inc, B, 0.1);
  o.push = x.h < 0.8 && y.s > 0.1 && y.gh > 0.1;
  const w0 = sh.wt;
  for (let i = 0; i < 50; i++) tacShipWater(inc, B, 0.1);
  o.wet = sh.wt > w0;
  // 冷卻船殼：上層被鋼板燒起來的速度慢很多
  const up = (m) => { sh.cg.m = m; for (const c of B.cells) c.h = c.f < B.bf ? 0.9 : 0; for (let i = 0; i < 40; i++) tacShipHeat(B, 1); return B.cells.reduce((s, c) => s + (c.f === B.bf ? c.h : 0), 0); };
  const hold = up('hold'), cool = up('cool');
  o.cool = hold > 0 && cool < hold * 0.8;
  // 火滅了就停，不會一直說要冷卻船殼
  for (const c of B.cells) c.h = 0;
  sh.cg.m = 'hold'; sh.cg.by = 'cg'; sh.cg.aiT = 0;
  const n0 = B.ev.length;
  for (let i = 0; i < 300; i++) tacShipCg(inc, B, 0.1);
  o.quiet = B.ev.length === n0 && sh.cg.m === 'hold';
  // 默契不夠、沒人回答時自己決定：看得到火就打，歪得厲害就停、抽掉一半才再開；火都在水線下只冷卻
  const sv = syncEnsure().cga.v;
  S.sync.cga.v = 20;
  const own = (up, wt) => { for (const c of B.cells) c.h = c.f < B.bf ? 0.6 : up; sh.wt = wt; return tacShipCgOwn(B); };
  o.own = [own(0.5, 0.1), own(0.5, 0.8), own(0.5, 0.5), own(0.5, 0.3), own(0, 0.3)].join() === 'fire,hold,hold,fire,cool';
  S.sync.cga.v = sv;
  // 親自指揮時，海巡到場跳出決策；選了就照做
  const pl = B.played, m0 = [sh.cg.m, sh.cg.by];
  B.played = 1; B.dec = null; B.decd = {};
  const askd = tacShipCgDecide(inc, B) && B.dec.id === 'shipcg' && B.dec.opts.length === 4 && B.dec.opts[3][0] === '交給艇長判斷';
  tacDecPick(inc, B, 0);
  o.dec = askd && sh.cg.m === 'cool' && sh.cg.by === 'ply' && !B.dec;
  B.played = pl; [sh.cg.m, sh.cg.by] = m0; paused = false;
  // 船歪了、海巡還在對火射水：先問要不要停水；幫浦都架好了也要問
  const pm0 = sh.pump, wt1 = sh.wt;
  sh.pump = { fd: { t: 0, on: 1 }, cg: { t: 0, on: 1 } }; sh.wt = 0.5;
  B.played = 1; B.dec = null; B.decd = {}; sh.cg.m = 'cool';
  tacShipTiltAsk(inc, B);
  const tNo = !B.dec;
  sh.cg.m = 'fire';
  tacShipTiltAsk(inc, B);
  const tAsk = B.dec && B.dec.id === 'shiptilt' && B.dec.opts[0][0].includes('停水');
  tacDecPick(inc, B, 0);
  o.tilt = tNo && tAsk && sh.cg.m === 'cool';
  sh.pump = pm0; sh.wt = wt1; B.played = pl; [sh.cg.m, sh.cg.by] = m0; paused = false;
  // 隔壁漁船：外海側有火會烤到起火；巡防艇拖船時不能射水，拖開後就沒事
  const nb0 = sh.nbs, cs = B.cells.map((c) => c.h);
  sh.nbs = [{ k: 'raft', i: 0, p: 0, burn: 0, h: 0.9 }];
  for (const c of B.cells) c.h = 0.8;
  sh.cg.m = 'hold';
  for (let i = 0; i < 100; i++) tacShipRaft(inc, B, 0.1);
  const lit = sh.nbs[0].burn > 0;
  const nb = { k: 'raft', i: 0, p: 0, burn: 0, h: 0 };
  sh.nbs = [nb];
  for (const c of B.cells) c.h = 0;
  const tow = tacShipTow(inc, B, 'cg') && !tacShipCgSet(inc, B, 'cool', 'ply');
  for (let i = 0; i < 700 && !nb.gone; i++) tacShipRaft(inc, B, 0.1);
  o.raft = lit && tow && nb.gone === 1 && !nb.burn && tacShipCgSet(inc, B, 'hold', 'ply');
  sh.nbs = nb0; [sh.cg.m, sh.cg.by] = m0;
  // 射水空檔：船上沒人、外海側還在燒時問一次；答應就先射水、自動編組不上船，火壓下來就停
  const sq0 = B.sq.map((z) => [z.f, z.tf]), vc0 = B.cells.map((c) => [c.vic, c.rep]), ms0 = sh.miss, wt0 = sh.wt;
  for (const z of B.sq) if (z.f >= 0 || z.tf >= 0) { z.f = -1; z.tf = -1; }
  for (const c of B.cells) { c.vic = c.rep = 0; c.h = c.f < B.bf ? 0 : 0.6; }
  // 點名：還在船上走動的不算有下落；自己走下船的算（不會因為沒列在救出人數就一直等）
  const cv0 = B.civs;
  sh.miss = 3;
  B.civs = [{ state: 'evac', f: B.bf, c: 0 }];
  o.self = !tacShipCount(B);
  B.civs = [{ state: 'rescued', f: B.bf, c: 0 }];
  o.self = o.self && tacShipCount(B);
  sh.wt = 0.1; sh.cg.m = 'cool'; sh.cg.win = sh.cg.winT = sh.cg.winN = 0; sh.cg.winE = null;
  B.played = 1; B.dec = null; B.decd = {};
  for (let i = 0; i < 140 && !B.dec; i++) tacShipWin(inc, B, 0.1);
  const wAsk = B.dec && B.dec.id === 'shipwin';
  tacDecPick(inc, B, 0);
  const wGo = sh.cg.m === 'fire' && sh.cg.win > 0 && tacShipHow(B).how.includes('停水');
  tacAIRun = 1;
  const wNo = tacShipRefuse(B, B.sq.find((x) => x.ty === 'pump'), 'attack', B.bf, 0, [[B.bf, 0]]).includes('停水');
  tacAIRun = 0;
  for (const c of B.cells) c.h = 0;
  tacShipWin(inc, B, 0.1);
  o.win = wAsk && wGo && wNo && sh.cg.m === 'cool' && !sh.cg.win;
  B.sq.forEach((z, i) => ([z.f, z.tf] = sq0[i])); B.cells.forEach((c, i) => ([c.vic, c.rep] = vc0[i])); sh.miss = ms0; B.civs = cv0; sh.wt = wt0;
  B.played = pl; paused = false; [sh.cg.m, sh.cg.by] = m0;
  B.cells.forEach((c, i) => (c.h = cs[i]));
  // 封艙灌泡沫：機艙有人就不行；封艙期間不准下去、火慢慢悶熄，之後才能再進去
  const pq = B.sq.find((x) => x.ty === 'pump' && x !== q), keep = B.cells.map((c) => [c.h, c.vic, c.rep]), f0 = q.f;
  for (const c of B.cells) { c.vic = c.rep = 0; c.h = c.f < B.bf ? 0.9 : 0; }
  if (B.sys && B.sys.co2) B.sys.co2.on = 0;
  sh.wt = 0.1;
  q.f = 0;
  const busy = tacShipSealTog(inc, B) === false && !sh.seal;
  q.f = f0;
  for (const z of B.sq) if (z.f >= 0 && z.f < B.bf) { z.f = -1; z.side = sh.quay; }
  const go = tacShipSealTog(inc, B, 1), no2 = tacShipRefuse(B, pq, 'attack', 0, 0, [[0, 0]]).includes('封艙');
  for (let i = 0; i < 1700 && sh.seal; i++) tacShipSealStep(inc, B, 0.1);
  o.seal = busy && go && no2 && !sh.seal && sh.sealed === 1 && tacShipLow(B) < 0.5 && !tacShipRefuse(B, pq, 'attack', 0, 0, [[0, 0]]).includes('封艙');
  B.cells.forEach((c, i) => ([c.h, c.vic, c.rep] = keep[i]));
  // 船長說得出哪幾間上鎖，問了就拿到鑰匙
  const cb = B.L.N.find((n) => n.ty === 'room' && n.nb.some((o2) => B.L.N[o2].ty === 'hall') && tacK(B, B.bf, n.c) === 'cabin'),
    hl = cb.nb.find((o2) => B.L.N[o2].ty === 'hall');
  B.lk.add(tacDK(B, B.bf, cb.c, hl));
  o.lock = tacShipCiv(inc, B, 'lock').includes(tacNm(B, B.bf, cb.c)) && B.lk.size === 0 && tacShipCiv(inc, B, 'lock').startsWith('艙門都沒鎖');
  o.words = !/屋頂|樓/.test(tacShipWords(B, '頂樓樓梯間屋頂出入口已開啟，上樓搜房間')) && tacShipWords({}, '屋頂') === '屋頂';
  // 還有人找不到就不算點完名（自動編組不放 CO₂）；知道在哪裡才算
  for (const c of B.cells) c.vic = c.rep = 0;
  B.civs = []; B.resc = B.lost = 0; sh.miss = 1;
  const v = B.cells.find((c) => c.k === 'cabin');
  v.vic = 1;
  const no = tacShipCount(B);
  v.rep = 1;
  o.count = !no && tacShipCount(B);
  o.ui = tacShipHTML(inc, B).includes('data-tshcg="cool"') && tacShipHTML(inc, B).includes('data-tshpump');
  return o;
})()`);
check(
  '297. 海巡射水：到場前不能指定；對火射水壓外海側但把煙熱推向碼頭、水留在船上；冷卻船殼減慢導熱',
  all(guard),
  guard,
);

const own = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, c = {};
  const inc = { id: 1, k: 'ship', pm: {}, log: [], t0: 0 };
  const base = () => { S.rep = Object.assign({}, S.rep); };
  for (let i = 0; i < 200; i++) { shipOwner(inc, { ves: 'fish', sunk: 1, dmg: 0.2 }); c[inc.pm.shipEnd.own] = (c[inc.pm.shipEnd.own] || 0) + 1; }
  // 船沒燒多少卻沉了：大多體諒，少數陳情；燒得很重才沉不怪你；保住船會道謝
  o.most = c.sad > c.complain && c.complain > 20 && c.sad + c.complain === 200;
  shipOwner(inc, { ves: 'cargo', sunk: 1, dmg: 0.7 });
  o.forgive = inc.pm.shipEnd.own === 'forgive';
  shipOwner(inc, { ves: 'cargo', sunk: 0, dmg: 0.1 });
  o.thanks = inc.pm.shipEnd.own === 'thanks';
  // 沒進戰術畫面也有結果
  const q = { id: 2, k: 'ship', pm: { ves: 'cargo' }, log: [], t0: 0, cga: CGA_ST.here };
  shipClose(q);
  o.strat = !!q.pm.shipEnd && !!q.pm.shipEnd.say;
  // 大地圖上可以指定射水方式：登船前對火射水最快，登船後反而拖慢
  const w = { id: 3, k: 'ship', pm: { ves: 'cargo' }, log: [], t0: 0, cga: CGA_ST.here, work: 0, dur: 100 };
  cgaModeSet(w, 'fire');
  const early = cgaWork(w);
  w.work = 60;
  o.mode = w.cgaM === 'fire' && early > 1.2 && cgaWork(w) < 1 && w.log.length > 0 && cgaModeHTML(w).includes('data-ext="cga:cool"');
  cgaModeSet(w, 'cool');
  o.mode2 = cgaWork(w) > 1 && w.log.length > 1;
  o.n = c;
  return o;
})()`);
check('298. 船主反應：船損輕卻沉了大多體諒、少數向議員陳情；燒得很重才沉不怪消防；保住船會道謝', all(own), own);

const hq = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  syncEnsure();
  o.page = PLACE.cga && PLACE.cga.html(LMK.find((m) => m.t === 'cga') || LMK[0]).includes('海巡署南部分署');
  const h = cgaHqHTML(LMK.find((m) => m.t === 'cga') || LMK[0]);
  o.sync = h.includes('協作默契') && h.includes('data-syncdrill="cga"');
  // 通報後過一段時間到場，默契越高越快，合作一次默契增加
  const eta = (v) => { S.sync.cga.v = v; const i = spawn({ k: 'ship' }); if (!i) return 0; i.cga = 0; const r = rng; cgaCall(i); return [i, i.cgaT]; };
  const a = eta(90), v0 = syncVal('cga');
  o.call = a[0].cga === CGA_ST.going && a[1] > 0 && Array.isArray(a[0].cgaP);
  for (let i = 0; i < 700 && a[0].cga === CGA_ST.going; i++) cgaStep(a[0], 0.1);
  o.here = a[0].cga === CGA_ST.here && syncVal('cga') > v0;
  const hi = syncMult('cga'); S.sync.cga.v = 20;
  o.mult = syncMult('cga') > hi;
  o.list = cgaHqHTML(LMK.find((m) => m.t === 'cga') || LMK[0]).includes('已到場');
  return o;
})()`);
check('299. 海巡署南部分署：點建築看默契與通報中的案件，默契越高到場越快，合作與演練會累積', all(hq), hq);
