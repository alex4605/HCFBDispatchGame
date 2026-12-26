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
