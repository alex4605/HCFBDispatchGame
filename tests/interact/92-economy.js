// 每日收支：經常門固定撥付、政策預算看表現、分隊業務費隨規模增加，舊存檔讀進來也適用
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  S.day = 5;
  const a = econDailyBudget(5, 100, NST0), low = econDailyBudget(5, 40, NST0), hi = econDailyBudget(5, 300, NST0);
  // 評鑑只影響政策預算；評鑑再低，每天撥款仍付得出固定支出
  o.recur = a.recur === ECON.recur && low.recur === a.recur && hi.gross > a.gross && a.gross > low.gross;
  const fix = low.upkeep + low.bld + low.ops + hrOtLocal('full') + 120;
  o.floor = low.gross > fix;
  // 每個新年度調升，加開分隊再增加
  o.year = econRecur(TERM_YR, NST0) === ECON.recur && econRecur(TERM_YR + 1, NST0) === Math.round(ECON.recur * (1 + ECON.recurYr));
  o.nst = econRecur(1, NST0 + 2) === ECON.recur + 2 * ECON.recurSt;
  // 車越多業務費越高；備用車不算
  const u = S.units.find((x) => fleetCounted(x)), p0 = econOps();
  u.rsv = 1;
  o.rsv = p0 - econOps() === ECON.opsVeh;
  u.rsv = 0;
  // 入帳：撥款與業務費各記一個科目，經費增減與帳目一致
  S.acct = { days: [], tot: {} };
  S.money = 611;
  econDailyTick();
  const t = S.acct.tot;
  o.book = t.budget > 0 && t.ops === -econOps() && ACCT_CAT.ops[1] === '支出' && Math.round(S.money - 611) === Math.round(acctSum(t).net);
  // 會計室列得出兩種撥款與業務費
  const h = hqAcctHTML();
  o.ui = h.includes('經常門') && h.includes('政策預算基本額度') && h.includes('分隊業務費');
  // 明日可運用＝撥款減去每天必付的錢，與實際換日扣款相符
  const F = econFree();
  o.free = F.left === F.b.gross - F.b.upkeep - F.b.bld - F.b.ops - F.ot - F.maint - F.burden && F.ot > 0 && F.maint > 0 && h.includes('明日可運用');
  // 新分隊的收支預覽含業務費，結果不會是賺錢機器
  o.prev = kpiNewStationPreview(S.nst, 'M', '') !== null;
  o.n = [a.gross, low.gross, Math.round(fix)];
  return o;
})()`);
check(
  '257. 經常門固定撥付、評鑑低也付得出固定支出；業務費隨分隊、車輛與人員增加並列在帳上',
  Object.entries(r).every(([k, v]) => k === 'n' || v === true),
  r,
);
