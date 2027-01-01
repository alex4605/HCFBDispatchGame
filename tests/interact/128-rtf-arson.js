// RTF 遇到嫌犯縱火：玩家指揮、由 SOP 代管時，會自己叫幫浦車滅火、叫救助器材車灌氣瓶，不會卡住結不了案
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 1 }).run(`(() => {
  const o = {};
  const open = (sop) => { titleOpen('quick'); quickStart('rtf', 12); const inc = findInc(QT.inc); inc.tac.sop = sop; return [inc, inc.tac]; };
  const has = (inc, cs) => S.units.filter((u) => u.inc === inc.id && cs.includes(u.code)).length;
  // 種子 12 一定會縱火，原本沒有派幫浦車：兩輛幫浦車出動，火滅、結案、無人罹難
  const [inc, B] = open(1);
  let n = 0;
  o.none = has(inc, ['11', '16']);
  for (; n < 300 * 20 && S.inc.includes(inc); n++) {
    step(0.05);
    if (n % 20 === 0 && inc.req) answer(inc, true, false);
    if (B.reqFp && o.pump === undefined) o.pump = has(inc, ['11', '16']);
  }
  o.t = n / 20;
  o.closed = !S.inc.includes(inc) && !!B.report && !B.lost;
  tacOutroEnd();
  // 開始用備用瓶：叫來的是救助器材車，不是特搜分隊的幫浦車
  const [i2, B2] = open(1);
  B2.airE = 2;
  for (let i = 0; i < 60; i++) step(0.05);
  o.air = has(i2, ['71']);
  // SOP 關掉：由玩家自己決定要不要叫
  const [i3, B3] = open(0);
  B3.airE = 2;
  for (let i = 0; i < 1200; i++) step(0.05);
  o.off = has(i3, ['71', '11', '16']);
  return o;
})()`);
check(
  '495. RTF 縱火時 SOP 會叫兩輛幫浦車並結案，氣瓶用完會叫救助器材車；SOP 關掉就不代叫',
  r.none === 0 && r.pump === 2 && r.closed && r.air === 1 && r.off === 0,
  r,
);
