// 大傷檢傷官：擴音呼叫可行走傷患、檢傷標記；車禍漏油：不必接肺力閥、止漏與木屑吸附（第八關種子 20 會漏油；新增分隊等改動會改變亂數序列，必要時重找種子）
'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  // 檢傷流程用單一分區的遊覽車車禍；客機迫降（機身區＋油池疏散區兩個分區）另驗收結案、不致評鑑歸零
  const MCI_RUN = (k) => {
    S.spawn = 999;
    for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = [k];
    for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = [k];
    for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
    const inc = S.inc[0];
    if (!inc) return { none: 1 };
    sendLv(inc, 3);
    reindex();
    auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000 && S.inc.includes(inc)) {
      step(0.05);
      n++;
    }
    tacInit(inc);
    const B = inc.tac;
    let vol = 0;
    for (let t = 0; t < 60000 && S.inc.includes(inc); t++) {
      step(0.05);
      if (inc.req && t % 20 === 0) answer(inc, true, false);
      vol = Math.max(
        vol,
        (inc.tacS || [B]).reduce((a, X) => a + X.sq.filter((q) => q.civv).length, 0),
      );
    }
    const Bs = inc.tacS || [B],
      sum = (f) => Bs.reduce((a, X) => a + (f(X) || 0), 0);
    return {
      closed: !S.inc.includes(inc),
      nS: Bs.length,
      call: sum((X) => X.triCall),
      walk: sum((X) => X.tri && X.tri.callN),
      tags: sum((X) => X.triTagN),
      vol,
      resc: sum((X) => X.resc),
      vt: sum((X) => X.vtot),
      lost: sum((X) => X.lost),
      over: S.over ? 1 : 0,
    };
  };
  // 種子 3：種子 1 在新地圖上，傷患在檢傷官就位前就救完了
  const { p, errs } = await page(b, 3);
  const r = await p.evaluate(`(${MCI_RUN})('buscrash')`);
  ok(
    '大傷檢傷官（擴音呼叫、檢傷標記、志願者、結案）',
    r.closed && r.call > 0 && r.walk > 0 && r.tags > 0 && r.resc >= r.vt && !errs.length,
    { ...r, errs: errs.slice(0, 3) },
  );
  await p.close();
  // 單一種子的死傷起伏很大（17 個種子裡一半零死亡，少數一次死二十多人），看兩個種子合計，上限 25%
  {
    const rs = [],
      er = [];
    for (const sd of [2, 3]) {
      const pa = await page(b, sd);
      rs.push(await pa.p.evaluate(`(${MCI_RUN})('airlanding')`));
      er.push(...pa.errs);
      await pa.p.close();
    }
    const tot = (f) => rs.reduce((a, x) => a + x[f], 0);
    ok(
      '客機迫降分區（機身區＋油池疏散區）：檢傷官呼叫、結案、傷亡受控不致評鑑歸零',
      rs.every((x) => x.closed && x.nS === 2 && x.call > 0 && !x.over) &&
        tot('lost') <= Math.ceil(tot('vt') * 0.25) &&
        !er.length,
      { rs, errs: er.slice(0, 3) },
    );
  }
  const q = await page(b, 20);
  const v = await q.p.evaluate(() => {
    TRAIN.pass = TRAIN.pass.map(() => 1);
    TRAIN.pass[7] = 0;
    trainStart(8);
    const inc = S.inc.find((i) => i.id === TRAIN.inc);
    let t = 0;
    for (; t < 400 && !TAC.open; t++) {
      step(0.05);
      trainStep();
    }
    const B = inc.tac;
    if (!B || !B.chem) return { noLeak: 1 };
    TAC.id = -99;
    let mk = 0;
    for (t = 0; t < 30000 && TRAIN.inc; t++) {
      step(0.05);
      trainStep();
      if (inc.req && t % 20 === 0) answer(inc, true, false);
      mk = Math.max(mk, B.sq.filter((x) => x.mk).length);
    }
    return {
      veh: !!B.chem.veh,
      mk,
      plugged: !B.leak.on,
      absorbed: B.cells.some((x) => x.cover),
      pass: TRAIN.pass[7],
    };
  });
  ok(
    '車禍漏油：不必接肺力閥、止漏、木屑吸附，第八關通過',
    v.veh && !v.mk && v.plugged && v.absorbed && v.pass && !q.errs.length,
    { ...v, errs: q.errs.slice(0, 3) },
  );
  await q.p.close();
};
