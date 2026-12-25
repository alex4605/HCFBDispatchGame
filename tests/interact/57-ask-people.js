// 詢問現場民眾：屋主、管理員與樓下住戶站在地圖上，派一組去問才有情報；也可能沒有人可以問
'use strict';
const { check, createAppSandbox } = require('./harness');

/** 開一件指定條件的火警，現場有幾組待命的小組 */
const LIB = `
  const open = (k, ok) => {
    for (let i = 0; i < 60; i++) {
      S.inc = [];
      const inc = spawn({ k });
      if (!inc || inc.k !== k) continue;
      inc.rev = 1; inc.left = inc.max = 99999;
      for (const u of S.units) if (u.inc) Object.assign(u, { inc: null, st: 'idle', path: [] });
      for (const code of ['16', '71', '11']) {
        const u = S.units.find((x) => x.code === code && x.st === 'idle');
        Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y });
      }
      reindex(); tacOpen(inc);
      const B = inc.tac;
      B.sop = 0;
      if (ok(inc, B)) return inc;
      tacClose();
    }
    return null;
  };
  const has = (inc, id) => tacAskList(inc, inc.tac).find((p) => p.id === id);
  const talk = (inc) => inc.log.filter((l) => /^（現場/.test(l.s) && l.w === '民');
  const until = (f, n) => { for (let t = 0; t < (n || 2400) && !f(); t++) step(0.05); return !!f(); };
`;

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  ${LIB}
  const o = {};
  const inc = open('cook', (i, b) => has(i, 'owner') && b.by && b.by.gd && b.by.gd.st !== 'out' && b.vtot > 0), B = inc.tac;
  // 沒有派人去問就沒有情報
  for (let t = 0; t < 400; t++) step(0.05);
  o.quiet = talk(inc).length === 0 && !B.ocKnown && !B.cells.some((x) => x.rep) && /還沒問管理員/.test(tacByHTML(B));
  o.panel = /data-tciv="owner:"/.test(tacAskHTML(inc, B)) && /data-tciv="guard:lock"/.test(tacAskHTML(inc, B));
  drawTac();
  const hit = TAC.hits.find((h) => h.t === 'civ' && h.id === 'owner');
  // 測試殼沒有版面尺寸：手動給位置，底下墊一個房間
  Object.assign(hit, { x: 0, y: 0, w: 20, h: 20 }); TAC.hits.push({ t: 'cell', f: 0, c: 0, x: 0, y: 0, w: 20, h: 20 });
  o.map = !!hit;
  // 正要下別的指令時，不擋住底下的地面；詢問時才點得到人
  TAC.ord = 'move'; o.pass = tacSpotAt(5, 5).t === 'cell';
  TAC.ord = null; o.hit = tacSpotAt(5, 5).t === 'civ';
  // 選一組、點人：指定先問瓦斯
  until(() => B.sq.length >= 2 && B.sq.every((q) => tacReady(q)));
  const q = B.sq[0]; tacSel(B, q.u);
  o.menu = /先問瓦斯/.test(tacMenuHTML(B, tacSelList(B), hit)) && tacMenuHTML(B, tacSelList(B), hit).includes(q.cs);
  o.go = tacAskGo(inc, B, 'owner', 'gas') && q.task === 'ask';
  // 同一個人不派第二組
  o.one = !tacOrder(inc, B.sq[1], 'ask', -1, 0, 1, null, 'owner');
  const p = has(inc, 'owner');
  until(() => Object.keys(p.asked).length === 1); o.first = Object.keys(p.asked).join() === 'gas';
  o.done = until(() => q.task === 'idle') && !tacAskLeft(p).length && B.ocKnown === 1 && q.f < 0;
  o.log = talk(inc).length >= 6 && talk(inc).every((l) => l.s.startsWith('（現場屋主）'));
  o.sop = tacOrder(inc, q, 'move', -1, 0, 1) === false && q.pc === 0;
  // 管理員：走進管理室問，總機樓層才會顯示，上鎖的大門會開
  B.ents[0].lock = 1;
  q.air = 1;
  const ok = tacAskGo(inc, B, 'guard'), g = has(inc, 'guard');
  o.in = ok && until(() => q.f === g.f && q.c === g.c) && until(() => !tacAskLeft(g).length);
  o.key = !B.ents.some((e) => e.lock) && !/還沒問管理員/.test(tacByHTML(B));
  return o;
})()`);
check(
  '200. 屋主與管理員在地圖上，派一組去問才有起火點、受困者、總機樓層與鑰匙；可以指定先問哪一題',
  Object.values(a).every(Boolean),
  a,
);

const b = createAppSandbox({ seed: 9 }).run(`(() => {
  ${LIB}
  const o = {};
  // 沒有人可以問：側欄說明，指令也不出現
  const none = open('mfire', (i, B) => !tacAskList(i, B).length);
  o.none = !!none && /沒有可以詢問的人/.test(tacAskHTML(none, none.tac)) && !tacCivOn(none.tac) && !tacCmdRel(none.tac, 'ask');
  // 鄰居只知道自己看到的
  const nb = open('mfire', (i, B) => has(i, 'near') && !has(i, 'owner'));
  o.near = tacAskTopics(has(nb, 'near')).join() === 'who,fire,layout';
  tacAskAuto(nb, nb.tac);
  o.floor = !nb.tac.ocKnown && !tacCivOn(nb.tac);
  // 屋主說得出自己家裡的人，不會報錯房間
  let bad = 0, n = 0;
  for (let i = 0; i < 8; i++) {
    const v = open('mfire', (x, B) => has(x, 'owner') && B.vtot > 0), B = v.tac;
    B.cells.forEach((x) => (x.rep = 0));
    tacAsk(v, B, has(v, 'owner'), 'who', '測試');
    n++;
    if (B.cells.some((x) => x.ty === 'room' && !!x.rep !== x.vic + x.hid > 0)) bad++;
  }
  o.own = n === 8 && bad === 0;
  // 管理室進煙：管理員走到外面，問話的小組跟過去
  const inc = open('cook', (i, B) => B.by && B.by.gd && B.by.gd.st !== 'out'), B = inc.tac;
  until(() => B.sq.length && tacReady(B.sq[0]));
  const q = B.sq[0], g = has(inc, 'guard'); tacSel(B, q.u);
  tacAskGo(inc, B, 'guard'); step(0.05);
  B.by.gd.st = 'out';
  o.follow = until(() => !tacAskLeft(g).length) && q.f < 0;
  // 對方離開了：問不到人，回待命
  const l = open('mfire', (i) => has(i, 'owner'));
  until(() => l.tac.sq.length && tacReady(l.tac.sq[0]));
  tacAskGo(l, l.tac, 'owner');
  const w = l.tac.sq.find((x) => x.task === 'ask');
  l.tac.civ.ppl = []; o.left = until(() => w.task === 'idle', 800);
  o.save = JSON.parse(JSON.stringify(B.civ)).ppl.length === B.civ.ppl.length;
  return o;
})()`);
check(
  '201. 沒有人可以問、鄰居只知道一部分、屋主清楚自己家；管理員撤到外面時小組跟過去',
  Object.values(b).every(Boolean),
  b,
);
