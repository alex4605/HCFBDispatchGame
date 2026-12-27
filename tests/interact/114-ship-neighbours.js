// 船舶火警：消防車從碼頭冷卻船殼，併靠的漁船與前後船席的貨輪一艘一艘被烤熱、拖開、開走
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.entries(r).every(([k, v]) => k === 'n' || v === true);
/** 開一場固定種子的船舶火警，旁邊的船由測試指定；nb 是單獨推進鄰船的狀態 */
const OPEN = `
  const open = (ves, K) => {
    for (let s = 1; s < 60; s++) {
      quickStart('ship', s);
      const i = findInc(QT.inc);
      if (!i || i.pm.ves !== ves) continue;
      const B = i.tac;
      B.ship.nbs = K.map((k, j) => ({ k, i: j, p: k === 'raft' ? j : 0, h: 0, burn: 0 }));
      B.civs = [];
      for (const x of B.cells) x.vic = x.hid = 0;
      return i;
    }
  };
  const run = (inc, sec) => { for (let i = 0; i < sec * 10; i++) step(0.1); };
  const here = (inc) => { inc.cga = CGA_ST.here; run(inc, 0.2); inc.tac.ship.cg.ask = 0; };
  const heat = (B, h) => { for (const x of B.cells) if (x.ty === 'room' && x.k !== 'deck') x.h = h; };
  const nb = (inc, sec, end) => { for (let i = 0; i < sec * 10; i++) { if (end && end()) return true; tacShipRaft(inc, inc.tac, 0.1); } return !end; };
  const quay = (B, q) => { q.f = q.nf = q.tf = -1; q.tc = q.mt = q.carry = q.tmv = 0; q.prev = q.rl = null; q.task = 'idle'; q.side = q.tside = B.ship.quay; };
`;

const cool = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('fish', ['raft']), B = inc.tac, sh = B.ship;
  run(inc, 40);
  const P = B.sq.filter((q) => q.ty === 'pump' && !q.vol), p = P[0];
  for (const q of B.sq) if (q.f >= 0) quay(B, q);
  heat(B, 0.6);
  TAC.sq = p.u;
  // 選取的小組出去射水；人在船上的不能派
  tacShipSkClick('cool:h', inc, B);
  o.go = p.task === 'cover' && p.hull === 'h' && p.f === -1 && p.pc === 1 && tacTN(B, 'cover') === '冷卻船殼';
  p.f = 0;
  o.inside = !tacShipCoolOk(B, p);
  p.f = -1;
  p.hl = p.line = 1; p.pf = 0.9;
  tacShipCoolStep(inc, B, 0.1);
  const k1 = tacShipCoolHeat(B);
  o.slow = k1 < 0.8 && k1 >= 1 - SHIP_COOL.max;
  // 水大多流回海裡：比同一條線打進船艙少很多
  const others = B.sq.filter((q) => q !== p).map((q) => [q, q.line]);
  for (const [q] of others) q.line = 0;
  tacShipWater(inc, B, 0.1);
  o.dry = sh.ln > 0 && sh.ln < 0.15;
  // 雲梯車也可以；水量較大
  const lad = B.sq.find((q) => q.ty === 'ladder');
  o.ladder = !lad || (quay(B, lad), lad.ext = 0, tacShipCoolGo(inc, B, 0, lad) && lad.hull === 0);
  o.ui = tacShipHTML(inc, B).includes('coolx:h');
  tacShipSkClick('coolx:h', inc, B);
  o.stop = p.task === 'idle' && p.hull === undefined;
  // 火滅了自己收回
  tacShipCoolGo(inc, B, 'h', p);
  heat(B, 0);
  for (const x of B.cells) x.h = 0;
  tacShipCoolStep(inc, B, 0.1);
  o.end = p.task === 'idle' && tacShipCoolHeat(B) === 1;
  return o;
})()`);
check('421. 消防車從碼頭冷卻船殼：減慢導熱、水很少流進船裡，選取的小組優先，火滅了自己收回', all(cool), cool);

const raft = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('fish', ['raft', 'raft', 'raft']), B = inc.tac, sh = B.ship, N = sh.nbs;
  here(inc);
  heat(B, 0.7);
  sh.cg.m = 'hold';
  // 沒人管：由內往外一艘一艘燒起來
  nb(inc, 400, () => N[0].burn > 0);
  o.first = N[0].burn > 0 && !N[1].burn && !N[2].burn;
  nb(inc, 600, () => N[1].burn > 0);
  o.chain = N[1].burn > 0 && !N[2].burn;
  // 一艘拖船一次只能拖一艘，先拖哪艘自己選；中間那艘比較久
  for (const n of N) n.h = n.burn = 0;
  tacShipTow(inc, B, 'cg:0');
  o.one = N[0].by === 'cg' && !tacShipTow(inc, B, 'cg:2', 1) && !N[2].by;
  o.nojet = !tacShipCgSet(inc, B, 'cool', 'ply');
  o.inner = N[0].t0 > SHIP_TOW.cg.t * syncMult('cga') * 1.5;
  for (const x of B.cells) x.h = 0;
  B.cells[0].h = 0.1;
  o.away = nb(inc, 80, () => N[0].gone === 1) && tacShipTow(inc, B, 'cg:2') && N[2].t0 < N[0].t0;
  nb(inc, 60);
  // 巡防艇轉去冷卻指定的鄰船，起火船就少了那份水
  tacShipSkClick('cgcool:1', inc, B);
  sh.cg.jet = 1;
  o.tgt = sh.cg.tgt === 1 && tacShipNbCool(B, N[1]) >= 1;
  tacShipCgSet(inc, B, 'cool', 'ply');
  o.back = sh.cg.tgt === undefined;
  return o;
})()`);
check('422. 併靠的漁船由內往外延燒；一艘拖船一次只拖一艘，先拖、先冷卻哪艘由玩家選', all(raft), raft);

const own = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 漁船船主：趕來之後從最外面那艘開始一艘一艘開走
  const inc = open('fish', ['raft', 'raft']), B = inc.tac, sh = B.ship, N = sh.nbs;
  for (const x of B.cells) x.h = 0;
  B.cells[0].h = 0.1;
  tacShipSkClick('own', inc, B);
  nb(inc, SHIP_NB.call - 5);
  o.wait = !N[0].by && !N[1].by;
  nb(inc, 10);
  o.outer = N[1].by === 'own' && !N[0].by;
  o.all = nb(inc, 90, () => N.every((n) => n.gone === 1));
  // 貨輪：救生艇拖不動，主機來不及發動，船員只能射水自保；冷卻後比較慢燒起來
  const j = open('cargo', ['bow', 'stern']), C = j.tac, M = C.ship.nbs;
  o.weak = tacShipTowWhy(C, 'boat', M[0]).includes('貨輪');
  heat(C, 0.7);
  nb(j, 60);
  const h0 = M[0].h;
  M[0].h = 0;
  tacShipOwnCall(j, C);
  C.ship.own.t = 0.05;
  nb(j, 60);
  o.self = M[0].own === 1 && !M[0].by && h0 > 0.1 && M[0].h < h0 * 0.8;
  // 起火船的火滅了，鄰船還在燒就不能結案；現場會把它打熄，不會卡住
  for (const x of C.cells) x.h = 0;
  M[1].burn = M[1].pk = 0.5;
  o.hold = !tacScReadyDone(C) && tacSceneItems(j, C).some((x) => x.tx.includes('旁邊的船'));
  o.out = nb(j, 60, () => tacScReadyDone(C)) && M[1].burn === 0;
  const sc = { loss: 90, safe: 90 }, notes = [];
  tacShipNbGrade(C, sc, notes);
  o.grade = sc.loss < 90 && notes.length === 1 && tacShipNbSum(C)[0][1].includes('燒到 1 艘');
  // 舊存檔只有一艘
  C.ship.nbs = undefined; C.ship.nb = { h: 0.3 };
  o.old = tacShipNbs(C.ship).length === 1 && C.ship.nbs[0].h === 0.3 && C.ship.nbs[0].k === 'raft';
  return o;
})()`);
check('423. 鄰船的船員：漁船船主趕來開走，貨輪只能射水自保；鄰船還在燒不能結案，舊存檔照樣能讀', all(own), own);

const ask = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 數量由船員人數決定：漁船 1～3 艘，貨輪 0～2 艘
  const F = [5, 6, 7].map((n) => tacShipNbInit(true, n, 1).length).sort();
  o.num = F.join() === '1,2,3' && !tacShipNbInit(true, 6, 0).length && [13, 14, 15, 16].map((n) => tacShipNbInit(false, n, 0).length).join() === '1,1,2,0';
  // 親自指揮時問一次，可以先拖或先冷卻
  const inc = open('fish', ['raft', 'raft']), B = inc.tac, sh = B.ship;
  here(inc);
  run(inc, 20);
  heat(B, 0.6);
  sh.nbs[0].h = 0.5; sh.cg.m = 'hold'; sh.cg.jet = 0;
  B.dec = null; B.decd = {}; B.played = 1;
  tacShipNbAsk(inc, B);
  o.ask = !!B.dec && B.dec.id === 'shipnb' && B.dec.opts[0][0].includes('海巡');
  tacDecPick(inc, B, 0);
  o.tow = sh.nbs[0].by === 'cg';
  // 畫得出來：拖離中、發燙、起火、前後船席
  tW = 1000; tH = 700; TAC.vr = { x: 0, y: 0, w: 1000, h: 700 };
  sh.nbs[1].burn = 0.5;
  const G = tacGeo(B), g = document.createElement('canvas').getContext('2d');
  tacShipRaftDraw(g, G, B, 1);
  const a = tacShipNbAt(G, B, sh.nbs[0]), b = tacShipNbAt(G, B, sh.nbs[1]);
  o.apart = Math.hypot(a.x - b.x, a.y - b.y) > a.W;
  sh.nbs = tacShipNbInit(false, 15, 0);
  tacShipRaftDraw(g, G, B, 1);
  const c = tacShipNbAt(G, B, sh.nbs[0]), d = tacShipNbAt(G, B, sh.nbs[1]);
  o.ends = Math.hypot(c.x - d.x, c.y - d.y) > c.L * 2;
  return o;
})()`);
check('424. 鄰船數量、發燙時問先拖還是先冷卻，併靠與前後船席都畫在該在的位置', all(ask), ask);
