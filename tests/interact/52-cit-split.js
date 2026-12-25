// 救護組兩人拆開行動；車禍從發生那一刻就開始回堵
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const SETUP = `
  const inc = spawn({ k: 'psych' }); inc.rev = 1; inc.pow = 0; S.spawn = 9e9;
  const u = S.units.find((x) => x.code === '91'); Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y }); reindex();
  tacOpen(inc); const B = inc.tac, P = B.psych, q = B.sq.find((x) => x.ty === 'ems'), pat = P.pat;
  const fam = (id, type) => ({ id, nm: '家屬' + id, type, f: pat.f, c: pat.c, vgx: pat.vgx + 0.5, vgy: pat.vgy, ox: 0.3, oy: 0, ang: 0, heldBy: null, driftT: 0, driftAt: 99, sayCd: 99, speech: '', speechT: 0, seed: 1 });
  P.fams.length = 0; P.pol.length = 0; P.doorLocked = 0; P.unresponsive = 0; P.hurt0 = 1; P.emo = 60; P.viol = 20; P.organic = null;
  Object.assign(q, { f: pat.f, c: pat.c, tf: pat.f, tc: pat.c, n: 2, task: 'deesc', wk: 0, psychNeed: 99 });
  const run = (sec) => { for (let t = 0; t < sec; t += 0.1) tacPsychMateStep(inc, B, 0.1); };`;

const split = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {}, f = fam(1, 'hostile');
  P.fams.push(f);
  run(0.2);
  o['自動派一人帶開家屬'] = !!q.mate && f.heldBy === psyMateId(q) && q.task === 'deesc';
  o['落單'] = tacPsychAlone(B, q);
  P.pol.push({ id: 1, behavior: 'watch', f: q.f, c: q.c });
  o['員警陪同不算落單'] = !tacPsychAlone(B, q);
  P.pol.length = 0;
  run(14);
  o['問到病史'] = P.hist === 1 && !!q.mate;
  // 要約束：先叫回來，兩人到齊才動手
  q.task = 'restrain'; q.wk = 0;
  tacPsychTaskRestrain(inc, B, q, 0.1);
  o['沒到齊不動手'] = q.wk === 0;
  run(8);
  o['自動會合'] = !q.mate && f.heldBy === null;
  tacPsychTaskRestrain(inc, B, q, 0.1);
  o['到齊才動手'] = q.wk > 0;
  // 一個人的組拆不開
  q.task = 'deesc'; q.n = 1; run(1);
  o['單人不能拆'] = !q.mate;
  // 按鈕：叫回來之後一段時間不會自己又跑掉
  q.n = 2; run(0.2); const sent = !!q.mate; tacPsychPickGuide(B, 'mate:b'); run(6);
  o['叫回來'] = sent && !q.mate;
  tacPsychPickGuide(B, 'mate:f1');
  o['手動派人'] = !!q.mate && q.mate.id === 1 && tacPsychMateHTML(B).includes('叫回來');
  return o;
})()`);
check('174. CIT 拆組：一人陪當事人、一人帶開家屬問病史，約束前自動會合', Object.values(split).every(Boolean), split);

const key = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {}, f = fam(1, 'soothe');
  P.fams.push(f);
  const lock = () => { P.doorLocked = 1; P.lockAdj = [q.c]; P.lockKeys = []; P.key = undefined; q.mate = null; q.mateNo = 0; };
  lock(); run(16);
  const real = P.key;
  o['問過鑰匙'] = real === 0 || real === 1;
  P.key = 1; P.emo = 80; tacPsychMateOpen(inc, B);
  o['還很激動先不開'] = P.doorLocked === 1;
  P.emo = 50; tacPsychMateOpen(inc, B);
  o['緩下來才開'] = P.doorLocked === 0;
  f.hurt = 1; q.mate = null; run(14);
  o['受傷家屬有人包紮'] = f.hurt === 2;
  return o;
})()`);
check('175. CIT 拆組：找備用鑰匙開門、替受傷家屬包紮', Object.values(key).every(Boolean), key);

const jam = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 40 && !inc; i++) { const v = spawn({ k: 'hiway' }); if (v) inc = v; }
  const u = S.units.find((x) => x.code === '71' && x.st === 'idle');
  Object.assign(u, { inc: inc.id, st: 'work', x: inc.ax, y: inc.ay }); inc.rev = 1; reindex();
  tacOpen(inc);
  const B = inc.tac, rd = B.traf.rd, o = {};
  S.t = inc.t0 + 10; const early = tacRdQ0(inc, rd);
  S.t = inc.t0 + 200; const late = tacRdQ0(inc, rd);
  o['越晚到塞越長'] = late >= early && (late > early || rd.wk.length < rd.ln);
  rd.wk = Array.from({ length: rd.ln }, (_, i) => i);
  o['全部堵住一定有車陣'] = tacRdQ0(inc, rd) > 0;
  tacRoadTpl(B, 'full', 1); rd.qL = 500; inc.pol = 0;
  const amb = { st: 'tx', x: inc.ax, y: inc.ay };
  const slow = tacRdLeaveM(amb); inc.pol = POL_ST.here; const pol = tacRdLeaveM(amb);
  // 事故車只佔一個車道：開放其餘車道後就不必從車陣裡擠出去
  rd.wk = [1];
  tacRoadTpl(B, 'one', 1);
  o['全線封閉時救護車難離場'] = slow < pol && pol < 1 && tacRdLeaveM(amb) === 1;
  return o;
})()`);
check('176. 塞車從車禍發生就開始；全線封閉時救護車離場變慢', Object.values(jam).every(Boolean), jam);
