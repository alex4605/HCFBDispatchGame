// 「分頭作業」的操作介面：右欄卡片、已選欄、右鍵選單、指令列
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = 9e9; S.dspawn = 9e9;
  const o = {}, until = (f) => { let n = 0; while (n++ < 3000 && !f()) step(0.05); };
  // 不是每個種子都有家屬在當事人旁邊：換到第一個會自動分頭的現場
  let inc, B;
  for (let s = 777; s < 789 && !(B && B.sq.some((q) => q.mate)); s++) {
    quickStart('cit', s); inc = findInc(TAC.id); B = inc.tac;
    until(() => B.sq.some((q) => q.mate && q.mate.ph === 'work') || B.psych.phase !== 'active');
  }
  const q = B.sq.find((x) => x.mate), P = B.psych; TAC.sq = q.u; TAC.vf = q.f;
  o['拆開時看得到兩個人各在做什麼'] = /留守/.test(tacSideHTML(inc)) && /另一人/.test(tacSideHTML(inc)) && tacDuoHTML(B).includes('叫回來');
  o['小組牌有標記'] = tacBotHTML(inc).includes('👥分頭');
  const task = q.task; o['再按一次叫回來'] = tacOrder(inc, q, 'duo', -1, 0) && q.mate.ph === 'back' && q.task === task && !q.pc;
  until(() => !q.mate); q.mateNo = 1e12;
  P.fams.forEach((f) => { f.hurt = 0; f.heldBy = null; });
  const f = P.fams.find((x) => x.f === q.f && x.type !== 'perpetrator'); f.hurt = 1;
  const J = tacDuoJobs(B, q);
  o['受傷的人排最前面'] = J[0].n === '幫' + f.nm + '包紮';
  o['卡片與已選欄都有按鈕'] = tacDuoHTML(B).includes('data-tduo="' + J[0].v) && tacDuoChip(B, q).includes(J[0].v);
  o['右鍵選單列出這個位置的事'] = tacMenuHTML(B, [q], { t: 'cell', f: f.f, c: f.c }).includes('duo:' + J[0].v) && tacMenuHTML(B, [q], { t: 'sq', id: q.u }).includes('duo:' + J[0].v);
  TAC_OPS_CLICK.tduo(J[0].v, inc, B);
  o['按了就派出去'] = !!q.mate && q.mate.k === 'cas' && q.mate.id === f.id;
  q.mate = null;
  o['做不到會說原因'] = !!tacDuoWhy(B, { ...q, n: 1 }) && !!tacDuoWhy(B, { ...q, ty: 'pump' }) && !!tacOrdWhy(B, { ...q, f: -1 }, 'duo');
  return o;
})()`);
check(
  '262. 分頭作業：卡片、已選欄與右鍵選單都能派另一個人、叫回來，做不到會說原因',
  Object.values(r).every(Boolean),
  r,
);
