'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  const r = await p.evaluate(() => {
    const k = 'mfire';
    S.spawn = 999;
    for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
    for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
    for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
    const inc = S.inc[0];
    sendLv(inc, 2);
    reindex();
    auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) {
      step(0.05);
      n++;
    }
    tacInit(inc);
    const B = inc.tac;
    let t = 0;
    for (; t < 24000 && !B.hOK && S.inc.includes(inc); t++) step(0.05);
    if (!B.hOK) return { skip: 1 };
    tacOpen(inc);
    S.cc = { disp: 5, dispOn: 1, nurse: 0, nurseOn: 0, t: 0 };
    tacHandoff(inc, B);
    // 正在照護、轉送傷患的救護車不算（交接前就在現場，不是補派）
    const idleOn = () => onScene(inc).filter((u) => !(u.load > 0) && u.st !== 'tx').length;
    const left = idleOn();
    auto(inc);
    stratAI(2);
    let maxAfter = idleOn();
    let t2 = 0;
    for (; t2 < 12000 && S.inc.includes(inc); t2++) {
      step(0.05);
      if (S.inc.includes(inc)) maxAfter = Math.max(maxAfter, idleOn());
    }
    return { left, maxAfter, handed: !!inc.handed, closed: !S.inc.includes(inc), open: TAC.open };
  });
  ok(
    '交給轄區分隊善後（不遭 AI 派遣員重複補派回場）',
    !r.skip && r.left <= 1 && r.maxAfter <= 1 && r.handed && r.closed && !r.open && !errs.length,
    r,
  );
  await p.close();
};
