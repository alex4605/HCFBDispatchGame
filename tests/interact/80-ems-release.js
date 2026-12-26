// 救護待命、91 組問民眾、指令十類、水線整合、火燒車的水源、讓車離場不再自動補派
'use strict';
const { createAppSandbox, check } = require('./harness');

const HEAD = `
  const run = (n) => { for (let i = 0; i < n * 20; i++) step(0.05); };
  const go = (id, sd) => { titleOpen('quick'); quickStart(id, sd); return findInc(QT.inc); };
  const kind = (k, sd) => {
    QUICK[k + '_'] = { n: k, d: '', tip: '', li: [], where: () => true, k, nm: k, lv: KIND[k].w ? 2 : 0, dlg: () => ['a', 'b'] };
    return go(k + '_', sd);
  };`;

const g = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {};
  o.ten = TAC_GRP.map((x) => x[0]).join() === '水線,進入,搜索,救助,醫療,水域,排煙,雲梯,戰術,調度';
  o.once = new Set(TAC_ORD.map((x) => x[0])).size === TAC_ORD.length;
  let inc = go('apt', 1), B = inc.tac;
  run(48);
  const cmd = tacCmdHTML(inc, B);
  o.hide = !cmd.includes('data-tord="rtf"') && !cmd.includes('data-tord="zone"') && cmd.includes('data-tord="rit"');
  const q = B.sq.find((x) => x.ty === 'ems');
  // SOP 沒事做的救護組會自己推擔架出來；別的組不能做
  o.sop = q.task === 'emsby' && tacEmsReadySet(q);
  o.only = !!tacOrdWhy(B, B.sq.find((x) => x.ty === 'pump'), 'emsby');
  // 不擋裝載：待命中的組可以直接載人；等車的傷患惡化較慢
  o.load = !tacEmsBusy(q);
  const drop = (t) => {
    for (const x of B.sq) if (x.ty === 'ems') { x.task = t; x.wk = 9; }
    B.st.treat = B.st.triage = null;
    for (const u of onScene(inc)) if (isAmb(u)) u.st = 'x';
    B.pts = [{ id: 1, sev: 'red', hp: 1, t: S.t, cont: 0 }];
    tacEMS(inc, B, 1);
    const d = 1 - B.pts[0].hp;
    for (const u of onScene(inc)) if (u.st === 'x') u.st = 'work';
    return d;
  };
  o.slow = drop('emsby') < drop('idle') * 0.7;
  B.pts = [];
  // 沒有第二份水線分頁，水線數在水源按鈕上
  const side = tacSideHTML(inc);
  o.tab = !side.includes('data-ttab="wt"') && /水源 <i>\\d+\\/\\d+<em> 線/.test(side);
  return o;
})()`);
check(
  '233. 指令分十類、特定案件的指令才出現；救護待命由 SOP 執行、減緩惡化、不擋裝載',
  Object.values(g).every(Boolean),
  g,
);

const w = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {};
  let inc = kind('rtc', 5), B = inc.tac;
  run(15);
  // 91 組在場內也能派去問外面的人：自己走出來再問
  const q = B.sq.find((x) => x.ty === 'ems' && tacIn(x)), p = tacAskList(inc, B).find((x) => x.f < 0 && tacAskLeft(x).length);
  o.ask = !!q && !!p && tacAskOrder(inc, B, q, p.id, 1);
  run(30);
  o.told = p.asked.who === 1;
  // 車禍後來起火：開始要接水源，三個按鈕都在
  o.dry = !tacWaterOn(inc, B);
  const x = B.cells.find((c) => c.pin > 0) || B.cells[3];
  x.h = 0.6; B.peak = 0.6;
  run(1);
  const s = tacSideHTML(inc);
  o.wet = ['data-tmpane="fleet"', 'data-wmap=', 'data-troad='].every((k) => s.includes(k));
  o.src = !!wspSrc(inc).kind && !!inc.need;
  run(40);
  o.flow = inflowOf(inc) > 0;
  return o;
})()`);
check('234. 91 組會走出來問民眾；車禍起火後共用車輛、水源、道路三個面板並接上水源', Object.values(w).every(Boolean), w);

const r = createAppSandbox({ seed: 5 }).run(`(() => {${HEAD}
  const o = {};
  const inc = go('hwy', 5), B = inc.tac;
  run(60);
  const at = () => new Set(S.units.filter((u) => u.inc === inc.id).map((u) => u.id));
  const L = onScene(inc).filter((u) => u.st === 'work' && !isAmb(u)).slice(1).filter((u) => !tacFleetNo(inc, u));
  for (const u of L) tacFleetLeave(inc, u);
  o.some = L.length >= 3;
  run(20);
  const codes = new Set(L.map((u) => u.code)), a = at();
  run(60);
  const b = at();
  o.stay = [...b].every((id) => a.has(id) || !codes.has(findUnit(id).code)) && L.every((u) => !b.has(u.id));
  // AI 代叫會被擋、不跳出調車視窗；玩家自己叫就重新開放
  tacAIRun = 1; tacReinf(inc, B, 'resc'); tacAIRun = 0;
  o.ai = at().size === b.size && !borrowOn;
  tacReinf(inc, B, 'resc');
  o.me = !Object.values(inc.rel || {}).includes('71') && (at().size > b.size || borrowOn);
  // 救護車全部讓走、還有人等送醫：補派並說明
  for (const u of S.units) if (u.inc === inc.id && isAmb(u)) { relAdd(inc, u); u.inc = null; home(u); }
  reindex();
  B.pts.push({ id: 99, sev: 'red', hp: 1, t: S.t, cont: 0 });
  auto(inc);
  o.amb = S.units.some((u) => u.inc === inc.id && isAmb(u)) && inc.log.some((l) => /補派救護車/.test(l.s || ''));
  return o;
})()`);
check('235. 讓車離場後不自動補派同型車；自己叫就恢復，還有人要送醫時才補救護車', Object.values(r).every(Boolean), r);

const n = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {}, next = (inc) => (tacNextOf(inc, inc.tac, tacCloseItems(inc, inc.tac)) || {}).how || '';
  // 已經有人在做的事不再叫玩家派一次
  let inc = go('apt', 1);
  run(12);
  const q = inc.tac.sq.find((x) => x.task === 'attack');
  o.busy = !!q && !next(inc).startsWith('派幫浦組');
  // 還帶電：下一步直接給通知的按鈕
  inc.pow = 0; inc.tac.pwOn = 1;
  o.pow = tacSideHTML(inc).includes('data-tpow="1">⚡ 通知斷電');
  // 沉在水裡：沒有救生艇不給派人的按鈕，艇到了就能派水面搜救
  inc = kind('drown', 5);
  inc.tac.sop = 0;
  let x = inc.tac.cells.find((c) => c.sub);
  const boat = inc.tac.sq.filter((s) => s.ty === 'boat');
  inc.tac.sq = inc.tac.sq.filter((s) => s.ty !== 'boat');
  o.wait = !!x && tacFocusPick(inc.tac, x.f, x.c).tag === '等救生艇' && /救生艇/.test(next(inc));
  inc.tac.sq.push(...boat);
  for (let i = 0; i < 40 && !tacFocusPick(inc.tac, x.f, x.c).q; i++) { run(1); inc.tac.sop = 0; x = inc.tac.cells.find((c) => c.sub) || x; }
  o.boat = tacFocusPick(inc.tac, x.f, x.c).k === 'bsrch';
  // 懸在外牆的人用雲梯或繩索，不是車輛穩固
  inc = kind('height', 5);
  run(5);
  o.ledge = /雲梯救援|繩索救援/.test(next(inc)) && !/車輛穩固/.test(next(inc));
  // 瓦礫：表面搜完還少人就提示生命探測
  inc = kind('collapse', 5);
  run(5);
  inc.tac.sop = 0;
  for (const c of inc.tac.cells) { c.srch = 1; c.sl = 2; if (c.vic) c.hid += c.vic; c.vic = c.pin = 0; c.rep = 0; }
  for (const s of inc.tac.sq) s.task = 'idle';
  o.rub = next(inc).includes('「生命探測」');
  // 化學品：防護衣不夠不給派人的按鈕，先說換裝
  inc = kind('chem', 5);
  run(30);
  const B = inc.tac;
  B.sop = 0;
  for (const s of B.sq) { s.ppe = 'F'; s.cont = 0; s.task = 'idle'; }
  const z = B.cells.find((c) => c.cz > 0.1);
  o.suit = !!z && !tacFocusPick(B, z.f, z.c).q && /級」換防護衣/.test(next(inc));
  // 救護車在路上就不再叫玩家加派
  B.pts = [{ id: 1, sev: 'red', hp: 1, t: S.t, cont: 0 }];
  for (const u of S.units) if (u.inc === inc.id && isAmb(u)) u.st = 'go';
  o.amb = tacHowAmb(inc, B).startsWith('救護車在路上');
  return o;
})()`);
check(
  '236. 下一步依現場人車說明：進行中不重複、斷電按鈕、水域、外牆、瓦礫、化災換裝、救護車',
  Object.values(n).every(Boolean),
  n,
);

const v = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {}, next = (inc) => (tacNextOf(inc, inc.tac, tacCloseItems(inc, inc.tac)) || {}).how || '';
  // 停在消防栓旁但水帶還沒接好：先用車上水箱，不是零水壓
  let inc = go('apt', 1), B = inc.tac;
  run(14);
  B = inc.tac;
  const q = B.sq.find((x) => x.line && x.task === 'attack'), p = q && B.sq.find((x) => x.ty === 'pump' && !x.tmv);
  const cap = tacHydCap;
  B.hyd = { side: p.tside, nm: '消防栓', cap: 0 };
  for (const u of onScene(inc)) if (u.tank !== undefined) u.tank = Math.max(u.tank, 3000);
  Object.assign(inc.wsp, { open: 1 });
  inc.wsp.src[0].kind = 'hyd';
  o.none = !(cap(inc, B) > 0);
  tacFlowShare(inc, B);
  o.tank = q.pf > 0.2 && !(q.pfR || []).some((x) => /過載/.test(x[0]));
  // 油火：指名有泡沫的小組；都沒有就叫泡沫車
  inc = kind('gasstn', 5);
  run(8);
  B = inc.tac;
  B.sop = 0;
  for (let i = 0; i < 30 && !B.sq.some((x) => tacCanFoam(x)); i++) { run(1); B.sop = 0; }
  for (const x of B.sq) Object.assign(x, { task: 'idle', pf: 0 });
  o.foam = B.sq.some((x) => tacCanFoam(x) && next(inc).includes(x.cs + '有泡沫'));
  B.sq = B.sq.filter((x) => !tacCanFoam(x));
  for (const u of S.units) if (u.inc === inc.id && /^(57|機)$/.test(u.code)) u.inc = null;
  o.call = /叫泡沫車/.test(next(inc));
  // 還沒開始排水：帶電時不喊水位下降
  inc = kind('flood', 5);
  run(12);
  B = inc.tac;
  B.pwOn = 1;
  const d = B.sq.find((x) => x.ty === 'pump');
  o.drain = !tacSayLines(B, d, 'drain').some((x) => /水位開始降/.test(x));
  // 救護車在路上：說還要多久
  B.pts = [{ id: 1, sev: 'red', hp: 1, t: S.t, cont: 0 }];
  for (const u of S.units) if (u.inc === inc.id && isAmb(u)) Object.assign(u, { st: 'go', path: [[1, 1], [1, 2], [1, 3]] });
  o.eta = /約 .+到/.test(tacHowAmb(inc, B));
  // 派不出人時按「看原因」會說明，不是沒反應
  inc = kind('drainfall', 5);
  for (let i = 0; i < 25; i++) { run(1); inc.tac.sop = 0; }
  B = inc.tac;
  for (const x of B.sq) x.task = 'idle';
  const y = tacFocusList(B)[0];
  msg = '';
  if (y && !tacFocusPick(B, y.f, y.c).q) tacFocusSend(inc, B, y.f, y.c);
  o.why = /不能去|不能執行/.test(msg) && tacFocusHTML(inc, B).includes('看原因');
  // 電梯受困：指令叫「電梯斷電」，而且標出是下一步
  inc = kind('lift', 5);
  run(3);
  o.lift = tacTN(inc.tac, 'plug') === '電梯斷電' && /data-tord="plug" class="[^"]*nxt/.test(tacCmdHTML(inc, inc.tac));
  // 電線掉落沒有起火：不提滅火器；變電箱起火才提
  const pow = (k) => {
    const c = kind(k, 5);
    run(3);
    for (const x of c.tac.sq) x.task = 'idle';
    c.pow = 1;
    c.powT = 30;
    c.tac.pwOn = 1;
    return tacHowPower(c, c.tac).includes('滅火器');
  };
  o.ext = !pow('powerline') && pow('elec');
  // 懸在外牆：待救的人可以直接派雲梯或繩索，派出去就顯示誰在救
  inc = kind('balcony', 5);
  run(14);
  B = inc.tac;
  B.sop = 0;
  for (const x of B.sq) x.task = 'idle';
  const e = B.cells.find((x) => x.ledge && x.vic > 0);
  tacFocusSend(inc, B, e.f, e.c);
  const by = tacFocusBy(B, e.f, e.c);
  o.ledge = !!by && /^(ladder|rope)$/.test(by.task) && /懸在外面/.test(tacFocusHTML(inc, B));
  return o;
})()`);
check(
  '237. 還沒接上消防栓時用車上水箱；下一步指名泡沫車、寫出救護車多久到；帶電時不喊排水；外牆的人可直接派雲梯；派不出人會說原因；下一步的指令會標出來',
  Object.values(v).every(Boolean),
  v,
);
