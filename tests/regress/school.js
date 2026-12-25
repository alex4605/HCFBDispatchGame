'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 確定性測試：訓練隊出動並自動進入戰術畫面後，直接撲滅火勢，驗證目標判定、通過、解散與解鎖流程
  const r = await p.evaluate(() => {
    localStorage.removeItem('hcfb.train');
    TRAIN.pass = [0, 0, 0];
    const lock = !tacUnlocked();
    trainStart(1);
    const inc = S.inc.find((i) => i.id === TRAIN.inc),
      crew = onScene(inc).map((u) => u.cs);
    let t = 0;
    for (; t < 400 && !TAC.open; t++) {
      step(0.05);
      trainStep();
    }
    const B = inc.tac;
    if (!B) return { lock, crew, noTac: 1 };
    for (let i = 0; i < 40; i++) {
      step(0.05);
      trainStep();
    }
    for (const x of B.cells) {
      x.h = 0;
      x.emb = 0;
      x.vic = 0;
      x.pin = 0;
    }
    B.pts = [];
    B.resc = B.vtot;
    B.tx = B.vtot;
    for (let i = 0; i < 40 && TRAIN.inc; i++) {
      step(0.05);
      trainStep();
    }
    return {
      lock,
      crew,
      open: TAC.open,
      pass1: TRAIN.pass[0],
      trainee: S.units.filter((u) => u.trainee && !u.gone).length,
      msg,
    };
  });
  ok(
    '消防學校第一關（合併基礎滅火與初期搜救：出動、判定通過、解散）',
    r.lock && r.pass1 && !r.open && !r.trainee && r.crew.every((c) => /^訓中/.test(c)) && !errs.length,
    r,
  );
  const rAll = await p.evaluate(() => {
    TRAIN.pass = Array(TRAIN_N).fill(0);
    trainSkip();
    const openLv = (lv) => {
      trainStart(lv);
      const ic = S.inc.find((i) => i.id === TRAIN.inc);
      for (let t = 0; t < 400 && (!TAC.open || S.units.some((u) => u.trainee && u.st === 'go')); t++) {
        step(0.05);
        trainStep();
      }
      return ic;
    };

    // 驗證田埔山域訓練場（MTN_TC）落點於田埔分隊附近且介面可正常渲染
    const tm = SPOT.find((x) => x.n === '田埔');
    const mtnDist = tm && MTN_TC ? Math.hypot(MTN_TC.p[0] - tm.p[0], MTN_TC.p[1] - tm.p[1]) : 999;
    const mtnHtmlOk = typeof mtnTcHTML === 'function' && mtnTcHTML().includes('田埔山域訓練場');

    // 第 3 關：7 層高樓火警（具備送水口 B.sp、雲梯車與進階戰術）
    const inc3 = openLv(3);
    const hiOk =
      !!inc3?.tac && inc3.tac.F - inc3.tac.bf === 7 && !!inc3.tac.sp && inc3.tac.sq.some((q) => q.ty === 'ladder');
    trainEnd('reset');

    // 第 2 關：RIT 編成後演習管制官觸發 MAYDAY，RIT 自動出動救出，倒地不算失敗
    // 火場每次不同：下令的路線可能太熱被拒絕、或火先滅了，最多重來 5 次
    let rit2 = { md: 0 };
    for (let r = 0; r < 5 && rit2.md !== 2; r++) {
      if (TRAIN.inc) trainEnd('reset');
      const inc2 = openLv(2),
        B2 = inc2?.tac;
      if (!B2) continue;
      B2.ai = 0;
      tacStnOpen(inc2, B2, 'icp');
      const sq = B2.sq.filter((q) => q.ty === 'pump' || q.ty === 'resc');
      let go = 0;
      for (let t = 0; t < 3000 && TRAIN.inc && B2.trMd !== 2; t++) {
        step(0.05);
        trainStep();
        if (!go && sq.every((q) => tacReady(q))) {
          go = 1;
          tacOrder(inc2, sq[sq.length - 1], 'rit', -1, 0, 1);
          const fc = B2.cells.find((x) => x.h > 0.05) || B2.cells[0];
          tacOrder(inc2, sq[0], 'attack', fc.f, fc.c, 1);
          const rm = B2.cells.find((x) => x.ty === 'room' && x.f === fc.f);
          tacOrder(inc2, sq[1], 'search', rm.f, rm.c, 1);
        }
      }
      rit2 = { md: B2.trMd, alive: !!TRAIN.inc, goal: TRAIN_LV[1].goals.some((g) => /RIT 救出/.test(g[0])) };
    }
    if (TRAIN.inc) trainEnd('reset');

    // 第 8 關：車禍破壞救援加入斷電安全（帶電時拒絕穩固／破壞）
    const inc8 = openLv(8);
    const B8 = inc8?.tac;
    const r8 = B8?.sq.find((q) => q.ty === 'resc');
    const vc8 = B8?.cells.find((x) => x.pin > 0);
    const powRefuse = !!(
      B8 &&
      B8.pwScn &&
      B8.rtcPow &&
      r8 &&
      vc8 &&
      /帶電/.test(tacMinorRefuse(B8, r8, 'stab', 0, vc8.c, []))
    );
    trainEnd('reset');

    // 第 9 關：局限空間與深坑缺氧救援（未偵測前拒絕入坑，完成偵測＋送風＋救出送醫即過關）
    const inc9 = openLv(9);
    const B9 = inc9?.tac;
    const pitOk = !!(B9 && B9.sc && B9.sc.k === 'pit');
    if (B9) {
      tacStnOpen(inc9, B9, 'icp');
      B9.pitGm = 1;
      B9.ppv = 1;
      for (const x of B9.cells) {
        x.vic = 0;
        x.pin = 0;
      }
      B9.pts = [];
      B9.resc = B9.vtot;
      B9.tx = B9.vtot;
      for (let i = 0; i < 40 && TRAIN.inc; i++) {
        step(0.05);
        trainStep();
      }
    }
    const pass9 = TRAIN.pass[8];
    if (TRAIN.inc) trainEnd('reset');

    // 第 11 關：大量傷病患移師田埔山域訓練場（不誤啟歷史總覽、維持「醫療站」名稱、落於田埔場）
    const inc11 = openLv(11);
    const lv11Ok =
      !!inc11 &&
      !inc11.hist &&
      tacStnLabel('treat', inc11, inc11.tac) === '醫療站' &&
      /田埔山域/.test(inc11.addr || '');
    trainEnd('reset');

    // 第 12 關：田埔山域訓練場山林建物防護演練（WUI）
    const inc12 = openLv(12);
    const B12 = inc12?.tac;
    const wuiInitOk = !!(B12 && B12.wui && inc12.wf && inc12.wf.trainWave);
    if (B12) {
      const gCell = B12.cells.find((x) => B12.L.N[x.c].ty === 'room' && !B12.L.N[x.c].walled);
      if (gCell) gCell.brk = 1;
      B12.trWuiDef = 1;
      inc12.wf.F.clear();
      for (const x of B12.cells) {
        x.h = 0;
        x.emb = 0;
        x.vic = 0;
      }
      B12.pts = [];
      for (let i = 0; i < 60 && TRAIN.inc; i++) {
        step(0.05);
        trainStep();
      }
    }
    const pass12 = TRAIN.pass[11];

    // 第 10 關：歷史性案件演習：建築倒塌（分 2 區）
    trainStart(10);
    const inc = S.inc.find((i) => i.id === TRAIN.inc);
    for (let t = 0; t < 1200 && !(TAC.open && tacHistReady(inc)); t++) {
      step(0.05);
      trainStep();
    }
    const initPlain = !inc.hist && !!inc.tacS && tacSideHTML(inc).includes('data-thlv');
    tacHistDeclare(inc, true);
    for (let t = 0; t < 400 && !(inc.hist && inc.hist.trStgInit); t++) {
      step(0.05);
      trainStep();
    }
    if (!inc || !inc.tacS || !inc.hist) return { noInit10: 1 };
    const secN = inc.tacS.length;
    const initOv = inc.hist.view === 'ov';
    const initStg = tacHistStageUnits(inc).length;
    const hasGoalUI = tacHistSideHTML(inc).includes('第十關：歷史性案件演習');
    inc.hist.ovTab = 'site';
    const hasIcsStrip = tacHistSideHTML(inc).includes('ICS 關鍵站點配置');
    inc.hist.ovTab = 'cmd';
    tacHistAutoUpwind(inc);
    tacHistBalanceStage(inc, true);
    tacHistSetCmd(inc, 0, 'player');
    const stgAfter = tacHistStageUnits(inc).length;
    const B0 = inc.tacS[0];
    if (!B0.st.icp) tacStnOpen(inc, B0, 'icp');
    const rub0 = B0.cells.find((x) => x.rub);
    if (rub0) rub0.shore = 1;
    for (const b of inc.tacS) {
      for (const x of b.cells) {
        x.vic = 0;
        x.pin = 0;
        x.hid = 0; // 掩埋未發現的也算已救出，否則不會結案
      }
      b.pts = [];
      b.resc = b.vtot;
      b.tx = b.vtot;
    }
    // 全部完成後要穩定 3 秒才結案
    for (let i = 0; i < 100 && TRAIN.inc; i++) {
      step(0.05);
      trainStep();
    }
    return {
      trainN: TRAIN_N,
      mtnDist: Math.round(mtnDist),
      mtnHtmlOk,
      hiOk,
      rit2,
      powRefuse,
      pitOk,
      pass9,
      lv11Ok,
      wuiInitOk,
      pass12,
      secN,
      initPlain,
      initOv,
      initStg,
      stgAfter,
      hasGoalUI,
      hasIcsStrip,
      pass10: TRAIN.pass[9],
      open: TAC.open,
      trainee: S.units.filter((u) => u.trainee && !u.gone).length,
    };
  });
  ok(
    '消防學校與田埔山域訓練場 12 關課程（RIT 啟動演練／高樓／車禍斷電／局限空間／歷史倒塌／大傷移師／山林 WUI）',
    rAll.trainN === 12 &&
      rAll.mtnDist <= 28 &&
      rAll.mtnHtmlOk &&
      rAll.hiOk &&
      rAll.rit2.md === 2 &&
      rAll.rit2.alive &&
      rAll.rit2.goal &&
      rAll.powRefuse &&
      rAll.pitOk &&
      rAll.pass9 === 1 &&
      rAll.lv11Ok &&
      rAll.wuiInitOk &&
      rAll.pass12 === 1 &&
      rAll.secN === 2 &&
      rAll.initPlain &&
      rAll.initOv &&
      rAll.initStg === 3 &&
      rAll.stgAfter === 0 &&
      rAll.hasGoalUI &&
      rAll.hasIcsStrip &&
      rAll.pass10 === 1 &&
      !rAll.open &&
      !rAll.trainee &&
      !errs.length,
    rAll,
  );
  await p.close();
};
