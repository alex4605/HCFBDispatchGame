// 近日修改總檢查修正的問題：主任秘書的建議按鈕開對子頁面、只有一組人的住警器案件不會卡在送水口
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const go = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, H = hrEnsure();
  H.morale = 40;
  const L = secNowLines().find((l) => /士氣剩/.test(l.t));
  o['士氣低落時主任秘書會提'] = !!L;
  const h = secGoHTML(L && L.tab), v = (h.match(/data-hqtab="([^"]+)"/) || [])[1];
  hqAhSub = 'acct';
  hqFocus('sec');
  handleHqClick({ hqtab: v });
  o['按鈕直接開到人事頁'] = hqTab === 'acct' && hqAhSub === 'hr' && hqHTML().includes('data-hrpol=');
  o['一般科室的按鈕照舊'] = secGoHTML('mgmt').includes('data-hqtab="mgmt"') && secGoHTML('sec') === '';
  return o;
})()`);
check('361. 主任秘書談士氣、健康與勤休時，按鈕直接開到會計人事的人事頁', Object.values(go).every(Boolean), go);

const alarm = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {};
  S.spawn = S.dspawn = 1e9;
  S.inc = [];
  const inc = spawnK({ k: 'alarm' });
  sendLv(inc, 2);
  reindex();
  for (let i = 0; i < 8000 && !inc.rev; i++) step(0.05);
  tacInit(inc);
  const B = inc.tac, sent = [];
  const mk = (ty, u) => ({ ty, u, cs: ty + u, f: -1, c: 0, task: 'idle', side: B.sp ? B.sp.side : 'S', hp: 1, air: 1 });
  // 只看派不派去送水口：其他判斷換成固定結果
  const keep = [tacOrder, tacCan, tacHydOK];
  tacOrder = (_i, q, k) => (sent.push(q.u + k), true); tacCan = () => ''; tacHydOK = () => true;
  const run = (sq, burning) => {
    sent.length = 0;
    const b = { ...B, sq, sp: { side: 'S', on: 0 }, of: B.bf + 4, exp: {}, expL: {} };
    tacAiWater({ inc, B: b, free: sq.slice(), take() {}, burning, spare: 0 });
    return sent.join();
  };
  o['只有一組、還沒看到火：不綁在送水口'] = run([mk('pump', 1)], []) === '';
  o['只有救護同行也一樣'] = run([mk('pump', 1), mk('ems', 2)], []) === '';
  o['有第二組可以查看：照常去加壓'] = run([mk('pump', 1), mk('resc', 2)], []) === '1stand';
  o['已經看到火：照常去加壓'] = run([mk('pump', 1)], [{}]) === '1stand';
  [tacOrder, tacCan, tacHydOK] = keep;
  return o;
})()`);
check('362. 住警器案件只來一組人時先查看樓層，不會停在送水口結不了案', Object.values(alarm).every(Boolean), alarm);
