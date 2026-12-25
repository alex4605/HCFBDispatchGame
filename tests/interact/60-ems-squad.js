// 救護編組普及到所有戰術案件；兩人在一般案件也能拆開
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const all = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = 9e9;
  const o = { n: 0, none: [], bad: [], over: [] };
  for (const k of Object.keys(TACK)) {
    if (!KIND[k]) continue;
    let inc = null;
    for (let i = 0; i < 60 && !inc; i++) { const v = spawn({ k }); if (v && (k === 'forest' || tacHas(v))) inc = v; }
    if (!inc) { o.none.push(k); continue; }
    inc.rev = 1;
    const u = S.units.find((x) => x.code === '91' && x.st === 'idle');
    Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y }); reindex();
    tacInit(inc); tacSync(inc);
    const B = inc.tac, q = B.sq.find((x) => x.u === u.id);
    o.n++;
    if (!q || q.ty !== 'ems') o.bad.push(k);
    else if (!B.psych && B.cells.some((x) => x.f >= 0 && !tacEmsSafe(x) && ['care', 'search', 'move'].some((t) => tacCan(B, q, t, x.f, x.c) === ''))) o.over.push(k);
    Object.assign(u, { inc: null, st: 'idle' }); S.inc = S.inc.filter((x) => x !== inc); reindex();
  }
  o.nil = tacEmsKind('ems') === null;
  return o;
})()`);
check('190. 救護編組：所有戰術案件的救護車都下車編組，而且只能去沒有煙熱、危害的地方', all.n >= 85 && !all.none.length && !all.bad.length && !all.over.length && all.nil, all); // prettier-ignore

const SETUP = `
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 60 && !inc; i++) inc = spawn({ k: 'mfire' }) || null;
  inc.rev = 1;
  const u = S.units.find((x) => x.code === '91' && x.st === 'idle');
  Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y }); reindex();
  tacInit(inc); tacSync(inc);
  const B = inc.tac, q = B.sq.find((x) => x.u === u.id), W = [];
  for (const x of B.cells) Object.assign(x, { h: 0, s: 0, gh: 0, o2: 21, hz: 0, cz: 0, vic: 0, pin: 0, hid: 0, rub: 0, srch: 1, bedv: 0, lbv: 0 });
  // 一樓找離出口最近的一格，和它的鄰格
  const f = B.bf, len = (c) => { const p = tacEmsMatePath(B, f, c, -1, 0); return p ? p.length : 99; };
  const c1 = B.cells.filter((x) => x.f === f).map((x) => x.c).sort((a, b) => len(a) - len(b))[0], c2 = tacNb(B, f, c1)[0];
  const A = tacCel(B, f, c1), D = tacCel(B, f, c2);
  Object.assign(q, { f, c: c1, tf: f, tc: c1, nf: f, nc: c1, mt: 0, n: 2, task: 'care', rdy: 0 });
  A.vic = 1; A.vh = 0.5; B.pts.length = 0; B.civs = [];
  const run = (sec, fn) => { for (let t = 0; t < sec; t += 0.1) { S.t += 0.1; if (fn) fn(); tacEmsMateStep(inc, B, 0.1); } };`;

const split = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {};
  D.vic = 1; D.vh = 0.6;
  run(0.2);
  o['自動派一人去照顧另一處'] = !!q.mate && q.mate.k === 'care' && q.mate.c === c2;
  run(4);
  o['兩處都在處置'] = tacCared(D) && tacCareSolo(D) && tacCareSolo(A);
  D.careT = S.t + 1; D.careS = 0; const full = tacVicWait(B, D); D.careS = S.t + 1;
  o['一個人效果較差'] = tacVicWait(B, D) > full && tacVicWait(B, D) < 0;
  o['拆開時不算空閒'] = tacEmsBusy(q);
  const html = tacEmsMateHTML(B);
  o['看得到分工'] = html.includes('叫回來') && html.includes('照顧');
  q.task = 'search'; o['搬運前先等人'] = tacEmsMateHold(q);
  run(5); o['自動會合'] = !q.mate && !tacEmsMateHold(q);
  q.task = 'care'; run(1.2); const sent = !!q.mate;
  tacEmsMatePick(inc, B, q.u + '|b'); run(8);
  o['叫回來就不再自動跑掉'] = sent && !q.mate;
  tacEmsMatePick(inc, B, q.u + '|care,' + f + ',' + c2);
  o['手動指派'] = !!q.mate && q.mate.k === 'care';
  run(1); D.s = 0.5; run(0.2);
  o['路上有煙就各自撤出'] = q.mate.ph === 'exit' ? q.task === 'exit' : q.mate.ph === 'back';
  q.mate = null; q.mateNo = 0; D.s = 0; q.task = 'care'; q.tf = f; q.tc = c1; q.n = 1; run(1.5);
  o['一個人的組拆不開'] = !q.mate;
  return o;
})()`);
check('191. 救護組拆組（一般案件）：一人留守、一人照顧另一處，搬運前自動會合，有煙不硬走', Object.values(split).every(Boolean), split); // prettier-ignore

const out = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {};
  A.vh = 0.4;
  B.pts.push({ id: 1, sev: 'red', hp: 0.6, t: S.t, cont: 0 });
  run(0.2); const k1 = q.mate && q.mate.k; run(12);
  o['一人到集結處'] = k1 === 'ccp' && tacEmsMateCcp(B);
  B.pts.length = 0; run(14);
  o['傷患送走就回來'] = !q.mate;
  // 能走的人：帶出去才算救出，途中仍算在現場
  const resc = B.resc; let most = 0;
  D.vic = 1; D.vh = 0.9; q.mateNo = 0;
  run(25, () => { most = Math.max(most, tacSqCarry(q)); });
  o['帶能走的人出去'] = D.vic === 0 && most === 1 && B.resc === resc + 1 && tacSqCarry(q) === 0;
  // 同一處三個人、兩個能走：帶完能走的，再兩人一起搬剩下的
  D.vic = 0; A.vic = 3; A.vh = 0.7; q.task = 'search'; q.wk = 0; q.mateNo = 0;
  o['搬運時自動拆開'] = tacEmsMateSplit(inc, B, q, A) && q.mate.k === 'walk' && q.task === 'care';
  let n = 0;
  for (; n < 400 && q.task === 'care'; n++) { run(0.1); if (A.vic === 1) A.vh = 0.4; }
  o['剩下的接著搬'] = A.vic === 1 && q.task === 'search' && !q.mate;
  return o;
})()`);
check('192. 救護組拆組（一般案件）：到集結處顧等車的傷患、帶能走的人出去', Object.values(out).every(Boolean), out);
