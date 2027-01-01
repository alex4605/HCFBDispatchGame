// 五個快速模式打磨後的回歸：樓梯路障不卡死、協助溝通不綁住救護組、殘火不提早撤、評分有鑑別度、同種子重播一致
'use strict';
const { check, createAppSandbox } = require('./harness');

const sb = createAppSandbox({ seed: 7 });
const r = sb.run(`(() => {
  const o = {};
  const run = (id, s, T, each) => {
    titleOpen('quick'); quickStart(id, s);
    const inc = findInc(QT.inc), B = inc.tac;
    B.played = 1; B.decN = 2;
    let n = 0;
    for (; n < T * 20 && !B.report; n++) { step(0.05); if (each) each(inc, B, n / 20); }
    return [inc, B, n / 20];
  };
  // RTF：種子 54 每座樓梯都被路障封住，救助組會架梯，警方也會拆完，現場結得掉
  let lad = 0;
  const [, B1, t1] = run('rtf', 54, 200, (inc, B) => {
    if (B.sq.some((q) => q.task === 'pitchlad')) lad = 1;
  });
  o.rtf = [t1, lad, !!B1.report, B1.report && B1.report.sc.rtf];
  tacOutroEnd();
  // CIT：結得掉，而且評等裡有溝通降階
  const [inc2, B2, t2] = run('cit', 2, 200);
  o.cit = [t2, !!B2.report, B2.report && B2.report.sc.cit];
  // 同一個人、不同的處置過程要分得出高下
  const P = B2.psych, g = (p, dur) => { Object.assign(P, p); return tacGradeCit(B2, dur, []); };
  const calm = g({ resolution: 'voluntary', escalated: 0, hotT: 10, restE: undefined }, 60);
  const late = g({ resolution: 'voluntary', escalated: 0, hotT: 50, restE: undefined }, 100);
  const force = g({ resolution: 'restraint', restE: 70, hotT: 50 }, 100);
  const hurt = g({ resolution: 'selfharm', restE: undefined, hotT: 50 }, 100);
  o.gr = [calm, late, force, hurt].map(Math.round);
  o.order = calm === 100 && calm > late && late > force && force > hurt;
  tacOutroEnd();
  // 殘火：手上那一室快打完了就再撐一下，還燒得旺就照舊撤
  titleOpen('quick'); quickStart('apt', 1);
  const B3 = findInc(QT.inc).tac, x = B3.cells.find((y) => y.ty === 'room'), q = { task: 'attack', line: 1, f: x.f, c: x.c, tf: x.f, tc: x.c };
  x.h = 0.1; const near = tacNearOut(B3, q);
  x.h = 0.8; const big = tacNearOut(B3, q);
  o.near = near && !big;
  tacOutroEnd();
  // 同種子重播：連續玩兩次過程一模一樣
  const sig = () => {
    const [, B, t] = run('apt', 4, 60);
    const k = t + '|' + B.sq.map((s) => [s.cs, s.task, s.f, +s.c, +(s.air || 0).toFixed(4)]).join(';') + '|' + B.cells.reduce((a, y) => a + y.h, 0).toFixed(6);
    tacOutroEnd();
    return k;
  };
  o.same = sig() === sig();
  return o;
})()`);
check(
  '226. 樓梯全被路障封住的 RTF 會改用梯子並正常結案，CIT／RTF 評等有專屬項目且分得出高下',
  r.rtf[2] &&
    r.rtf[1] &&
    r.rtf[0] < 160 &&
    typeof r.rtf[3] === 'number' &&
    r.cit[1] &&
    typeof r.cit[2] === 'number' &&
    r.order,
  r,
);
check('227. 殘火快打完時不會為了換氣瓶放著復燃，同一個種子重玩過程完全相同', r.near && r.same, r);
