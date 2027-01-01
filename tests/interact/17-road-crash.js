// 互動回歸測試 43～46：車禍救助、道路模式
'use strict';

const { check, createAppSandbox } = require('./harness');

// 43) 車禍救助（道路場面）：道路帶狀場面（屏障車、預警距離、警方交管、救護車下游、範本、拖曳與斜停）
const roadCheck43 = (() => {
  const s43 = createAppSandbox({ seed: 43 });
  return s43.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 1200; t++) step(0.05);
    // 剛到場的車下一次更新才會排停車位
    for (let t = 0; t < 100 && tacRdUnits(inc).some((u) => S.t - u.at < 2); t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord', k: inc.k, var: B && B.L.var };
    const kindOk = /^(fwy|viaduct)$/.test(rd.k) && rd.shd === 1 && rd.Z > 0;
    // 自動配置：屏障車在作業區上游、斜停；救護車在下游
    const us = tacRdUnits(inc);
    const R0 = tacRoadRisk(inc, B);
    const blkP = R0.blkU && rd.pos[R0.blkU.id];
    const autoOk = !!blkP && blkP.x > rd.Z && Math.abs(blkP.a) >= 10 && TAC_RD_BIG.includes(R0.blkU.code);
    const amb = us.filter((u) => isAmb(u));
    const ambDown = amb.every((u) => rd.pos[u.id] && rd.pos[u.id].x < -rd.Z);
    // 範本：單車道只封作業車道、全線封閉封全部本向車道、封閉車道相鄰
    tacRoadTpl(B, 'one', 1);
    const one = rd.cl.filter((l) => l >= 0).length;
    tacRoadTpl(B, 'full', 1);
    const full = rd.cl.filter((l) => l >= 0).length;
    const contig = (() => { const c = rd.cl.filter((l) => l >= 0).sort((a, b) => a - b); return c.every((l, i) => !i || l === c[i - 1] + 1); })();
    tacRoadTpl(B, 'two', 1);
    const tplOk = one >= 1 && full === rd.ln && one <= full && contig && rd.tpl === 'two';
    // 拿掉屏障車：防護係數下降、每人風險升高
    const P0 = R0.P, p10 = R0.p1;
    rd.noBlk = 1;
    for (const u of us) if (rd.pos[u.id] && !isAmb(u)) tacRoadPlace(inc, B, u, -rd.Z - 20, rd.wk[0]);
    const settle = () => { for (let t = 0; t < 60; t++) tacRdMoveStep(inc, B, 1); };
    settle();
    const R1 = tacRoadRisk(inc, B);
    const riskOk = !R1.blkU && R1.P < P0 && R1.p1 > p10 * 2;
    // 斜停切換、拖回上游當屏障
    const bu = R0.blkU;
    tacRoadPlace(inc, B, bu, rd.Z + 20, rd.wk[0]);
    const a0 = rd.pos[bu.id].a;
    tacRoadAngle(B, bu);
    const angOk = rd.pos[bu.id].a !== a0 && rd.pos[bu.id].man === 1;
    tacRdMoveStep(inc, B, 0);
    const mvOk = !tacRoadRisk(inc, B).blkU && rd.mv[bu.id].T >= 5; // 還在路上不算屏障
    settle();
    const R2 = tacRoadRisk(inc, B);
    const backOk = mvOk && !!R2.blkU && R2.P > R1.P;
    // 救護車停上游：裝載較慢
    const am = amb[0];
    let loadOk = true;
    if (am) {
      const m0 = tacRoadLoadM(B, am);
      tacRoadPlace(inc, B, am, rd.Z + 40, rd.wk[0]);
      settle();
      loadOk = m0 === 1 && tacRoadLoadM(B, am) === 1.6;
    }
    // 交回自動：屏障車回到上游
    tacRoadReset(B);
    for (const k in rd.pos) delete rd.pos[k];
    tacRoadStep(inc, B);
    settle();
    tacRoadStep(inc, B);
    const resetOk = !rd.noBlk && rd.risk && rd.risk.blk !== null && typeof rd.risk.P === 'number';
    // 存檔只留數值
    const saveOk = JSON.stringify(rd).length > 0 && Object.values(rd.risk).every((v) => v === null || typeof v !== 'object');
    const ok = kindOk && autoOk && ambDown && tplOk && riskOk && angOk && backOk && loadOk && resetOk && saveOk;
    return { ok, k: rd.k, kindOk, autoOk, ambN: amb.length, ambDown, tplOk, one, full, riskOk, P0, P1: R1.P, angOk, backOk, loadOk, resetOk, saveOk };
  })()`);
})();
check(
  '43. 車禍救助（道路場面）：國道道路帶狀場面自動配置屏障車與下游救護車、封閉範本、拿掉屏障車風險升高、斜停與拖曳、救護車停上游裝載變慢',
  roadCheck43.ok,
  roadCheck43,
);

// 44) 車禍救助（工具與交通）：油壓／電池器材取捨、塞車與後到車輛、逐步開放與拖吊、高公局防撞緩衝車、國道警察與高公局默契
const roadCheck44 = (() => {
  const s44 = createAppSandbox({ seed: 44 });
  return s44.run(`(() => {
    // 車輛數值：電動破壞剪對重型車輛只有油壓的 0.8 倍
    const cfg = vehFactoryCfg('71'), it = cfg.items.find((x) => x.slot === 'cutter');
    const st0 = vehEval('71', cfg).stats;
    if (it) it.tier = 'elec';
    const st1 = vehEval('71', cfg).stats;
    const statOk = !!it && st0.elecTool === 0 && st0.extrHeavy === st0.extrMult && st1.elecTool >= 1 &&
      Math.abs(st1.extrHeavy - st1.extrHyd * 0.8) < 0.01 && st1.extrMult > st1.extrHeavy && /0\\.8 倍/.test(VEH_ITEMS.cutter.tiers.elec.desc);
    S.spawn = 999;
    // 要有小客車的事故（有些抽到的是全大型車）：換到有為止
    let inc = null;
    for (let i = 0; i < 12; i++) {
      S.inc = [];
      inc = spawnK({ k: 'hiway' });
      if (!inc) continue;
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacOpen(inc);
      for (let t = 0; t < 600; t++) step(0.05);
      if (inc.tac && inc.tac.L.N.some((x) => x.kind === 'car')) break;
    }
    if (!inc) return { ok: false, why: 'noinc' };
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const fwbOk = rd.tma >= 1 && (rd.tma === 2 || rd.tmaT > 0);
    // 工具：單車道範本下，油壓多封一個車道；全電池不用
    rd.ln = 3; rd.wk = [0]; rd.clMan = 0;
    tacRoadTpl(B, 'one', 1);
    rd.tool = 'hyd'; rd.hyd = 0; tacRdHydSync(inc, B);
    const hydN = rd.cl.filter((l) => l >= 0).length;
    for (const q of B.sq) if (q.vcfg) { q.vcfg.elecTool = 2; q.vcfg.extrHyd = 1; q.vcfg.extrHeavy = 0.8; q.vcfg.extrMult = 1.96; }
    tacRoadTool(inc, B, 'elec');
    const elecN = rd.cl.filter((l) => l >= 0).length;
    const laneOk = hydN === 2 && elecN === 1 && !rd.hyd;
    // 破壞速度：電池對重型車輛 0.8／1.96，小客車照原本；連續作業要換電池；油壓救助車停太遠變慢
    const q = { cs: '測試組', ty: 'resc', u: -1, vcfg: { elecTool: 2, extrHyd: 1, extrHeavy: 0.8, extrMult: 1.96 } };
    const heavyC = { rub: 1 }, carN = B.L.N.findIndex((x) => x.kind === 'car'), carC = { f: 0, c: carN };
    const mH = tacRdExtrM(inc, B, q, heavyC, 0), mC = carN >= 0 ? tacRdExtrM(inc, B, q, carC, 0) : 1;
    let zero = 0;
    for (let t = 0; t < 280; t++) if (tacRdExtrM(inc, B, q, carC, 1) === 0) zero++;
    rd.tool = 'hyd';
    rd.pos[-1] = { x: rd.Z + 200, ln: 0, a: 0 };
    const mFar = tacRdExtrM(inc, B, q, carC, 0);
    rd.pos[-1] = { x: 0, ln: 0, a: 0 };
    const mNear = tacRdExtrM(inc, B, q, carC, 0);
    delete rd.pos[-1];
    const extrOk = Math.abs(mH - 0.8 / 1.96) < 0.01 && Math.abs(mC - 1) < 0.01 && zero >= 15 && mNear > mFar && Math.abs(mFar - mNear * 0.6) < 0.01;
    // 塞車：全線封閉回堵比單車道長；後到車輛接近現場變慢
    const pol0 = inc.pol;
    inc.pol = POL_ST.going;
    rd.clMan = 0; tacRoadTpl(B, 'full', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qFull = rd.qL;
    const fake = { st: 'go', path: [[0, 0]], inc: inc.id };
    const mFull = tacRdApproachM(fake);
    tacRoadTpl(B, 'one', 1); rd.qv = 0;
    for (let t = 0; t < 120; t++) tacRdQueue(inc, B);
    const qOne = rd.qL, mOne = tacRdApproachM(fake);
    const jamOk = qFull > qOne && mFull < mOne && mFull < 1 && inc.rdq > 0 && inc.rdq <= 1;
    inc.pol = pol0;
    // 逐步開放：先開非作業車道；有事故車的車道要等移走
    tacRoadTpl(B, 'full', 1);
    const idle = () => { for (const q of B.sq) if (tacIn(q)) { q.task = 'exit'; q.f = -1; } };
    idle();
    const open = () => { const r = tacRoadOpenLane(inc, B); for (let t = 0; t < 40 && rd.op; t++) tacRdTowStep(inc, B); return r; }; // 車道上有車要先移走，最久 35 秒
    const wk0 = rd.wk.slice(), o1 = open(), n1 = rd.cl.filter((l) => l >= 0).length, o3 = open();
    const openOk = /^開放內側車道/.test(o1) && n1 === rd.ln - 1 && /不能開放：還有 \\d+ 台事故車/.test(o3) && rd.cl.filter((l) => l >= 0).length === n1;
    // 拖吊：人都救出、火滅了，排好順序才會移走
    rd.tow = 0;
    for (const c of B.cells) if (c) { c.pin = c.vic = c.hid = c.h = c.emb = 0; c.vhz = undefined; }
    if (B.leak) B.leak.on = 0;
    tacRoadTow(inc, B);
    const towT0 = rd.towT;
    tacRdWx(B).forEach((w, i) => tacRrPick(inc, B, i));
    for (let t = 0; t < 2000 && rd.tow !== 3; t++) tacRdTowStep(inc, B);
    for (let t = 0; t < 40 || (rd.op && t < 80); t++) tacRdTowStep(inc, B);
    const o4 = open();
    for (let t = 0; t < 4 && rd.cl.some((l) => l >= 0); t++) open();
    const towOk = towT0 > 0 && rd.tow === 3 && /^開放/.test(o4) && !rd.cl.some((l) => l >= 0);
    // 高公局防撞緩衝車：到場後換下屏障車，防護不降（事故車放回原位）
    rd.wx = undefined; rd.tow = 0; rd.wk = wk0;
    tacRoadTpl(B, 'two', 1); rd.clMan = 0;
    tacRoadReset(B); rd.tma = 1; rd.tmaT = 9999; tacRoadAuto(inc, B); rd.at = {}; rd.mv = {};
    for (const q of B.sq) q.tmv = 0; // 剛到場的車都已停妥（移動中的車不算屏障）
    const R0 = tacRoadRisk(inc, B); rd.risk = { blk: R0.blkU ? R0.blkU.id : null };
    rd.tmaT = 1; tacRdFwbStep(inc, B); tacRoadAuto(inc, B);
    const R1 = tacRoadRisk(inc, B);
    const tmaOk = !!R0.blkU && rd.tma === 2 && R1.tma && !R1.blkU && R1.P >= R0.P - 1e-9;
    // 默契：高公局默契高，防撞車與標誌較快；國道案件的警方改讀國道警察默契
    syncEnsure();
    const T = (n) => { S.sync.fwb = { from: S.day - 99, ds: Array.from({ length: n }, () => S.day) }; const b = { traf: { rd: { sd: 7 } } }; tacRdFwbInit(inc, b); return b.traf.rd.tmaT; };
    const tLow = T(0), tHigh = T(SYNC_LV_HI);
    const sm = syncMult;
    syncMult = (k) => (k === 'hwp' ? 2 : 1);
    inc.pol = POL_ST.none; callPol(inc);
    const pHwy = inc.polT;
    const city = spawnK({ k: 'rtc' });
    city.pol = POL_ST.none; callPol(city);
    const pCity = city.polT;
    syncMult = sm;
    const syncOk = tLow > tHigh && pHwy >= 50 && pCity <= 45 && SYNC_LV_AG.hwp && SYNC_LV_AG.fwb && /國道警察/.test(syncHTML()) && /高公局/.test(syncHTML());
    const ok = statOk && fwbOk && laneOk && extrOk && jamOk && openOk && towOk && tmaOk && syncOk;
    return { ok, statOk, fwbOk, laneOk, hydN, elecN, extrOk, mH, mC, zero, mFar, mNear, jamOk, qFull, qOne, mFull, mOne, openOk, o1, o3, o4, towOk, tmaOk, syncOk, tLow, tHigh, pHwy, pCity };
  })()`);
})();
check(
  '44. 車禍救助（工具與交通）：電動破壞剪重型車 0.8 倍與換電池、油壓多封一個車道與動力管距離、全線封閉回堵與後到車輛變慢、逐步開放與拖吊、高公局防撞緩衝車換下屏障車、國道警察與高公局默契',
  roadCheck44.ok,
  roadCheck44,
);

// 45) 車禍救助（車輛危害）：車輛危害（翻覆、未爆氣囊、電動車高壓、電池熱失控）、戒護水線、受困者惡化時的脫困方式決策
const roadCheck45 = (() => {
  const s45 = createAppSandbox({ seed: 45 });
  return s45.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'hiway' });
    if (!inc) return { ok: false, why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacOpen(inc);
    for (let t = 0; t < 400; t++) step(0.05);
    const B = inc.tac, rd = B && B.traf && B.traf.rd;
    if (!rd) return { ok: false, why: 'nord' };
    const initOk = rd.hzI === 1;
    // 危害亂數不動道路模型原本的序列
    const sd0 = rd.sd; tacRdHzRng(rd); const rngOk = rd.sd === sd0;
    // 測試用一輛事故車（清掉 AI 的組，避免干擾）
    for (const q of B.sq) if (/stab|extr|cvl|care/.test(q.task)) q.task = 'idle';
    const xi = B.cells.findIndex((c) => c && tacRdIsWreck(B, c));
    if (xi < 0) return { ok: false, why: 'nowreck' };
    const x = B.cells[xi];
    for (const c of B.cells) if (c && c !== x) { c.pin = 0; c.vhz = undefined; c.decQ = 0; }
    if (B.leak) B.leak.on = 0;
    Object.assign(x, { pin: 1, vic: 1, vh: 0.6, stab: 0, ab: 0, exP: 0, dec: '', decQ: 0, h: 0 });
    // 翻覆：穩固 14 秒；一般 6 秒
    x.vhz = { roll: 1 }; const tRoll = tacRdStabT(x); x.vhz = {}; const tN = tacRdStabT(x);
    const q = { cs: '測試組', ty: 'resc', u: -1, hp: 1, f: x.f, c: x.c };
    // 未爆氣囊：破壞 0.75 倍
    x.stab = 1; x.vhz = { ab: 1 }; const mAb = tacRdHzM(inc, B, q, x);
    // 電動車：穩固完成後斷高壓、等電容放電，期間不能破壞
    x.vhz = { ev: 1 }; const sTxt = tacRdStabDone(inc, B, q, x);
    const mHv = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_HVW; t++) tacRoadHazStep(inc, B);
    const mHv2 = tacRdHzM(inc, B, q, x);
    // 沒先穩固就破壞電動車：可能觸電
    x.stab = 0; let shock = 0;
    for (let i = 0; i < 30; i++) { const y = { cs: 'y', ty: 'resc', hp: 1, f: x.f, c: x.c }; tacRdHzM(inc, B, y, x); if (y.hp < 1) shock++; }
    x.stab = 1;
    const evOk = /電容放電/.test(sTxt) && mHv === 0 && mHv2 === 1 && shock > 0 && shock < 30;
    // 電池熱失控：破壞暫停、受困者惡化；沒人冷卻 40 秒起火
    x.vhz = { bat: 1, trT: 1 }; x.vh = 0.9;
    tacRoadHazStep(inc, B);
    const trOn = x.vhz.tr === 1, mTr = tacRdHzM(inc, B, q, x);
    for (let t = 0; t < TAC_RD_TRIGN; t++) tacRoadHazStep(inc, B);
    const ign = x.h >= 0.35, vhDrop = x.vh < 0.9;
    // 一直沒冷卻：起火後約 2 分鐘電池燒完，恢復破壞（不會卡死）
    const vz0 = x.vhz;
    x.vhz = { bat: 1, tr: 1, trC: 0, trU: TAC_RD_TRIGN };
    for (let t = 0; t < TAC_RD_TRBURN; t++) tacRoadHazStep(inc, B);
    const burnOut = !x.vhz.tr && x.vhz.done === 1;
    x.vhz = vz0;
    // 戒護水線：幫浦組才能佈、要點事故車；停太遠拉不到；佈好 15 秒後充水
    const pump = B.sq.find((s) => s.ty === 'pump' && !s.down);
    const lad = { ty: 'ladder' };
    const canOk = tacRdCvlCan(B, pump, x.f, x.c) === '' && tacRdCvlCan(B, lad, x.f, x.c) !== '' && tacRdCvlOk(B, x.f, x.c);
    const pp = rd.pos[pump.u];
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0, man: 1 };
    pump.task = 'cvl'; pump.wk = 0; pump.cvlOn = 0; pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const farNo = !pump.cvlOn && pump.cvlW === 1;
    // 自動配置的車停太遠：自己移到作業區旁再佈
    rd.pos[pump.u] = { x: rd.Z + 200, ln: -1, a: 0 };
    pump.cvlW = 0;
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const autoMove = pump.cvlOn === 1 && !pump.cvlW && tacRdCvlReach(rd, rd.pos[pump.u]);
    pump.cvlOn = 0; pump.wk = 0;
    rd.pos[pump.u] = { x: 0, ln: -1, a: 0 };
    for (let t = 0; t < 40; t++) tacRdCvlTask(inc, B, pump, 0.5);
    const cvlOn = pump.cvlOn === 1 && tacRdCvl(B) === pump;
    // 有水線：火勢立即壓制、熱失控冷卻 60 秒後停止
    for (let t = 0; t < 10; t++) tacRoadHazStep(inc, B);
    const knock = x.h === 0;
    for (let t = 0; t < TAC_RD_TRCOOL; t++) tacRoadHazStep(inc, B);
    const cooled = !x.vhz.tr && (x.vhz.done === 1 || x.vhz.re === 1);
    const trOk = trOn && mTr === 0 && ign && vhDrop && knock && cooled;
    // 離開任務就不算充水
    pump.task = 'idle'; const offOk = !tacRdCvl(B) && !pump.cvlOn;
    if (pp) rd.pos[pump.u] = pp; else delete rd.pos[pump.u];
    // AI：有受損電池、有閒置幫浦組就佈戒護水線
    x.vhz = { bat: 1, trT: 999 };
    const free = B.sq.filter((s) => s.ty === 'pump' && !s.line && !s.vol && !s.down);
    tacRdCvlAI(inc, B, free, () => {});
    const aiOk = B.sq.some((s) => s.task === 'cvl' || s.tk === 'cvl' || (s.ord && s.ord.k === 'cvl'));
    for (const s of B.sq) if (s.task === 'cvl') s.task = 'idle';
    x.vhz = {};
    // 脫困方式決策：事故車受困者轉危急，指揮官親自指揮時跳決策點（取代一般的受困者轉危急）
    B.dec = null; B.decd = {};
    const pl0 = B.played, op0 = TAC.open, id0 = TAC.id;
    B.played = 1; TAC.open = true; TAC.id = inc.id;
    Object.assign(x, { pin: 1, vic: 1, exP: 0.3, vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const asked = !!(B.dec && /脫困方式/.test(B.dec.title) && B.dec.opts.length === 3 && /快速脫困/.test(B.dec.opts[0][0]));
    tacDecPick(inc, B, 0);
    const pickFast = x.dec === 'fast' && !x.decA;
    const mFast = tacRdHzM(inc, B, q, x);
    let hurt = 0;
    for (let i = 0; i < 40; i++) { x.vh = 0.5; tacRdRelease(inc, B, q, x); if (x.vh < 0.5) hurt++; }
    const keep = x.dec === 'fast';
    x.dec = 'full'; const mFull = tacRdHzM(inc, B, q, x);
    x.vh = 0.5; tacRdRelease(inc, B, q, x); const fullSafe = x.vh === 0.5;
    // 沒有親自指揮：依 SOP 完整拆頂，危急時改快速脫困
    TAC.open = false;
    B.dec = null; B.decd = {};
    Object.assign(x, { vh: 0.4, dec: '', decA: 0, redD: 0 });
    tacRescStep(inc, B, 0.05);
    const sopFull = !B.dec && x.dec === 'full' && x.decA === 1;
    x.vh = 0.15; tacRoadHazStep(inc, B);
    const sopFast = x.dec === 'fast';
    B.played = pl0; TAC.open = op0; TAC.id = id0;
    const decOk = asked && pickFast && Math.abs(mFast - 1.6) < 1e-9 && hurt > 0 && hurt < 40 && keep && Math.abs(mFull - 0.8) < 1e-9 && fullSafe && sopFull && sopFast && /完整拆頂/.test(tacRdHzTag(B, Object.assign({}, x, { dec: 'full' })));
    // 指令表登錄
    const regOk = TAC_TASK.cvl === '戒護水線' && !!TAC_EMO.cvl && tacCmdRel(B, 'cvl');
    const ok = initOk && rngOk && tRoll === 14 && tN === 6 && Math.abs(mAb - 0.75) < 1e-9 && evOk && trOk && canOk && farNo && autoMove && burnOut && cvlOn && offOk && aiOk && decOk && regOk;
    return { ok, initOk, rngOk, tRoll, tN, mAb, evOk, mHv, mHv2, shock, trOk, trOn, mTr, ign, vhDrop, burnOut, knock, cooled, canOk, farNo, autoMove, cvlOn, offOk, aiOk, decOk, asked, pickFast, mFast, hurt, keep, mFull, fullSafe, sopFull, sopFast, regOk };
  })()`);
})();
check(
  '45. 車禍救助（車輛危害）：翻覆穩固較久、未爆氣囊破壞較慢、電動車斷高壓等放電與觸電風險、電池熱失控暫停破壞與起火（沒冷卻約 2 分鐘燒完）、戒護水線（幫浦組、停車位置與自動移車、壓制與冷卻、AI 佈設）、事故車受困者轉危急時的快速脫困／完整拆頂決策點與 SOP',
  roadCheck45.ok,
  roadCheck45,
);

// 46. 有馬路的場景（汽機車火警、國道火燒車、槽車、電線、路樹、酒醉路倒等）都掛道路模型；自動配置的車與事故車、防撞車、拖吊車不重疊
const roadCheck46 = (() => {
  const out = { ok: true, runs: [] };
  for (const k of ['carfire', 'truckfire', 'tanker', 'powerline', 'drunk', 'hiway', 'pileup']) {
    const sb = createAppSandbox({ seed: 46 });
    const r = sb.run(`(() => {
      S.spawn = 999;
      // 大型車到不了的地點會改開一般救護案，重抽到指定案類為止
      let inc = null;
      for (let i = 0; i < 40 && !(inc && inc.k === '${k}'); i++) { S.inc.length = 0; inc = spawn({ k: '${k}' }); }
      if (!inc || inc.k !== '${k}') return { k: '${k}', ok: false, why: 'noinc' };
      sendLv(inc, 2); reindex(); auto(inc);
      let n = 0;
      while (!inc.rev && n < 20000) { step(0.05); n++; }
      tacOpen(inc);
      const B = inc.tac;
      const lot = B.L.var === 'lot';
      let bad = '', ticks = 0;
      for (let t = 0; t < 2400 && !B.done && !bad; t++) {
        step(0.05);
        const rd = B.traf && B.traf.rd;
        if (!rd || t % 40) continue;
        // 讓防撞車與拖吊車都出現在路上，檢查避讓
        if (t === 400) { rd.tma = 2; rd.tmaP = { x: rd.Z + 20, ln: rd.wk[0], a: 0 }; rd.tow = 2; tacRoadAuto(inc, B); }
        ticks++;
        const us = tacRdUnits(inc), box = tacRdObst(B).map((o) => ({ n: 'obs', l: o.ln, a: o.x - o.h, b: o.x + o.h }));
        if (inc.pol === POL_ST.here) { const pp = tacRdPolPos(inc, B, tacRoadRisk(inc, B).warnX); box.push({ n: '警方', l: pp.ln, a: pp.x - pp.h, b: pp.x + pp.h }); }
        for (const id in rd.pos) {
          const u = us.find((v) => String(v.id) === id);
          if (u) box.push({ n: u.name, l: rd.pos[id].ln, a: rd.pos[id].x - tacRdLen(u) / 2, b: rd.pos[id].x + tacRdLen(u) / 2 });
        }
        for (let i = 0; i < box.length && !bad; i++)
          for (let j = i + 1; j < box.length; j++) {
            const A = box[i], C = box[j];
            if (A.n === 'obs' && C.n === 'obs') continue;
            if (A.l === C.l && A.a < C.b && C.a < A.b) { bad = A.n + '/' + C.n; break; }
          }
      }
      const rd = B.traf && B.traf.rd;
      return { k: '${k}', v: B.L.var, road: !!rd || lot, lot, ticks, bad, shd: rd && rd.shdN, ok: (!!rd || lot) && !bad && (lot || ticks > 0) };
    })()`);
    out.runs.push(r);
    if (!r.ok) out.ok = false;
  }
  // 停車場的汽機車火警不算馬路；城市道路的路邊叫「路邊停車格」
  out.ok = out.ok && out.runs.some((r) => r.shd === '路邊停車格') && out.runs.some((r) => r.shd === '路肩');
  return out;
})();
check(
  '46. 有馬路的場景都有道路模式（汽機車火警、國道火燒車、槽車、電線掉落、酒醉路倒、國道車禍），自動配置的車與事故車、防撞車、拖吊車、警車不重疊',
  roadCheck46.ok,
  roadCheck46,
);
