'use strict';
// 右鍵選單、車輛進出隊動畫、惡作劇案名不外洩、出勤相關對話、第一年施政目標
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

// 惡作劇與謊報：到場查明前，派遣面板、無線電、分隊廣播都不能出現真相
const hide106 = createAppSandbox({ seed: 9 }).run(`(() => {
  const bad = [];
  let cPos = null;
  for (const c of SPAWNC) {
    for (const d of DIR) { const ax = c[0] + d[0], ay = c[1] + d[1]; if (inCity(c[0], c[1]) && cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; } }
    if (cPos) break;
  }
  const mk = (k) => makeInc(k, cPos.c, cPos.a, 'city', true, { ax: cPos.a[0], ay: cPos.a[1], F: {} });
  const ks = Object.keys(KIND).filter((k) => KIND[k].disguise);
  const said = [];
  for (const k of ks) for (let i = 0; i < 8; i++) {
    const inc = mk(k), nm = KIND[k].n;
    S.inc = [inc];
    reindex();
    const u = S.units.find((x) => x.st === 'idle' && x.code === '91');
    RADIO_DQ.set(inc.id, S.units.filter((x) => x.si === u.si && x.st === 'idle').slice(0, 2).map((x) => [x, 1]));
    radioFlushDispatch();
    const all = {
      arr: dPackages(inc, KIND[k]),
      radio: inc.log.map((e) => e.s).join('|'),
      talk: dispCaseTxt(inc),
      name: caseNm(inc),
    };
    if (!/帶隊出勤/.test(all.radio)) bad.push(k + ':no-radio');
    for (const w in all) if (all[w].includes(nm)) bad.push(k + ':' + w);
    if (/叫不醒|無意識/.test(inc.nm) && k === 'prank' && !(inc.need.some((g) => g.als) && arrFor(inc).some((x) => x[2]))) bad.push(k + ':als');
    said.push(k + '/' + all.name);
  }
  // 玩家改過「家人叫不醒」的編組，偽裝成它的惡作劇也照同一套
  arrEdit('kidunres', 'add', '11');
  let same = 0;
  for (let i = 0; i < 40 && !same; i++) {
    const p = mk('prank');
    if (p.nm === KIND.kidunres.n) same = arrText(arrFor(p)) === arrText(arrGet('kidunres')) ? 1 : 2;
  }
  arrEdit('kidunres', 'reset');
  hqArrOpen = '救護';
  const ed = hqArrHTML();
  const edOk = !ks.some((k) => ed.includes(KIND[k].n)) && ed.includes(KIND.kidunres.n);
  // 到場查明後才正名；BLS 到場就能處理，不再等 ALS
  const u = S.units.find((x) => x.st === 'idle' && x.code === '91');
  u.tp = 0;
  const p = mk('prank');
  p.need = mkItems('ems', 1, 1);
  S.inc = [p];
  u.inc = p.id; u.st = 'go'; u.x = p.ax; u.y = p.ay;
  reindex();
  arrive(u);
  const after = caseNm(p) === KIND.prank.n && !p.need.some((g) => g.als);
  return { ok: !bad.length && same === 1 && edOk && after, bad: [...new Set(bad)], same, edOk, after, said: [...new Set(said)] };
})()`);
check('106. 惡作劇與謊報：到場前 ARR、無線電與分隊廣播只顯示報案內容，到場才正名', hide106.ok, hide106);

// 出勤相關的分隊對話與第一年施政目標
const standby107 = createAppSandbox({ seed: 10 }).run(`(() => {
  const o = {};
  const cnt = (si, f) => S.units.filter((u) => u.si === si && u.code !== '警' && !u.ma && !u.hq && f(u)).length;
  const si = [...Array(S.nst).keys()].find((i) => cnt(i, (u) => !isEmsUnit(u)) >= 2 && cnt(i, isEmsUnit) >= 1);
  const us = S.units.filter((u) => u.si === si && u.code !== '警' && !u.ma && !u.hq);
  for (const u of us) { u.st = 'idle'; u.duty = null; u.inc = null; }
  const save = JSON.stringify(S.units);
  const has = (k) => STANDBY_LINES[k].some((l) => stnStandbyLines(si).includes(l));
  o.idle = !stnStandbyLines(si).length;
  // 一台消防車出去：剩下的人是一備
  const inc = { id: 77001, k: 'trash', t0: S.t, pm: {}, log: [], need: [] };
  S.inc = [inc];
  const go = (u) => { u.st = 'work'; u.inc = inc.id; u.turn = 0; };
  go(us.find((u) => !isEmsUnit(u)));
  reindex();
  o.first = has('fire') && !has('ems') && !has('none') && stnStandbyLines(si).some((l) => /一備…拜託不要響/.test(l[0]));
  us.forEach(go);
  reindex();
  o.none = has('none') && !has('fire') && !has('one') && stnStandbyLines(si).some((l) => l[0] === '好啊，都派光光。');
  inc.pm.ohca = true;
  o.grave = has('grave') && !has('none') && turnPairs(inc, true).every((x) => TURN_PAIR.grave.includes(x.l));
  inc.pm.ohca = false;
  o.bye = turnPairs(inc, false).some((x) => /買飲料/.test(x.l[0])) && !turnPairs(inc, false).some((x) => TURN_PAIR.goMeal.includes(x.l));
  // 一來一往：先講的人是出勤或留守的一方，回話的是另一方，緊接在後
  TURN_CUR.clear(); TALK_HEARD.clear();
  const A = [{ id: 'a', uid: 1, x: 0, y: 0 }], B = [{ id: 'stay0', uid: null, x: 99, y: 9 }];
  const heard = [];
  for (let t = 3000; t < 3240; t += 0.1)
    for (const b of turnTalkNow('t107', t, A, 'hi', () => [], '', { spk: B, pairs: () => turnPairs(inc, false) }))
      if (!heard.length || !heard.slice(-2).some((h) => h.s === b.s && h.x === b.x)) heard.push({ s: b.s, x: b.x });
  const P = Object.values(TURN_PAIR).flat();
  o.pairs = heard.length > 10 && heard.filter((h) => P.some((l) => l[0] === h.s)).every((h) => {
    const i = heard.indexOf(h), n = heard[i + 1];
    return !n || (n.x !== h.x && P.some((l) => l[0] === h.s && l[1] === n.s));
  });
  const all = [...Object.values(STANDBY_LINES).flat(), ...P];
  o.shape = all.every((l) => l.length <= 4 && l.every((s) => s && s.length <= 24)) && P.every((l) => l.length === 2);
  for (const u of us) { u.st = 'idle'; u.inc = null; }
  o.pure = JSON.stringify(S.units) === save;
  // 施政目標：上任第一年不會抽到新設分隊，之後才會；舊存檔重抽
  let first = 0, later = 0, three = true;
  for (let m = 0; m < TERM_MAYORS.length; m++) for (let s = 0; s < 40; s++) {
    S.seed = s;
    const g1 = termPickGoals({ n: 1, yr: 1, mayor: m }), g2 = termPickGoals({ n: 1, yr: 2, mayor: m });
    if (g1.includes('nst')) first++;
    if (g2.includes('nst')) later++;
    if (new Set(g1).size !== 3 || new Set(g2).size !== 3) three = false;
  }
  o.term = !first && later > 40 && three;
  const T = termEnsure();
  T.y.goals = ['nst', 'pub', 'mor'];
  o.old = !termEnsure().y.goals.includes('nst') && S.term.y.goals.length === 3;
  o.ok = ['idle', 'first', 'none', 'grave', 'bye', 'pairs', 'shape', 'pure', 'term', 'old'].every((k) => o[k]);
  if (!o.pairs) o.heard = heard.slice(0, 12);
  return o;
})()`);
check(
  '107. 出勤對話：一備、全隊出光、出門時一來一往，重大案件不開玩笑；第一年施政目標不列新設分隊',
  standby107.ok,
  standby107,
);

// 臨窗呼救上樓層概況、關結案報告就回指揮中心、捐贈捷徑、改裝格子只更新預覽框
const ui108 = createAppSandbox({ seed: 11 }).run(`(() => {
  const o = {};
  spawn({ k: 'mfire' });
  const inc = S.inc[S.inc.length - 1];
  inc.rev = 1; tacInit(inc);
  const B = inc.tac;
  const n0 = tacCivFloor(B, 1).n;
  B.civs = (B.civs || []).concat([
    { f: 1, c: 0, state: 'window', atWin: 1, revealed: 1, hp: 1 },
    { f: 1, c: 0, state: 'alert', atWin: 0, revealed: 0, hp: 1 },
    { f: 1, c: 0, state: 'shelter', atWin: 0, revealed: 1, hp: 1 },
    { f: 1, c: 0, state: 'rescued', atWin: 1, revealed: 1, hp: 1 },
  ]);
  const cf = tacCivFloor(B, 1);
  o.civ = cf.n === n0 + 2 && cf.win === 1;
  // 沒處理完的分區還在：只關報告；全部完成：回指揮中心
  tacOpen(inc);
  B.done = 0; tacRepClose();
  const stay = TAC.open;
  const B2 = { done: 0 };
  B.done = 1; inc.tacS = [B, B2]; tacRepClose();
  const stay2 = TAC.open;
  B2.done = 1; tacRepClose();
  o.close = stay && stay2 && !TAC.open && /戰術指揮完成|建物燒毀/.test(msg);
  // 捐贈：一件直達規劃頁，多件到秘書室且排在信箱之前
  S.donations = []; const d1 = econTryDonate(true);
  const one = hqDonGo() === 'data-doncfg="' + d1.id + '"';
  econTryDonate(true);
  const h = hqSecHTML();
  o.don = one && hqDonGo() === 'data-hqtab="sec"' && h.split('捐贈待辦').length === 2 && h.indexOf('捐贈待辦') < h.indexOf('新聞發言人') && h.split('data-doncfg').length === 3 && /捐贈車等你/.test(hqRescueHTML());
  // 改裝預覽框
  garageOpen({ mode: 'tpl', cls: '11' });
  const it = GAR.draft.items.find((x) => x.x >= 0);
  GAR.selSlot = it.slot; GAR.hover = { x: it.x, y: it.y };
  const p = garagePrevCells(), d = vehItemDim(it.slot, it.tier, it.rot);
  o.gar = p.ok && p.cells.size === d.w * d.h && p.cells.has(it.x + ',' + it.y) && !garagePrevCells(true).cells.size;
  o.ok = o.civ && o.close && o.don && o.gar;
  return o;
})()`);
check('108. 樓層概況列出臨窗呼救；處理完關報告即回指揮中心；捐贈捷徑；改裝預覽框', ui108.ok, ui108);

// 到院交接的畫面：流程順序、壅塞時間全在檢傷、移車讓出車道、離院動畫；純畫面不動模擬
const hosp109 = createAppSandbox({ seed: 12 }).run(`(() => {
  const o = {};
  const A = S.units.filter((u) => isAmb(u)).slice(0, 2);
  const H = HOSP[0], L0 = hospLay(H);
  const put = (u) => { u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = []; u.turn = 0; };
  // 走一趟流程：基本 10 秒＋壅塞 8 秒
  const u = A[0];
  put(u); hospHandStart(u, 18, 8, 0);
  hospTick();
  const seq = [], at = {}, a = HOSP_AT.get(u.id);
  for (let e = 0; e <= 18; e += 0.1) {
    u.wait = 18 - e;
    const s = hospStage(u), p = hospCar(u, a, L0, s);
    if (seq[seq.length - 1] !== s.k) seq.push(s.k);
    (at[s.k] = at[s.k] || []).push([p.x, p.y]);
  }
  o.seq = seq.join() === 'arr,off,tri,doc,sign,end';
  o.jam = Math.abs(at.tri.length * 0.1 - 9.6) < 0.3 && Math.abs(at.off.length * 0.1 - 1.4) < 0.3;
  o.move = at.tri.every((p) => p[0] === L0.slots[0]) && at.sign.every((p) => p[0] === L0.bayX);
  // 前車還在檢傷：後車停後面一格；前車移走後，新來的車可以停進同一格
  u.wait = 12;
  put(A[1]); hospHandStart(A[1], 18, 8, 0); A[1].wait = 18; hospTick();
  const behind = HOSP_AT.get(A[1].id).slot;
  A[1].st = 'idle'; hospTick(); u.wait = 1; put(A[1]); hospTick();
  o.free = behind === 1 && HOSP_AT.get(A[1].id).slot === 0 && HOSP_AT.get(A[1].id).bay !== a.bay;
  // 離院
  u.st = 'back'; u.path = [[H.x[0] - 1, H.x[1]]]; hospTick();
  o.out = HOSP_OUT.has(u.id) && !HOSP_AT.has(u.id);
  // 每間醫院都畫得出來、車位都在院區內，而且不動模擬狀態
  const s0 = JSON.stringify(S.units), r0 = RNG_ST;
  o.all = HOSP.every((h) => {
    const L = hospLay(h), Q = hospRooms(L, hospLoad(HOSP.indexOf(h)));
    hospSite(h, 60, new Set()); hospIcons(20);
    return L.slots.length >= 3 && L.bays.length >= 3 && Q.beds.length >= 4 && Q.resus.length >= 1 &&
      L.slots.every((x) => x > 2 && x < L.side) && L.bays.every((y) => y + 1.5 < L.D) &&
      L.hall.y + L.hall.h <= L.D && Q.resus.every((b) => b.x > L.door);
  });
  o.pure = JSON.stringify(S.units) === s0 && RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('109. 到院交接畫面依流程走；壅塞時間在檢傷；移車讓出急診車道；純畫面', hosp109.ok, hosp109);

// 急診車道的轉入與轉出：由南北兩邊都直接彎進入口、不開過頭；離院先上馬路再跟著實際路線，不穿越街廓
const lane110 = createAppSandbox({ seed: 13 }).run(`(() => {
  const o = { in: true, out: true, jump: true };
  const u = S.units.find((x) => isAmb(x));
  HOSP.forEach((H, hi) => {
    for (const from of [-1, 1]) {
      HOSP_AT.clear(); HOSP_OUT.clear(); HOSP_IN.clear(); _MAP_VEH_VIS.delete(u.id);
      u.st = 'hosp'; u.x = H.x[0]; u.hd = from < 0 ? Math.PI / 2 : -Math.PI / 2; u.path = [[H.x[0], H.x[1]]];
      let last = null, end = null;
      const see = (x, y, d) => { if (last && Math.hypot(x - last[0], y - last[1]) > d) o.jump = false; last = [x, y]; };
      for (let r = 1; r >= 0; r -= 0.05) {
        S.t += 0.05; u.y = H.x[1] + from * r; hospTick();
        const g = hospInVis(u, mapUnitVisual(u, 60), 60);
        if (!g) continue;
        end = [g.cx / 3 - H.p[0] * 20, g.cy / 3 - H.p[1] * 20, g.hd];
        see(end[0], end[1], 4);
        // 北來的車不會先開到入口以南再折返
        if (from < 0 && end[1] > HOSP_GATE_Y + 0.5) o.in = false;
      }
      if (!end || Math.abs(end[1] - HOSP_GATE_Y) > 0.6 || Math.abs(end[2]) > 0.2) o.in = false;
      u.x = H.x[0]; u.y = H.x[1]; u.path = []; u.st = 'give'; u.wait = 1; hospTick();
      const a = HOSP_AT.get(u.id);
      if (Math.abs(a.sy - HOSP_GATE_Y) > 0.6 || HOSP_IN.has(u.id)) o.in = false;
      // 離院往北或往南
      u.st = 'back'; last = null;
      u.path = [[H.x[0], H.x[1] + from * 3]];
      for (let i = 0; i < 200; i++) {
        S.t += 0.05; if (i > 5) u.y += from * 0.06; hospTick();
        const q = HOSP_OUT.get(u.id);
        if (!q) break;
        const p = hospCarOut(q, hospLay(H));
        see(p.x, p.y, 6);
        if (p.x < H.w * 20 && p.x > 0.5 && p.y < 0) o.out = false;
        if (i === 199) o.out = false;
      }
    }
  });
  o.ok = o.in && o.out && o.jump;
  return o;
})()`);
check('110. 救護車由馬路直接彎進急診車道、離院轉上馬路跟著實際路線，沒有瞬移', lane110.ok, lane110);

// 急診內部畫面：點醫院開右欄、各級配置、床位與量能一致、交接中的組員與看板入口；純畫面
const er111 = createAppSandbox({ seed: 14 }).run(`(() => {
  const o = {};
  const A = S.units.filter((x) => isAmb(x)).slice(0, 3);
  o.hit = HOSP.every((H, i) => hospHit(H.p[0] + 0.5, H.p[1] + 0.5, 20) === i) && hospHit(HOSP[0].p[0] - 4, HOSP[0].p[1] - 4, 60) === null;
  const kinds = new Set();
  o.beds = HOSP.every((H, i) => {
    const E = hospLoad(i), P = hospvPlan(E), n = P.Q.beds.length + P.back.length;
    kinds.add(HOSPV_ROOMS[E.tier].join());
    const M = hospOccupy(P.Q, E, i, []);
    const on = P.Q.beds.concat(P.back).filter((b) => M.get(b)).length;
    return n === E.edBeds && on === E.edUsed && P.back.every((b) => b.x > 0.8 && b.x + b.w < HOSPV_W - 0.8 && b.y > P.backY && b.y + b.h < P.roomY);
  });
  // 一般級與精神專科的床一排放得下
  o.kinds = kinds.size === 4 && !hospvPlan(hospLoad(1)).back.length && !hospvPlan(hospLoad(6)).back.length;
  // 三台車在不同階段
  const H = HOSP[0];
  A.forEach((u, i) => { u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = []; hospHandStart(u, 10, 0, 0); u.wait = 9.5 - i * 3.5; });
  hospTick();
  sel = null; selU = null; selStn = null; selHosp = 0;
  const s0 = JSON.stringify(S.units), r0 = RNG_ST;
  const h = detailHTML();
  o.html = h.includes('hospView') && A.every((u) => h.includes(u.cs)) && h.includes('重度') && /院內交接<\\/i><b class="mono">3</.test(h);
  const L = hospvPlan(hospLoad(0)).L;
  o.car = A.every((u) => { for (let p = 0; p <= 1; p += 0.05) for (const k of ['arr', 'off', 'tri', 'doc', 'sign', 'end']) { const c = hospvCar(HOSP_AT.get(u.id), L, { k, p }); if (!c || !isFinite(c.x + c.y + c.hd) || c.y > 9 || c.x > HOSPV_W) return false; } return true; });
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify(S.units) === s0 && RNG_ST === r0;
  // 開了別的頁面就收起來
  selHosp = 0; sel = HQ_ID; detailHTML(); o.close = selHosp === null; sel = null;
  // 對話：危急個案不開玩笑
  o.talk = hospEmsLines('sign', true, false).length === 0 && hospEmsLines('tri', false, true) !== hospEmsLines('tri', false, false) &&
    !hospEdLines('nurse', { psy: false, busy: false, crit: true }).some((l) => l[0].includes('乖乖')) && hospEdLines('nurse', { psy: true, busy: false, crit: false }).length > 0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('111. 急診內部畫面：點醫院開啟、床數與量能一致、四種配置、組員對話；純畫面', er111.ok, er111);

// 送到醫院的病人：上車記病情、到院排動線、離開急救室後床位釋出，看板與院內畫面讀同一份；精神專科單一出入口
const pt112 = createAppSandbox({ seed: 21 }).run(`(() => {
  const o = {};
  const A = S.units.filter((x) => isAmb(x)).slice(0, 4);
  const E = (i) => { hospSnap = null; return emocSnapshot().hospitals[i]; };
  // 上車：危急分類與第二台支援車
  const c = { k: Object.keys(KIND).find((k) => KIND[k].cls === '救護' && !KIND[k].team), pm: { ohca: 1 }, vit: {} };
  hospBoard(A[0], c, true); hospBoard(A[1], c, false);
  o.board = A[0].hpt.length === 1 && A[0].hpt[0].d === 'ohca' && hospCrit(A[0]) && A[1].hpt.length === 0 && !hospCrit(A[1]);
  hospBoard(A[2], { k: c.k, train: 1 }, true);
  o.train = A[2].hpt === undefined;
  // 到院：不用亂數
  const base = E(0), r0 = RNG_ST;
  const put = (u, h, d, cr) => { u.hpt = [{ d, c: cr }]; hospAdmit(u, h, 9); return S.hospPt[S.hospPt.length - 1]; };
  const p = put(A[0], 0, 'trauma', 1), g = put(A[1], 0, 'gyn', 1), e = put(A[2], 0, '', 0);
  o.rng = RNG_ST === r0;
  o.first = E(0).resusUsed === 2 && p.b !== g.b && hospPtCur(p).loc === 'resus' && hospPtCur(e).loc === 'ed';
  // 時間往後走：急救室 → 電腦斷層 → 手術室 → 加護病房 → 出院
  const t0 = S.t, seen = [];
  let sync = true;
  for (let k = 0; k < 1200; k++) {
    S.t = t0 + k * 0.25;
    const q = hospPtCur(p), x = E(0), n = (l) => hospPts(0).filter((v) => v.loc === l).length;
    if (q && seen[seen.length - 1] !== q.loc) seen.push(q.loc);
    if (x.or !== n('or') || x.icu !== n('icu') || x.ct !== n('ct') || x.resusUsed < Math.min(2, n('resus'))) sync = false;
    if (k === 160) { selHosp = 0; sel = selU = selStn = null; const h = detailHTML(); o.panel = h.includes('手術中') && h.includes('重大外傷') && hqEmocHTML().includes('手術室'); drawHospView(); }
  }
  o.sync = sync;
  o.route = seen.join() === 'resus,ct,or,icu' && hospPtCur(p) === null;
  S.t = t0;
  // 一般級醫院沒有手術室：在急救室穩定後轉院
  o.basic = put(A[3], 1, 'trauma', 1).pl.map((x) => x[0]).join() === 'resus' && put(A[3], 5, 'trauma', 1).pl.some((x) => x[0] === 'or');
  // 精神專科：進出都經過門禁中線，且只有一個門
  const u = A[3], E6 = hospLoad(6), P = hospvPlan(E6);
  put(u, 6, 'psy', 0);
  let gate = 0, wall = true;
  for (const k of ['off', 'end']) {
    let last = null;
    for (let i = 0; i <= 200; i++) {
      const w = hospCrew(u, { slot: 0, bay: 0 }, { x: 30, y: 6.6, hd: 0, mv: 0 }, P.L, P.Q, { k, p: i / 200 });
      const m = w.man[0];
      if (!m) continue;
      if (last && (last.y - P.L.hall.y) * (m.y - P.L.hall.y) < 0) { gate++; if (Math.abs(m.x - P.L.door) > 1.3) wall = false; }
      last = m;
    }
  }
  o.gate = gate === 2 && wall;
  const st0 = JSON.stringify([S.units, S.hospPt]), r1 = RNG_ST;
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify([S.units, S.hospPt]) === st0 && RNG_ST === r1;
  o.seen = seen.join(); o.n = gate;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('112. 院內病人動線：急救室→斷層→手術→加護，看板同步；精神專科單一出入口；純畫面', pt112.ok, pt112);

// 院內人員與急診醫局：各院都有醫局且不蓋到檢傷與急救室；Doctor Car 核定後才有待命組，出勤時只剩上班的人；純畫面
const st113 = createAppSandbox({ seed: 22 }).run(`(() => {
  const o = {};
  const run = (hi, map) => {
    const E = hospLoad(hi), L0 = hospLay(HOSP[hi]), P = map ? { L: L0, Q: hospRooms(L0, E) } : hospvPlan(E), who = [];
    const G = { R() {}, T() {}, man() {}, staff: (x, y, a, role, id, op) => who.push({ x, y, role, id, dc: op.dc || 0 }) };
    const r = hospOffice(G, P.L, P.Q, hi, 3);
    return { P, who, r, b: hospOfficeBox(P.L, P.Q) };
  };
  const all = HOSP.map((_, i) => run(i));
  o.staffed = all.every((v) => v.who.some((w) => w.role === 'nurse') && v.who.some((w) => w.role === 'doc') && !v.who.some((w) => w.dc));
  o.box = all.every((v) => v.b.x > v.P.Q.desk.x + 2.4 && v.P.Q.resus.every((q) => q.x > v.b.x + v.b.w) && v.who.every((w) => w.x > v.b.x && w.x < v.b.x + v.b.w));
  o.map = HOSP.every((H, i) => !!hospOfficeBox(hospLay(H), hospRooms(hospLay(H), hospLoad(i))));
  const hv = EMOC_HOSP_META.findIndex((m) => m.tier === 'heavy');
  emsProtoEnsure().unlocked.doctor_car = 2;
  o.only = HOSP.every((_, i) => !!hospDocCar(i) === (EMOC_HOSP_META[i].tier === 'heavy'));
  // 大地圖的院區較小，也要同時有上班的醫師、護理師
  o.mapStaff = HOSP.every((_, i) => { const w = run(i, true).who.filter((v) => !v.dc); return w.some((v) => v.role === 'doc') && w.some((v) => v.role === 'nurse'); });
  const a = run(hv);
  o.standby = hospDocCar(hv) === 1 && a.who.filter((w) => w.dc).length === 2 && a.who.filter((w) => !w.dc).length >= 3;
  const inc = { id: 99991, k: 'x' };
  S.inc.push(inc); emsDcEnsure().busy[hv] = inc.id;
  const b = run(hv);
  o.out = hospDocCar(hv) === 2 && !b.who.some((w) => w.dc) && b.who.length >= 3;
  S.inc.pop();
  o.back = hospDocCar(hv) === 1;
  const s0 = JSON.stringify([S.units, S.emsDc, S.emsProto]), r0 = RNG_ST;
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify([S.units, S.emsDc, S.emsProto]) === s0 && RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('113. 急診醫局與 Doctor Car 待命組：各院有醫師護理師、核定才待命、出勤時不在；純畫面', st113.ok, st113);

// 急診俯視圖的到院流程：一般個案在檢傷換床、由傳送員送內科或外傷；危急個案直接進急救室過床，不經過檢傷格
const vw114 = createAppSandbox({ seed: 23 }).run(`(() => {
  const o = {};
  const tag = (k, cc) => hospZone({ k, pm: { cc } }, '');
  const ix = (n) => Object.keys(MED).find((i) => MED[i].imp === n);
  o.zone = tag('ems', ix('單純外傷')) === 1 && tag('ems', ix('疑似手腕骨折')) === 1 && tag('ems', ix('發熱待查')) === 0 && tag('ems', ix('疑似闌尾炎')) === 0;
  const u = S.units.find((x) => isAmb(x));
  const go = (hi, d, c, z) => {
    S.hospPt = []; HOSP_AT.clear();
    const H = HOSP[hi]; u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = [];
    u.hpt = [{ d, c, z }]; hospAdmit(u, hi, 10); HOSP_HAND.set(u, { T: 10, ex: 0, down: 0 }); u.wait = 10; hospTick();
    const E = hospLoad(hi), P = hospvPlan(E), a = HOSP_AT.get(u.id), f = [];
    for (let e = 1.45; e < 8.7; e += 0.05) {
      u.wait = 10 - e;
      const s = hospStage(u), car = hospvCar(a, P.L, s), w = hospCrewView(u, a, car, { ...P.L, side: P.L.door + 1, aisle: car.x }, P.Q, s, 1);
      const occ = hospOccupy(P.Q, E, hi, [{ u, a, s }]);
      // 病人只會在一個地方：救護推床、醫院的床、過床途中，或已經躺在床位上
      const bed = hospBedFor(u, 0, P.Q).src, lie = occ.get(bed) ? 1 : 0;
      f.push({ k: s.k, w, n: (w.st && w.st.pat ? 1 : 0) + (w.bed && w.bed.pat ? 1 : 0) + (w.pat ? 1 : 0) + lie, por: w.staff.some((x) => x[3] === 'porter') });
    }
    return { P, f, bed: hospBedFor(u, 0, P.Q), lane: hospLane(P.Q, Math.max(0, a.slot)) };
  };
  const one = (r) => r.f.every((x) => x.n === 1);
  const surg = go(0, '', 0, 1), med = go(0, '', 0, 0), rush = go(0, 'trauma', 1, 1);
  o.one = [surg, med, rush].every(one);
  o.side = surg.bed.x < surg.P.Q.st.x && med.bed.x > med.P.Q.st.x;
  o.swap = surg.f.some((x) => x.k === 'tri' && x.w.pat) && surg.f.some((x) => x.k === 'doc' && x.w.bed && x.w.bed.pat && x.por);
  o.rush = rush.P.Q.resus.includes(rush.bed.src) && !rush.f.some((x) => x.por) && rush.f.some((x) => x.k === 'tri' && x.w.pat) &&
    rush.f.filter((x) => x.k === 'tri').every((x) => x.w.st.x > rush.P.L.door + 1 && !(Math.abs(x.w.st.x - rush.lane.x) < 0.3 && x.w.st.y < rush.lane.y + 1));
  // 沒有瞬移：推床與病人每 0.05 秒最多移動 3 公尺
  o.jump = [surg, med, rush].every((r) => r.f.every((x, i) => { const y = r.f[i - 1]; return !i || !x.w.st || !y.w.st || Math.hypot(x.w.st.x - y.w.st.x, x.w.st.y - y.w.st.y) < 3; }));
  const psy = go(6, 'psy', 0, 0);
  o.psy = one(psy) && psy.lane.x > psy.P.L.door + HOSP_GATE_W + 1.5;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('114. 急診俯視圖：檢傷換床、傳送員送內科或外傷、危急直接進急救室，病人不重複不瞬移', vw114.ok, vw114);
