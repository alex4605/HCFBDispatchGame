// 既有分隊擴建：費用與工期、施工中照常、完工後車位與四樓、每日維護、存讀檔、按兩次才動工
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const day = (n) => { while (S.day < n) { S.day++; stnBuildDaily(); } };
  drawStnView = () => {};
  S.money = 60000;
  const at = (n) => SPOT.findIndex((s) => s.n === n);
  const M = [...Array(S.nst).keys()].find((i) => stnSize(i) === 'M');
  // 大型、還沒成立的不能擴建；費用＝差額＋兩成，分次蓋比一次到位貴
  o.no = stnExpStart(at('特一')) !== '' && stnExpStart(S.nst) !== '' && S.money === 60000;
  const P = stnExpPlan(M);
  o.cost = P.z === 'L' && P.total === (STN_SIZES.L.cost - STN_SIZES.M.cost) * 1.2 && STN_SIZES.M.cost + P.total > STN_SIZES.L.cost;
  // 錢不夠不能動工
  S.money = P.total - 1; o.poor = stnExpStart(M).includes('經費不足') && !stnExpWip(M); S.money = 60000;
  // 分隊頁面按兩次才動工，再按不會重複扣款
  sel = null; selStn = M;
  o.btn = stnSizeHTML(M).includes('data-stnexp');
  handleHqClick({ stnexp: '1' }); o.arm = S.money === 60000 && stnSizeHTML(M).includes('再按一次');
  handleHqClick({ stnexp: '1' }); handleHqClick({ stnexp: '1' }); handleHqClick({ stnexp: '1' });
  o.paid = 60000 - S.money === P.total && stnExpWips().join() === String(M);
  // 施工中：規模、車位、維護都不變，車照常在隊
  const up0 = stnUpkeep(), lg0 = lgAllot(), cars = stnParkN(M), d0 = S.day;
  o.during = stnSize(M) === 'M' && stnSlots(M) === 10 && !stnFacOpen(M) && up0 === 0 && !stnSizeHTML(M).includes('data-stnexp') && S.units.filter((u) => u.si === M).every((u) => u.st === 'idle');
  o.html = stnExpMgmtHTML().includes('擴建成大型') && hqMgmtSegHTML().includes('施工 1');
  // 施工中存讀檔
  o.load = saveApply(JSON.parse(JSON.stringify(saveSnapshot()))) === '' && stnExpWip(M).due === d0 + P.days;
  day(d0 + P.days - 1); o.early = stnSize(M) === 'M';
  day(d0 + P.days);
  o.done = stnSize(M) === 'L' && stnSlots(M) === 16 && stnParkN(M) === cars && !stnExpWip(M) && stnExpWhy(M) !== '' && stnFacOpen(M);
  o.up = stnUpkeep() === STN_SIZES.L.up && lgAllot() > lg0;
  // 四樓可以設設施，設了之後規模差額的維護還在
  o.fac = stnFacBuild(M, 'psy') === ''; day(S.day + STN_FAC.psy.days);
  o.facUp = stnFac(M) === 'psy' && stnUpkeep() === STN_SIZES.L.up + STN_FAC.psy.up;
  o.keep = saveApply(JSON.parse(JSON.stringify(saveSnapshot()))) === '' && stnSize(M) === 'L' && stnUpkeep() === STN_SIZES.L.up + STN_FAC.psy.up;
  // 新成立的小型可以一路升到大型；同一天完工的兩件互不影響
  S.money = 60000;
  const n = SPOT[stnCands()[2]].n; stnStart(n, 'S'); day(S.day + STN_SIZES.S.days);
  const i = at(n), u1 = stnUpkeep();
  o.s0 = stnSize(i) === 'S' && stnExpStart(i) === ''; stnStart(SPOT[stnCands()[1]].n, 'S'); day(S.day + STN_EXP_DAYS.M);
  o.sm = at(n) === i && stnSize(i) === 'M' && stnSlots(i) === 10 && !stnFacOpen(i);
  o.ml = stnExpStart(i) === ''; day(S.day + STN_EXP_DAYS.L); o.ml2 = stnSize(i) === 'L' && stnFacOpen(i);
  // 清單點了開啟分隊頁面
  sel = HQ_ID; selStn = null; handleHqClick({ stngo: String(i) }); o.go = selStn === i && sel === null;
  return o;
})()`);
check(
  '565. 既有分隊擴建：費用、按兩次、施工中不變、完工後車位與四樓、維護、存讀檔',
  Object.values(r).every((v) => v === true),
  r,
);

const q = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, M = [...Array(S.nst).keys()].find((i) => stnSize(i) === 'M');
  titleStart('rescue', 2); S.money = 60000;
  const old = legacyRescue() && rbState(M) === 'old';
  o.rb = old && stnExpStart(M).includes('重建') && S.money === 60000;
  rbEnsure().done[M] = 1; o.ok = stnExpStart(M) === '';
  return o;
})()`);
check(
  '566. 臨危受命：先完成重建才能擴建',
  Object.values(q).every((v) => v === true),
  q,
);
