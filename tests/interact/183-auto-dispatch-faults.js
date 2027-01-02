// 自動派遣規則一致、赤字不會被扣款歸零、單一系統出錯不拖垮整局
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const KIT = `
  globalThis.matchMedia ??= () => ({ matches: false });
  globalThis.Image ??= class {};
  S.spawn = S.dspawn = S.donT = S.crashCd = 1e9;
  const put = (k) => { let x; for (let i = 0; i < 60 && !x; i++) x = spawn({ k }); return x; };
  const sent = (x) => S.units.filter((u) => u.inc === x.id);
`;
/** @param {number} seed @param {string} code */
const run = (seed, code) => createAppSandbox({ seed }).run('(() => {' + KIT + code + '})()');

// 1. 派遣員與戰略 AI（戰術畫面開著）：自訂編組與等地址的規則相同
/** @param {string} k @param {boolean} tac @param {boolean} custom */
const first = (k, tac, custom) =>
  run(
    7,
    `
  S.cc.disp = 6; S.cc.dispOn = 1; S.cc.nurse = 0;
  if (${custom}) S.arr = { ${k}: [['11', 5], ['91', 3]] };
  const x = put('${k}');
  x.addrAt = 20;
  TAC.open = ${tac}; TAC.id = -1;
  let early = 0;
  while (S.t - x.t0 < 19.5) { step(0.05); early = Math.max(early, sent(x).length); }
  for (let i = 0; i < 400 && !sent(x).length; i++) step(0.05);
  return { custom: arrCustom(arrKey(x)), early, all: sent(x).length, b: sent(x).filter((u) => u.code === '91').length };
`,
  );
for (const k of ['mfire', 'rtc'])
  for (const tac of [false, true]) {
    const where = k + (tac ? '（戰術畫面開著）' : '（戰略地圖）');
    const own = first(k, tac, true),
      std = first(k, tac, false);
    check('地址確認前不自動派車 ' + where, !own.early && !std.early && std.all > 0, JSON.stringify([own, std]));
    check('自動派遣依自訂編組 ' + where, own.custom && own.b >= 3 && std.b < 3, JSON.stringify([own, std]));
  }

// 2. 扣款：赤字不變、不夠扣就扣到 0，帳上記的和實際扣的一樣
const pay = run(
  7,
  `
  const net = () => acctSum(S.acct.days[0].c).net;
  const H = hazEnsure();
  acctLog('budget', -1);
  const go = (money, f) => { S.money = money; const n0 = net(); f(); return [S.money, +(net() - n0).toFixed(6)]; };
  return {
    debt: go(-700, () => payUpTo('budget', 8)),
    some: go(5, () => payUpTo('budget', 8)),
    full: go(300, () => payUpTo('budget', 8)),
    cut: go(-700, () => { H.budCut = 8; hazDaily(); }),
  };
`,
);
check('赤字時扣款不會變成加錢', pay.debt[0] === -700 && pay.debt[1] === 0, JSON.stringify(pay));
check('經費不夠時扣到 0，帳目相符', pay.some[0] === 0 && pay.some[1] === -5, JSON.stringify(pay));
check('經費足夠時照額扣款', pay.full[0] === 292 && pay.full[1] === -8, JSON.stringify(pay));
check('換日刪減預算不會清掉赤字', pay.cut[0] <= -700, JSON.stringify(pay));

// 3. 一件案件資料壞掉（故意弄壞）：其他案件照走，錯誤仍會丟出來
const bad = run(
  5,
  `
  S.cc.disp = S.cc.nurse = 0;
  const l = [put('mfire'), put('mfire'), put('mfire')];
  const b = l.map((x) => x.left);
  l[1].phs = null;
  let thrown = 0;
  for (let i = 0; i < 100; i++) try { step(0.05); } catch (e) { thrown++; }
  return { thrown, d: l.map((x, i) => b[i] - x.left), stepping: simStepping };
`,
);
check('壞掉的案件不影響其他案件倒數', bad.d[0] > 1 && bad.d[2] > 1, JSON.stringify(bad));
check('案件出錯仍會回報', bad.thrown === 100 && bad.stepping === false, JSON.stringify(bad));

// 4. 換日結算有一項出錯：其他項目照常結算
/** @param {string} brk */
const day = (brk) =>
  run(
    5,
    `
  S.cc.disp = S.cc.nurse = 0;
  S.t = DAY_LEN * S.day - 0.01;
  const m = S.money, d = S.day;
  ${brk}
  let thrown = 0;
  for (let i = 0; i < 20; i++) try { step(0.05); } catch (e) { thrown++; }
  return { thrown, day: S.day - d, gain: S.money - m };
`,
  );
const ok = day(''),
  brk = day("councilDaily = () => { throw new Error('測試用錯誤'); };");
check('沒有出錯時換日結算有收入', ok.thrown === 0 && ok.day === 1 && ok.gain !== 0, JSON.stringify(ok));
check(
  '一項結算出錯，當天的經費照常撥入',
  brk.thrown === 1 && brk.day === 1 && brk.gain === ok.gain,
  JSON.stringify([ok, brk]),
);

// 5. 主迴圈：一段出錯不擋其他段；同一個錯誤不重複洗掉提示
const lp = run(
  5,
  `
  const say = console.error; console.error = () => {};
  const n0 = faults, e0 = INSP.err.length;
  let ran = 0;
  loopTry('畫面', () => { throw new Error('測試用錯誤'); });
  const first = msg; msg = '其他提示';
  loopTry('畫面', () => { throw new Error('測試用錯誤'); });
  loopTry('面板', () => ran++);
  console.error = say;
  return { ran, n: faults - n0, err: INSP.err.length - e0, first, msg };
`,
);
check('主迴圈一段出錯，後面照跑並記進督察室', lp.ran === 1 && lp.n === 2 && lp.err === 1, JSON.stringify(lp));
check('同一個錯誤只提示一次', /系統異常/.test(lp.first) && lp.msg === '其他提示', JSON.stringify(lp));
