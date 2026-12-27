// 警察、海巡自主輕搜救：默契門檻、只走得到的地形、交接與待命、岸際與巡防艇
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.values(r).every((v) => v === true);
/** 開一場指定案類、指定默契的聯合搜救；消防先不動作，只看警察與海巡 */
const OPEN = `
  const open = (k, v, ok) => {
    const Q = QUICK.coop, ks = Q.ks, sync = Q.sync, wh = Q.where;
    Q.ks = [k]; Q.sync = v;
    Q.where = k === 'search' ? (x, y) => zoneOf(x, y) === 'forest' : (x, y) => !!cgaSeaAt(x, y);
    let i = null;
    for (let s = 1; s < 40; s++) { quickStart('coop', s); i = findInc(QT.inc); if (i && i.tac && (!ok || ok(i.tac))) break; i = null; }
    Q.ks = ks; Q.sync = sync; Q.where = wh;
    return i;
  };
  const run = (i, sec, fn) => { for (let n = 0; n < sec * 10 && !i.tac.done; n++) { step(0.1); if (fn && fn()) return true; } return false; };
  tacAI = () => {};
`;

const gate = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 50：到場只做管制；60：開口才幫；80：自己動；92：兩組
  let i = open('search', { pol: 50 });
  run(i, 25);
  o.low = i.pol === POL_ST.here && !i.tac.ps.T.length && /默契 55 以上/.test(tacPsHTML(i, i.tac)) && !/data-tps/.test(tacPsHTML(i, i.tac));
  tacPsTog(i, i.tac, 'pol');
  run(i, 1);
  o.lowNo = !i.tac.ps.T.length;
  i = open('search', { pol: 60 });
  run(i, 25);
  o.mid = !i.tac.ps.T.length && /請他們幫忙找/.test(tacPsHTML(i, i.tac));
  tacPsTog(i, i.tac, 'pol');
  run(i, 1);
  o.ask = i.tac.ps.T.length === 1;
  i = open('search', { pol: 80 });
  run(i, 25);
  o.auto = i.tac.ps.T.length === 1;
  // 待命：退回外圍、離開；再請就回來
  tacPsTog(i, i.tac, 'pol');
  o.hold = run(i, 60, () => !i.tac.ps.T.length);
  tacPsTog(i, i.tac, 'pol');
  run(i, 1);
  o.again = i.tac.ps.T.length === 1;
  i = open('search', { pol: 92 });
  run(i, 25);
  o.two = i.tac.ps.T.length === 2;
  // 默契十足時，協尋案件不必另外轉報；要破壞的案件不算
  o.call = polNeedsAuto({ k: 'search', pm: {} }) && !psFits({ k: 'collapse' }, 'pol') && !psFits({ k: 'ship' }, 'cga') && !psFits({ k: 'search', train: 1 }, 'pol');
  S.sync.pol.v = 50;
  o.callNo = !polNeedsAuto({ k: 'search', pm: {} });
  return o;
})()`);
check('380. 默契不夠只做管制、55 以上開口才幫、75 以上自己分區找，可以請他們待命', all(gate), gate);

const land = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {}, bad = [];
  let esc = false, both = false;
  const i = open('search', { pol: 92 }), B = i.tac;
  // 一個走得動的人在林地，一個在溪溝
  for (const x of B.cells) x.hid = 0;
  const w = B.cells.find((x) => B.L.N[x.c].kind === 'woods'), rv = B.cells.find((x) => B.L.N[x.c].kind === 'ravine');
  w.vic = 1; w.vh = 0.85; w.rep = 1; rv.vic = 0; rv.hid = 1; rv.vh = 0.8; B.vtot = 2;
  run(i, 240, () => {
    for (const p of B.ps ? B.ps.T : []) {
      if (p.c >= 0 && !tacPsWalk(B, p.c)) bad.push(p.c);
      if (p.st === 'esc') { esc = true; if (tacScReadyDone(B)) bad.push('done'); }
    }
    const L = B.ps ? B.ps.T.filter((p) => p.st === 'look').map((p) => p.tc) : [];
    if (new Set(L).size < L.length) both = true;
    return false;
  });
  o.walk = !bad.length || bad;
  o.esc = esc && w.vic === 0 && B.resc === 1;
  o.split = !both;
  // 走得到的都看過，溪溝與斷崖留給消防
  o.seen = B.cells.filter((x) => x.ty === 'room').every((x) => (x.sl >= 1) === TAC_PS_LAND.has(B.L.N[x.c].kind)) && rv.hid === 1 && !B.done;
  // 失溫的人不讓他走，只陪著保暖
  w.vic = 1; w.vh = 0.7; w.hypo = 1; w.rep = 1;
  run(i, 40);
  o.stay = (w.vic === 1 && w.vh > 0.63 && B.ps.T.some((p) => p.st === 'help' && p.c === w.c)) || [w.vic, w.vh, w.c, B.done, B.ps.T];
  // 存讀檔不會壞
  o.json = JSON.stringify(B.ps) === JSON.stringify(JSON.parse(JSON.stringify(B.ps)));
  return o;
})()`);
check('381. 員警只走步道、林地與山屋，走得動的帶出來、失溫的陪著，溪溝斷崖留給消防', all(land), land);

const sea = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const clear = (B) => { for (const x of B.cells) { x.vic = 0; x.sub = 0; x.hid = 0; x.drift = 0; } };
  const put = (B, x) => { x.vic = 1; x.vh = 0.8; x.rep = 1; B.vtot = 1; };
  const near = (B) => B.cells.find((x) => B.L.N[x.c].kind === 'surf' && tacWAdjShore(B, x.c) !== null);
  // 海巡：岸巡拋繩拉人、巡防艇在外側撈人
  let i = open('mob', { pol: 50, cga: 80 }, (B) => near(B) && tacPsOuter(B).length > 1), B = i.tac;
  clear(B); put(B, near(B));
  o.shore = run(i, 90, () => B.resc === 1) && !B.sq.some((q) => q.task === 'throw');
  i = open('mob', { pol: 50, cga: 80 }, (b) => tacPsOuter(b).length > 1); B = i.tac;
  clear(B); put(B, tacCel(B, 0, tacPsOuter(B)[1]));
  let pick = 0, off = 0;
  o.boat = run(i, 120, () => { for (const p of B.ps ? B.ps.T : []) { if (p.st === 'pick') pick = 1; if (p.kd === 'boat' && p.c >= 0 && !tacPsOuter(B).includes(p.c)) off = 1; } return B.resc === 1; }) && pick === 1 && !off;
  // 警方：只拋救生圈，人不再漂走，等消防來拉
  i = open('mob', { pol: 80, cga: 50 }, near); B = i.tac;
  clear(B); const x = near(B); put(B, x);
  o.ring = run(i, 90, () => B.cells.some((c) => c.buoy)) && B.resc === 0;
  const h = B.cells.find((c) => c.buoy);
  run(i, 60);
  o.stay = !!h && h.vic === 1 && !B.ps.T.some((p) => p.ag === 'cga');
  // 水下的人他們不碰，只問出落水位置
  clear(B); const y = near(B); y.vic = 1; y.sub = 1; y.vh = 0.8;
  o.sub = run(i, 150, () => B.water.wit === 1) && y.vic === 1 && y.sub === 1;
  // 大地圖：默契十足時處置較快，開了戰術畫面就不重複加成
  const c = { k: 'shore', pol: POL_ST.here, cga: CGA_ST.here, pm: {} };
  S.sync.pol.v = S.sync.cga.v = 80;
  o.work = psWork(c) > 1.2 && psWork({ ...c, tac: B }) === 1;
  S.sync.pol.v = S.sync.cga.v = 60;
  o.workNo = psWork(c) === 1;
  return o;
})()`);
check('382. 岸巡拋繩救人、巡防艇在外側撈人，員警拋救生圈穩住，水下留給消防', all(sea), sea);
