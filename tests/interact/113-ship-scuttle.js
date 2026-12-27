// 船舶火警的沉船戰術：解纜、拖離、灌水的先後，斷纜與漂船的後果，評等與船主反應
'use strict';
const { check, createAppSandbox } = require('./harness');

const all = (/** @type {Record<string, any>} */ r) => Object.entries(r).every(([k, v]) => k === 'n' || v === true);
/** 開一場固定種子的船舶火警：船員都已下船、沒有隔壁船 */
const OPEN = `
  const open = (ves) => {
    for (let s = 1; s < 60; s++) {
      quickStart('ship', s);
      const i = findInc(QT.inc);
      if (!i || i.pm.ves !== ves) continue;
      const B = i.tac;
      B.ship.nbs = [];
      B.civs = [];
      for (const x of B.cells) x.vic = x.hid = 0;
      return i;
    }
  };
  const run = (inc, sec, end) => { for (let i = 0; i < sec * 10 && S.inc.includes(inc); i++) { if (end && end()) return true; step(0.1); } return !end; };
  const here = (inc) => { inc.cga = CGA_ST.here; run(inc, 0.2); inc.tac.ship.cg.ask = 0; };
  const click = (inc, v) => tacShipSkClick(v, inc, inc.tac);
`;

const off = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('cargo'), B = inc.tac, sh = B.ship;
  here(inc);
  run(inc, 25);
  // 決定沉船之前沒有解纜指令
  o.hide = !tacShipSkHTML(inc, B).includes('data-tshsk="cut"') && tacShipSkHTML(inc, B).includes('data-tshsk="go"');
  o.no = !tacShipCut(inc, B) && !tacShipTug(inc, B, 'cg', 1) && !tacShipFillTog(inc, B, 1);
  click(inc, 'go');
  o.show = ['cut', 'cg', 'fill', 'stop', 'back'].every((k) => tacShipSkHTML(inc, B).includes('data-tshsk="' + k + '"'));
  o.refuse = tacRefuse(B, B.sq.find((q) => q.ty === 'pump'), 'search', B.bf, 0).includes('沉船') || tacShipAboard(B).length === 0;
  o.leave = run(inc, 90, () => !tacShipAboard(B).length);
  // 貨輪救生艇拖不動；接拖帶、解纜、拖離、灌水
  o.weak = tacShipTugWhy(B, 'boat').includes('貨輪');
  click(inc, 'cg');
  o.nojet = !tacShipCgSet(inc, B, 'fire', 'ply');
  o.hook = run(inc, 20, () => sh.tug.t <= 0) && tacShipDist(B) === 0;
  tW = 1000; tH = 700;
  const y0 = tacGeo(B);
  click(inc, 'cut');
  o.cut = run(inc, 20, () => sh.cut === 1);
  click(inc, 'stop');
  o.keep = !!sh.sk;
  run(inc, 15);
  const y1 = tacGeo(B), v = TAC_SDV[sh.sea];
  o.move = (y1.bx - y0.bx) * v[0] + (y1.by - y0.by) * v[1] > 5 && tacQuayG(y1).bx === y0.bx && tacQuayG(y1).by === y0.by && tacQuayG(y0) === y0;
  o.wait = !tacShipFillTog(inc, B, 1);
  o.away = run(inc, 90, () => sh.tug.done === 1) && !sh.hit;
  o.perm = !tacShipFillTog(inc, B, 1) && tacShipPortNeed(B).includes('港外');
  click(inc, 'perm:off');
  click(inc, 'boom');
  o.ready = run(inc, 40, () => sh.port.off === 1 && sh.boom.on === 1);
  click(inc, 'fill');
  o.sunk = run(inc, 160, () => sh.sunk === 1) && sh.at === 'off' && !sh.fell && !sh.snp && !B.cells.some((x) => x.h > 0);
  run(inc, 90);
  o.rep = !!B.report && B.report.sum.some((r) => r[1] === '主動沉船，沉在港外') && B.report.notes.some((s) => s.includes('先解纜拖到港外'));
  return o;
})()`);
check('413. 沉船戰術：決定後才出現解纜等指令；接拖帶、解纜、拖到港外再灌水，碼頭不受影響', all(off), off);

const berth = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 不解纜就灌：纜繩繃緊、一條一條斷；沒清空碼頭會掃到人，清空就不會
  const go = (back) => {
    const inc = open('fish'), B = inc.tac, sh = B.ship;
    here(inc);
    run(inc, 20);
    click(inc, 'go');
    run(inc, 90, () => !tacShipAboard(B).length);
    sh.port = { berth: 1 };
    const early = [tacShipFillTog(inc, B, 1)];
    let taut = false, off = 0;
    B.played = 1; TAC.open = true; TAC.id = inc.id; B.sop = 0;
    if (back && !sh.back) click(inc, 'back');
    run(inc, 200, () => { taut = taut || tacShipTaut(sh); off = Math.max(off, sh.wt); return sh.sunk === 1; });
    return { inc, B, sh, taut, early };
  };
  const a = go(0), b = go(1);
  o.berth = a.sh.sunk === 1 && a.sh.at === 'berth' && a.taut && a.sh.snp >= 3;
  o.safe = b.sh.sunk === 1 && b.sh.snp >= 3 && !b.sh.hurt;
  // 斷纜會傷人（機率不靠運氣：固定亂數）
  const inc = open('fish'), B = inc.tac, sh = B.ship, r = rng;
  run(inc, 20);
  for (const q of B.sq) if (tacIn(q)) { q.f = -1; q.side = sh.quay; }
  B.sop = 0; B.played = 1; TAC.open = true; TAC.id = inc.id;
  const n = tacShipQuayN(B).length;
  sh.wt = 0.77; rng = () => 0;
  tacShipRope(inc, B);
  rng = r;
  o.hurt = n > 0 && sh.snp === 1 && sh.hurt === 1;
  const sc = { safe: 100, loss: 100 }, notes = [];
  sh.sk = { fill: 1 }; sh.sunk = 1; sh.dmg = 0.2; sh.at = 'berth';
  tacShipSkGrade(B, sc, notes);
  o.grade = sc.safe < 100 && sc.loss < 60 && ['還救得回來', '船席上', '纜繩斷裂'].every((s) => notes.some((x) => x.includes(s)));
  o.n = [n, a.sh.hurt || 0];
  return o;
})()`);
check('414. 不解纜就沉：纜繩繃緊後斷裂，碼頭沒淨空會傷人；船沉在船席上、還救得回來就沉都會扣分', all(berth), berth);

const drift = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  const inc = open('fish'), B = inc.tac, sh = B.ship;
  inc.cga = 0;
  run(inc, 20);
  const q = B.sq.find((x) => x.ty === 'pump');
  click(inc, 'go');
  q.f = B.bf; q.c = B.L.ent[sh.quay]; q.task = 'exit'; q.air = 1; q.fat = 0;
  // 太早解纜：船上的人回不來，船開始漂
  sh.cutT = 0.05; tacShipSail(inc, B, 0.1);
  o.early = sh.cut === 1 && sh.early >= 1 && q.hl === 0;
  for (let i = 0; i < 100; i++) tacShipSail(inc, B, 0.1);
  o.drift = tacShipLoose(B) && tacScNext(B, q) === null && tacRefuse(B, B.sq.find((x) => x.ty === 'pump' && x !== q), 'search', B.bf, 0).includes('離開碼頭');
  o.stuck = (tacShipFetch(inc, B, 20), q.f >= 0 || tacShipBoat(B));
  for (let i = 0; i < 700; i++) tacShipSail(inc, B, 0.1);
  o.hit = sh.hit === 1;
  // 海巡到了：把人接回來，追上去接拖帶
  inc.cga = CGA_ST.here; sh.cg.here = 1; sh.cg.t0 = S.t;
  for (let i = 0; i < 500 && tacShipAboard(B).length; i++) tacShipFetch(inc, B, 0.1);
  o.fetch = tacShipAboard(B).length === 0 && q.f === -1;
  o.catch = tacShipTug(inc, B, 'cg', 1) && sh.tug.t > SHIP_SK.hook;
  for (let i = 0; i < 900 && !sh.tug.done; i++) tacShipSail(inc, B, 0.1);
  o.tow = sh.tug.done === 1 && sh.dist === 1;
  // 自動照順序：從頭到沉沒不必再按
  const j = open('fish'), C = j.tac;
  here(j);
  run(j, 20);
  C.ship.nbs = [0, 1].map((i) => ({ k: 'raft', i, p: i, burn: 0, h: 0 }));
  tacShipSkGo(j, C, 'off');
  o.raft = tacShipTugWhy(C, 'cg').includes('隔壁漁船');
  o.auto = run(j, 400, () => C.ship.sunk === 1) && C.ship.at === 'off' && C.ship.nbs.every((n) => n.gone === 1) && !C.ship.early && !C.ship.snp;
  // 有人等救援就不能沉
  const k = open('fish'), D = k.tac, x = D.cells.find((c) => c.k === 'cabin');
  x.vic = x.rep = 1;
  o.vic = !tacShipSkGo(k, D) && !D.ship.sk;
  return o;
})()`);
check('415. 太早解纜：水線與舷梯中斷、船漂去撞到別的船，要靠船艇接人、接拖帶；也能照順序自動做完', all(drift), drift);

const port = createAppSandbox({ seed: 7 }).run(`(() => {
  ${OPEN}
  const o = {};
  // 船席上：還拖得走就不准，傾到拖不出去才准；港外一定准
  const inc = open('fish'), B = inc.tac, sh = B.ship;
  here(inc);
  run(inc, 20);
  click(inc, 'go');
  run(inc, 90, () => !tacShipAboard(B).length);
  const ask = (at) => { click(inc, 'perm:' + at); for (let i = 0; i < 300 && sh.port.t > 0; i++) tacShipPortStep(inc, B, 0.1); return sh.port[at]; };
  sh.wt = 0.1;
  o.no = ask('berth') === 0 && !tacShipFillTog(inc, B, 1) && tacShipSkHTML(inc, B).includes('不同意');
  o.off = ask('off') === 1 && !tacShipFillTog(inc, B, 1);
  sh.wt = 0.65;
  o.tilt = tacShipList(sh) >= SHIP_NOGO && ask('berth') === 1;
  // 攔油索：船一移動就圍不住，就定位再佈
  sh.wt = 0.1;
  o.boom = tacShipBoomGo(inc, B, 1) && sh.boom.by === 'cg';
  sh.cutT = 5;
  tacShipPortStep(inc, B, 0.1);
  o.gone = sh.boom === null && !tacShipBoomGo(inc, B, 1);
  sh.cutT = 0;
  // 沒佈就沉：油擴散，評等與信箱都反映；先佈好就圍住
  B.played = 1; TAC.open = true; TAC.id = inc.id;
  const end = (boom) => {
    sh.sunk = 1; sh.dmg = 0.6; sh.at = 'berth'; sh.boom = boom; sh.oil = sh.oilS = 0;
    for (let i = 0; i < 600; i++) tacShipPortStep(inc, B, 0.1);
    const sc = { safe: 100, loss: 100 }, notes = [];
    tacShipOilGrade(B, sc, notes);
    return [tacShipOil(sh), sc.loss, sh.oil, notes.join()];
  };
  const a = end(null), b = end({ by: 'cg', t: 0, on: 1 }), c = end({ by: 'port', t: 10, t0: 36, on: 0 });
  o.oil = a[0] === 2 && a[2] === 1 && b[0] === 0 && !b[2] && c[0] === 1 && a[1] < c[1] && c[1] < b[1] && a[3].includes('沒有佈攔油索');
  sh.boom = null;
  o.ui = tacShipHTML(inc, B).includes('data-tshsk="boom"');
  shipOwner(inc, { ves: 'fish', sunk: 1, dmg: 0.6, sk: 1, oil: 2 });
  o.mail = S.shipOwn.oil === 2;
  // 照順序：選在船席上沉、港務不准，就自己改成拖離，攔油索圍好才灌水
  const j = open('fish'), C = j.tac;
  here(j);
  run(j, 20);
  tacShipSkGo(j, C, 'berth');
  o.turn = run(j, 400, () => C.ship.sunk === 1) && C.ship.at === 'off' && C.ship.port.berth === 0 && tacShipOil(C.ship) === 0;
  return o;
})()`);
check('420. 沉船要港務同意：港外准、船席上只有拖不出去才准；沒佈攔油索油污會擴散，評等與信箱都反映', all(port), port);
