// 泡沫：A／B 類原液用量、車載量與桶裝補給、瞄子開度用水、油料火由誰打、留在現場的泡沫與畫法
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  S.spawn = 1e9; S.dspawn = 1e9;
  let inc = null;
  for (let i = 0; i < 80 && !(inc && inc.k === 'gasstn'); i++) { S.inc.length = 0; inc = spawn({ k: 'gasstn' }); }
  const u57 = S.units.find((u) => u.code === '57'), p11 = S.units.find((u) => u.code === '11');
  vehInitUnit(p11, false, true);
  o.cap = foamCap(u57) === 600 && foamCap(p11) === 0 && foamLeft(u57) === 600;
  // 油料火：57 打 B 類；一般 CAFS 只有 A 類；一般火都是 A 類
  o.kind = foamKindOf(u57, true) === 'B' && foamKindOf(p11, true) === 'A' && foamKindOf(p11, false) === 'A';
  const st0 = lgEnsure().st.fb;
  foamSpendB(inc, u57, 100);
  o.spend = foamLeft(u57) === 500 && lgEnsure().st.fb < st0 && Math.round(inc.fo.B) === 100;
  // 用完就沒有；桶裝原液送到後恢復
  foamSpendB(inc, u57, 9999);
  o.empty = foamLeft(u57) === 0 && foamKindOf(u57, true) !== 'B';
  foamDrum(inc, [u57]); const at = inc.fbD; S.t = at + 1; foamDrum(inc, [u57]);
  o.drum = at > 0 && foamLeft(u57) === FOAM_DRUM.L;
  // 回隊補滿
  lgBackIn(u57); o.refill = foamLeft(u57) === 600;
  // 瞄子開度：守線與推進中用水少、射水中全開、地上放著的線不出水
  const q = { line: 1, pf: 1, task: 'attack', f: 0, c: 1, tf: 0, tc: 1 };
  o.open = wagOpen(q) === 1 && wagOpen({ ...q, task: 'hold' }) < 0.5 && wagOpen({ ...q, c: 2 }) < 0.5 && wagOpen({ ...q, line: 0 }) === 0 &&
    wagDuty({ sq: [q] }, 2) === 0.5 && wagDuty({ sq: [q] }, 0) === 0;
  // 加油站、油罐車、化工廠要派帶大量 B 類原液的車，一般 CAFS 車不能頂替
  for (const u of S.units) if (u.code === '11' || u.code === '16') vehInitUnit(u, false, true);
  sendLv(inc, 2); reindex(); auto(inc);
  o.sent = S.units.some((u) => u.inc === inc.id && u.code === '57');
  o.need = inc.need.filter((g) => g.k === 'foam').some((g) => !match(g, p11));
  return o;
})()`);
check('245. 泡沫原液：A／B 類、車載量用完、桶裝補給、瞄子開度用水、油料火派泡沫車', Object.values(a).every(Boolean), a);

const b = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  S.spawn = 1e9; S.dspawn = 1e9;
  for (const u of S.units) if (u.code === '11' || u.code === '16') vehInitUnit(u, false, true);
  let inc = null;
  for (let i = 0; i < 80 && !(inc && inc.k === 'mfire'); i++) { S.inc.length = 0; inc = spawn({ k: 'mfire' }); }
  sendLv(inc, 2); reindex(); auto(inc);
  let n = 0; while (!inc.rev && n < 20000) { step(0.05); n++; }
  tacOpen(inc);
  const B = inc.tac;
  let peak = 0, kind = '';
  for (let i = 0; i < 9000 && S.inc.includes(inc) && !B.done && !peak; i++) {
    step(0.05); S.spawn = 1e9;
    const x = B.cells.find((c) => c.fmA > 0.5);
    if (x) { peak = x.fmA; o.cell = x.wmark > 0; TAC.vf = x.f; }
    const cu = B.sq.map((q) => findUnit(q.u)).find((u) => u && u.cafs);
    if (!kind && cu) kind = foamOfUnit(inc, cu);
  }
  o.mark = peak > 0.5 && B.fmOn === 1;
  o.map = kind === 'A';
  // 畫面只讀狀態：畫一張不改變模擬
  const st = JSON.stringify(S);
  drawTac();
  o.pure = JSON.stringify(S) === st;
  // 停止射水後慢慢塌掉；受熱與清水消得快
  const B2 = { F: 1, W: 1, cells: [{ f: 0, c: 0, fmA: 0.5, h: 0 }], sq: [], fmOn: 1 }, x2 = B2.cells[0];
  tacFoamMarkStep(B2, 10, 0); const cool = 0.5 - x2.fmA;
  x2.fmA = 0.5; x2.h = 0.8; tacFoamMarkStep(B2, 10, 0); const hot = 0.5 - x2.fmA;
  x2.fmA = 0.5; x2.h = 0; x2.wet = 1; tacFoamMarkStep(B2, 10, 0); const wash = 0.5 - x2.fmA;
  o.fade = cool > 0 && hot > cool * 3 && wash > cool * 3;
  x2.fmA = 0; x2.wet = 0; tacFoamMarkStep(B2, 10, 0); o.off = !B2.fmOn;
  return o;
})()`);
check('246. 泡沫留在現場的痕跡：累積、消退、戰略地圖顏色，畫圖不改變模擬', Object.values(b).every(Boolean), b);
