// 互動回歸測試 98：戰術結案評等（用不到的項目不計、明顯缺失壓低等級、報告寫出原因）
'use strict';

const { check, createAppSandbox } = require('./harness');

const g98 = createAppSandbox({ seed: 98 }).run(`(() => {
  const o = {};
  const g = (time, resc, safe, loss, na, lost, lodd) => tacGrade({ time, resc, safe, loss }, na || [], lost || 0, lodd || 0);
  o.s = g(95, 100, 90, 92).grade === 'S' && !g(95, 100, 90, 92).cap;
  o.near = g(100, 100, 85, 100).grade === 'A' && g(100, 100, 85, 100).cap.includes('安全');
  o.lost = g(100, 95, 100, 100, [], 1).grade === 'A' && g(100, 95, 100, 100, [], 1).cap.includes('罹難');
  o.weak = g(100, 100, 100, 40).grade === 'B';
  o.lodd = g(100, 100, 100, 100, [], 0, 1).grade === 'C';
  // 用不到的項目不送分
  o.na = g(100, 35, 100, 100, ['time', 'loss'], 1).grade === 'B' && Math.round(g(100, 35, 100, 100, ['time', 'loss'], 1).avg) === 68;
  // 沒有火的救助案：不評時效與財損，也不因沒有 RIT 扣分
  TRAIN.pass = TRAIN.pass.map(() => true);
  S.spawn = 1e9;
  const run = (k) => {
    if (TAC.open) tacClose();
    S.inc = [];
    reindex();
    let i = null;
    for (let n = 0; n < 20 && !i; n++) i = spawn({ k });
    sendLv(i, 2);
    auto(i);
    for (let n = 0; n < 6000 && !i.rev; n++) step(0.1);
    tacOpen(i);
    const B = i.tac;
    for (let n = 0; n < 6000 && !B.done; n++) step(0.1);
    return { i, B, r: B.report || tacReport(i, B) };
  };
  const a = run('machine');
  o.noFire = a.r.na.includes('time') && a.r.na.includes('loss') && a.r.sc.safe === 100;
  // 起過火的案子四項都評；報告有寫原因，歷史檔案重開也一樣
  const b = run('mfire');
  o.fire = !b.r.na.includes('time') && !b.r.na.includes('loss');
  b.B.lost = 1;
  const r = tacReport(b.i, b.B);
  tacShowRep(r);
  const h1 = document.getElementById('tacRep').innerHTML;
  o.why = !!r.cap && h1.includes(r.cap) && r.grade !== 'S';
  tacShowRep(a.r);
  o.naTxt = document.getElementById('tacRep').innerHTML.includes('本案不計');
  // 多分區彙整：某一區不計的項目，只平均有評到的分區
  const mk = (sc, na, lost) => ({ report: { nm: 'x', dur: 1, sc, na, lost, lodd: 0, notes: [], strat: [], ev: [], sum: [] } });
  const m = statsExtractRep({ k: 'mfire', addr: '', tacS: [mk({ time: 100, resc: 100, safe: 100, loss: 100 }, ['time'], 0), mk({ time: 40, resc: 80, safe: 100, loss: 100 }, [], 1)] });
  o.multi = m.sc.time === 40 && m.sc.resc === 90 && m.grade === 'B' && !!m.cap;
  return { ok: Object.values(o).every(Boolean), o };
})()`);
check('98. 結案評等：用不到的項目不計、有罹難或明顯缺失拿不到高等級、報告寫出原因', g98.ok, g98);
