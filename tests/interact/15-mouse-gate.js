'use strict';
// 戰術畫面的右鍵選單（推薦行動一定做得到、做不到的寫原因）與戰略地圖的車輛進出隊動畫
const { check, createAppSandbox } = require('./harness');

const menu104 = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  S.inc = []; S.spawn = 999;
  let inc = null;
  for (let i = 0; i < 40 && !(inc && inc.k === 'mfire'); i++) { spawn({ k: 'mfire' }); inc = S.inc[S.inc.length - 1]; }
  sendLv(inc, 2); reindex(); auto(inc);
  for (let n = 0; !inc.rev && n < 20000; n++) step(0.05);
  tacInit(inc);
  for (let i = 0; i < 600; i++) step(0.05);
  tacOpen(inc);
  const B = inc.tac;
  const all = B.sq.filter((q) => !q.down);
  const hits = [];
  for (const x of B.cells) if (x.f < B.F) hits.push({ t: 'cell', f: x.f, c: x.c });
  for (const s of TAC_SIDES) hits.push({ t: 'side', s });
  // 推薦的行動不能是會被拒絕的；清單上可以做的，逐項檢查也要通過
  let rec = 0, bad = 0, can = 0, no = 0;
  for (const q of all) for (const h of hits) {
    const k = tacDefOrd(B, q, h);
    if (k) { rec++; if (tacMenuWhy(B, q, k, h)) bad++; }
    const L = tacMenuList(B, [q], h);
    can += L.can.length;
    no += L.no.length;
    if (L.no.some((x) => !x.why)) bad++;
  }
  o.rec = rec; o.bad = bad; o.can = can; o.no = no;
  o.list = rec > 20 && !bad && can > rec && no > 0;
  // 選推薦行動：小組真的接到那個命令
  const hot = hits.find((h) => h.t === 'cell' && all.some((q) => tacDefOrd(B, q, h) === 'attack')) || hits[0];
  const q1 = all.find((q) => ['attack', 'search', 'move'].includes(tacDefOrd(B, q, hot)));
  const k1 = tacDefOrd(B, q1, hot);
  tacSel(B, q1.u);
  tacMenuOpen(inc, hot, { clientX: 10, clientY: 10 }, 0, 0);
  const html = tacMenuEl.innerHTML;
  o.top = html.indexOf('data-tmenu="def"') > 0 && html.indexOf('data-tmenu="def"') === html.indexOf('data-tmenu=') && html.includes('推薦');
  tacMenuPick('def');
  o.k1 = k1; o.task = q1.task;
  o.pick = q1.task === k1 && q1.pc === 1 && !tacMenuAt && tacMenuEl.hidden === true;
  // 小組牌的選單只列不用選地點的指令
  tacMenuOpen(inc, { t: 'sq' }, { clientX: 10, clientY: 10 }, 0, 0);
  const own = [...tacMenuEl.innerHTML.matchAll(/data-tmenu="(\\w+)"/g)].map((m) => m[1]);
  o.own = own.length > 0 && own.every((k) => !TAC_NEEDT[k] && k !== 'def');
  o.close = tacMenuClose() && !tacMenuClose();
  tacClose();
  return Object.assign(o, { ok: o.list && o.top && o.pick && o.own && o.close });
})()`);
check('104. 戰術右鍵選單：第一項是做得到的推薦行動，做不到的寫原因，小組牌列出不用選地點的指令', menu104.ok, menu104);

const gate105 = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = {};
  S.inc = []; S.duties = []; reindex();
  const u = S.units.find((x) => x.st === 'idle' && x.code === '11' && SPOT[x.si].x);
  const s = SPOT[u.si];
  GATE.clear(); GATE_WAS.clear(); gateT = S.t; gateRate = 1;
  gateTick();
  // 出隊：從分隊開始、到行駛位置結束，途中每一步都很小
  u.st = 'go'; u.turn = 0; u.path = [[s.x[0], s.x[1]], [s.x[0] + 1, s.x[1]]];
  gateTick();
  o.start = !!GATE.get(u.id) && GATE.get(u.id).dir === 'out';
  const road = { cx: (s.x[0] + 0.5) * 40, cy: (s.x[1] + 0.5) * 40, hd: 0 };
  let prev = gateOutVis(u, road, 40), jump = 0;
  o.from = Math.hypot(prev.cx / 40 - s.p[0] - 0.5, prev.cy / 40 - s.p[1] - 0.5) < 0.01;
  while (GATE.get(u.id)) {
    const v = gateOutVis(u, road, 40);
    jump = Math.max(jump, Math.hypot(v.cx - prev.cx, v.cy - prev.cy));
    prev = v;
    S.t += 1 / 60;
    gateTick();
  }
  o.jump = jump;
  o.out = jump < 2 && Math.hypot(prev.cx - road.cx, prev.cy - road.cy) < 1;
  // 回隊：剛停好就開始倒車入庫，播完清掉；隔很久才更新（讀檔、切回視窗）不補播
  u.x = s.x[0]; u.y = s.x[1]; u.st = 'back'; gateTick();
  _MAP_VEH_VIS.set(u.id, { x: u.x, y: u.y, ox: 0, oy: 0, hd: 0, t: S.t });
  u.st = 'idle'; u.path = [];
  gateTick();
  o.in = !!gateIn(u);
  for (let i = 0; i < 400 && gateIn(u); i++) { S.t += 1 / 60; gateTick(); }
  o.end = !gateIn(u);
  u.st = 'go'; S.t += 60; gateTick();
  o.skip = !GATE.size;
  // 平常停在裡面的車：借用沒車的位子
  const L = [{ id: 1, h: 1 }, { id: 2, h: 0 }, { id: 3, m: 1 }];
  o.bays = gateBays(L, 2, (x) => !!x.m, (x) => !!x.h).map((x) => x.id).join() === '1,3';
  return Object.assign(o, { ok: o.start && o.from && o.out && o.in && o.end && o.skip && o.bays });
})()`);
check('105. 戰略地圖進出隊：由車庫平順併入車流、回隊倒車入庫，讀檔後不補播', gate105.ok, gate105);
