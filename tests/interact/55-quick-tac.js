// 標題畫面的示範背景與快速戰術模式：不碰存檔、成就、統計，也不改變同一種子的新局
'use strict';
const { check, createAppSandbox } = require('./harness');

const stage = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const sig = () => JSON.stringify([uid, S.seed, S.money, S.hyd.length, S.units.map((u) => [u.id, u.cs, u.x, u.y])]);
  const run = () => { for (let i = 0; i < 1500; i++) step(0.05); return JSON.stringify([uid, S.rep, S.inc.map((i) => [i.id, i.k, i.x, i.y])]); };
  // 測試模式不演示範
  titleOpen();
  o.quiet = !TSTG.on;
  titleStart('cont', 1);
  const a0 = sig(), a1 = run();
  // 同一個種子：先看一段示範再開局
  titleStageReset(7);
  delete S.mode;
  titleOpen();
  TSTG.on = true;
  titleStageBuild();
  o.hero = S.side === 'title' && findInc(TSTG.hero).k === 'hifire' && onScene(findInc(TSTG.hero)).length > 4;
  msg = '存檔頁的訊息';
  for (let i = 0; i < 1400; i++) titleStageStep(0.05);
  o.msg = msg === '存檔頁的訊息';
  o.moved = S.t > TSTG_T0 + 30 && TSTG.i > 3;
  // 固定鏡頭：車與火照跑，選擇會記住
  o.live = titleLiveHTML().includes('data-tt="cam"') && titleLiveHTML().includes('鏡頭移動：開');
  titleAct('cam');
  const t0 = S.t;
  for (let i = 0; i < 100; i++) titleStageStep(0.05);
  o.calm = TSTG.calm && titleStageCalm() && S.t > t0 + 5 && titleLiveHTML().includes('鏡頭移動：關');
  titleAct('cam');
  o.full = !TSTG.calm && !titleStageCalm();
  achCheck(); saveAuto();
  o.clean = !saveRead(1) && !localStorage.getItem('hcfb.lore.tac');
  titleStart('cont', 1);
  o.same = sig() === a0 && run() === a1;
  o.off = !TSTG.on && !S.side && !TAC.open;
  return o;
})()`);
check(
  '185. 標題背景的示範：主角是集合住宅火警、鏡頭會換、可固定鏡頭、不存檔；看過示範再開局，同一種子結果不變',
  Object.values(stage).every((v) => v === true),
  stage,
);

const q = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleOpen();
  o.menu = titleMainHTML().includes('data-tt="quick"');
  titleAct('quick');
  o.page = TITLE.v === 'quick' && quickPageHTML().includes('data-tt="play:apt"') && quickPageHTML().includes('還沒打過');
  titleAct('play:apt');
  const inc = () => findInc(QT.inc), B = inc().tac;
  o.open = TAC.open && !TITLE.on && S.side === 'quick' && B.sq.length > 0;
  // 五到七層、沒有地下室、從住戶樓層起火；一般家庭格局、住宅地；報案說的樓層對得上
  const bad = [];
  for (let s = 1; s <= 12; s++) {
    quickStart('apt', s);
    const i = inc(), b = i && i.tac;
    if (!b || b.bf || b.F < 5 || b.F > 7 || b.of < 1 || b.of > b.F - 2 || !quickHome(i.x, i.y) || !['end', 'center', 'single', 'point', 'quad'].includes(b.L.cv) || !tacTxt(i).includes('一二三四五六七'[b.of] + '樓')) bad.push([s, b && [b.bf, b.F, b.of, b.L.cv]]);
  }
  o.scene = !bad.length || bad;
  // 同一個種子是同一場
  const sig = () => JSON.stringify([S.seed, inc().addr, inc().tac.F, inc().tac.of, inc().tac.vtot, onScene(inc()).map((u) => u.cs)]);
  quickStart('apt', 5); const s1 = sig(); quickStart('apt', QT.seed); o.again = sig() === s1;
  // 離開要點兩次，離開就回到情境清單、不計分
  tacExitClick(inc()); o.arm = TAC.open;
  tacExitClick(inc()); quickStep();
  o.exit = !TAC.open && TITLE.on && TITLE.v === 'quick' && quickPageHTML().includes('沒有計分') && !localStorage.getItem('hcfb.quick');
  // 只靠 SOP 不計成績；親自下令才記，只留最好的一次
  titleAct('play:apt');
  const rep = (grade, avg, own) => { TAC.B.pcU = own ? { 1: 1, 2: 1 } : {}; TAC.B.decN = 0; return quickRepHTML({ grade, avg }); };
  o.sop = rep('S', 100, false).includes('SOP') && !quickBest.apt;
  rep('B', 80, true); rep('A', 78, true); rep('C', 90, true);
  o.best = quickBest.apt.g === 'A' && quickBest.apt.avg === 78 && quickBest.apt.n === 3 && JSON.parse(localStorage.getItem('hcfb.quick')).apt.g === 'A';
  // 生涯完全不受影響
  ACH.off = false; achT = -1e9; achTick(); saveAuto(); saveAction('save:1'); statsRecord(inc(), 1, 0);
  o.career = !saveRead(1) && !Object.keys(ACH.d).length && !achCnt('tac');
  // 之後開新局是乾淨的一局
  tacClose('x'); quickStep();
  titleAct('new'); titleAct('start:cont');
  o.fresh = !S.side && S.mode === 'cont' && S.t === 0 && S.spawn < 100 && quickRepHTML({ grade: 'S', avg: 100 }) === '';
  return o;
})()`);
check(
  '186. 快速戰術：集合住宅情境固定條件、同種子同一場、離開要確認、只記親自指揮的最佳成績、不影響生涯',
  Object.values(q).every((v) => v === true),
  q,
);

// 三個非火災情境：案類、警方到場、一般等級的規模、同種子同一場，能一路打到結案並記成績
const more = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const inc = () => findInc(QT.inc);
  const sig = () => JSON.stringify([inc().addr, inc().pm.sc, inc().tac.F, inc().tac.vtot, onScene(inc()).map((u) => u.cs)]);
  titleOpen('quick');
  o.menu = ['apt', 'rtf', 'cit', 'rtc', 'hwy'].every((k) => quickPageHTML().includes('data-tt="play:' + k + '"') && quickPageHTML().includes(QUICK[k].tip));
  for (const [id, kind, ok] of [
    ['rtf', 'lonewolf', (B, i) => B.rtf && !B.rtf.cleared && i.rlv === 0 && B.F <= 2 && B.vtot > 2],
    ['cit', 'psych', (B, i) => B.psych && B.psych.scn !== 'selfcall' && i.pol >= POL_ST.going && i.polT <= 10],
    ['rtc', 'rtc', (B) => B.sc.k === 'mvc' && B.vtot > 0],
    ['hwy', 'pileup', (B, i) => i.z === 'hiway' && B.traf.rd.shd === 1 && tacRdWx(B).length >= 4],
  ]) {
    const bad = [];
    for (let s = 1; s <= 8; s++) {
      quickStart(id, s);
      const i = inc();
      if (!TAC.open || !i || i.k !== kind || !i.tac.sq.length || !ok(i.tac, i)) bad.push(s);
    }
    quickStart(id, 14);
    const a = sig();
    quickStart(id, 14);
    if (sig() !== a) bad.push('same');
    const B = inc().tac;
    B.played = 1;
    B.decN = 2;
    for (let n = 0; n < 9000 && !B.report; n++) step(0.05);
    tacOutroEnd();
    if (!B.report || $('tacRep').hidden || !quickBest[id] || quickBest[id].n !== 1) bad.push('end');
    o[id] = !bad.length || bad;
  }
  o.own = !quickBest.apt && !saveRead(1);
  return o;
})()`);
check(
  '196. 快速戰術的 RTF、CIT、車禍救助：情境條件正確、同種子同一場、能打到結案並各自記成績',
  Object.values(more).every((v) => v === true),
  more,
);
