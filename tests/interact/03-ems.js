// 互動回歸測試 10：緊急救護科 Phase 1
'use strict';

const { check, createAppSandbox } = require('./harness');

// ===== 10. EMS Phase 1：OHCA 五態狀態機與 ROSC 回傳、全 EMS 立繪、無線電防洗版＋危急到院前預告、分流護理師檢傷 =====
const emsPhase1Check = (() => {
  const sb = createAppSandbox({ seed: 31 });
  return sb.run(`(() => {
    let cPos = null;
    for (const c of SPAWNC) {
      if (!inCity(c[0], c[1])) continue;
      for (const d of DIR) {
        const ax = c[0] + d[0], ay = c[1] + d[1];
        if (cls(ax, ay)) { cPos = { c, a: [ax, ay] }; break; }
      }
      if (cPos) break;
    }
    const mkProbe = () => ({ ax: cPos.a[0], ay: cPos.a[1], F: {} });

    // 1) OHCA 五態狀態機與五張專屬 SVG 立繪 + ROSC 真實生命徵象回傳
    const ohcaInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { ohca: true, als: true, cc: 24 } });
    delete ohcaInc.pm.ohcaStage;
    initOhcaState(ohcaInc);
    ohcaInc.pm.ohcaRhythm = 'vf';
    ohcaInc.pm.ohcaShockable = 1;
    ohcaInc.pm.ohcaStage = 'arrest';
    const svgArrest = portraitOhcaHTML(ohcaInc);
    ohcaInc.pio = 2; ohcaInc.pioAed = 1;
    stepOhcaState(ohcaInc, 1, null);
    const stgPio = ohcaStageOf(ohcaInc);
    const svgPio = portraitOhcaHTML(ohcaInc);

    const amb = S.units.find((u) => isAmb(u) && u.tp) || S.units.find((u) => isAmb(u));
    S.inc = [ohcaInc];
    amb.inc = ohcaInc.id; amb.st = 'work'; amb.x = ohcaInc.ax; amb.y = ohcaInc.ay;
    ohcaInc.rev = 1; ohcaInc.work = 3;
    reindex();
    stepOhcaState(ohcaInc, 6, amb);
    const stgShock = ohcaStageOf(ohcaInc);
    const shocksAfter = ohcaInc.pm.ohcaShocks;
    const svgShock = portraitOhcaHTML(ohcaInc);

    ohcaInc.pm.ohcaRhythm = 'asystole'; ohcaInc.pm.ohcaShockable = 0;
    stepOhcaState(ohcaInc, 1, amb);
    const stgNonShock = ohcaStageOf(ohcaInc);
    const svgNonShock = portraitOhcaHTML(ohcaInc);

    const rvs = vsRosc(MED[24]);
    ohcaInc.pm.ohcaRosc = 1; ohcaInc.pm.ohcaStage = 'rosc'; ohcaInc.pm.roscVs = rvs; ohcaInc.pm.vs2 = rvs;
    const stgRosc = ohcaStageOf(ohcaInc);
    const svgRosc = portraitOhcaHTML(ohcaInc);
    const ohcaFiveOk =
      svgArrest.includes('OHCA · 0 BPM') &&
      stgPio === 'pioneer' && svgPio.includes('PIONEER') &&
      stgShock === 'cpr_shock' && shocksAfter >= 1 && svgShock.includes('可電擊') &&
      stgNonShock === 'cpr_nonshock' && svgNonShock.includes('不可電擊') &&
      stgRosc === 'rosc' && rvs.hr >= 74 && rvs.sp >= 93 && rvs.etco2 >= 34 &&
      svgRosc.includes('ROSC · HR ' + rvs.hr) && svgRosc.includes(rvs.bp);

    // 2) 全 EMS 救護案類均有專屬臨床 SVG 立繪卡
    const emsKinds = Object.keys(KIND).filter((k) => KIND[k].cls === '救護');
    const emsPortraitsOk = emsKinds.every((k) => {
      const inc = makeInc(k, cPos.c, cPos.a, 'city', true, mkProbe());
      const html = portraitEmsHTML(inc);
      return html.includes('<svg') && html.includes('aria-label="EMS ');
    });

    // 3) 無線電瘦身：一般 BLS 救護到場僅報 1 則到達現場，無呼叫禮儀／二人編組／階段／例行閒聊洗版
    amb.inc = null; amb.st = 'idle'; amb.tp = false;
    // 這一項驗證的是一般病患：抽到危急個案（撞到頭等）就重抽
    let blsInc = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    for (let i = 0; i < 40 && isEmsCritical(blsInc); i++) blsInc = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    blsInc.log = [];
    S.inc = [blsInc];
    amb.inc = blsInc.id; amb.st = 'go'; amb.x = blsInc.ax; amb.y = blsInc.ay;
    reindex();
    arrive(amb);
    const revLogs = blsInc.log.filter((e) => e.w === '場').length;
    const noCeremonyOk =
      blsInc.log.length === 1 &&
      !blsInc.log.some((e) => e.s.includes('呼叫') || e.s.includes('安民回答') || e.s.includes('二人編組'));
    medReports(blsInc, '初步評估', amb);
    medReports(blsInc, '次評處置', amb);
    medReports(blsInc, '車內照護', amb);
    blsInc.ambT = 0;
    stepChatter(blsInc, KIND[blsInc.k], 1, amb);
    const blsLogsAfter = blsInc.log.filter((e) => e.w === '場');
    const blsQuietOk =
      noCeremonyOk &&
      revLogs === 1 &&
      blsLogsAfter.length === 1 &&
      blsLogsAfter[0].s.includes('到達現場') &&
      !!blsInc.pm.vs1 &&
      !!blsInc.pm.vs2;

    // 4) 危急個案（如重大創傷／ALS）：出發送醫時發一則含狀況、生命徵象、ETA 分鐘與醫院準備急救的預告
    amb.inc = null; amb.st = 'idle'; amb.path = [];
    const critInc = makeInc('majortrauma', cPos.c, cPos.a, 'city', true, mkProbe());
    critInc.log = [];
    S.inc = [critInc];
    amb.inc = critInc.id; amb.st = 'work'; amb.x = critInc.ax; amb.y = critInc.ay;
    reindex();
    reveal(critInc, amb);
    const critRevN = critInc.log.filter((e) => e.w === '場').length;
    medReports(critInc, '初步評估', amb);
    medReports(critInc, '車內照護', amb);
    const critLogs = critInc.log.filter((e) => e.w === '場').map((e) => e.s);
    const preLine = critLogs.find((s) => s.includes('危急個案：')) || '';
    const critPreOk =
      critLogs.length === critRevN + 1 &&
      preLine.includes('HR ') &&
      /約 \\d+ 分鐘到/.test(preLine) &&
      preLine.includes('請備');

    // 5) 分流護理師：自動篩檢 TTAS 4-5 級不緊急案件、衛教勸導免派車、次優先緩派、惡化複評與危急預警
    amb.inc = null; amb.st = 'idle'; amb.path = [];
    S.cc = { disp: 1, nurse: 1, dispOn: 1, nurseOn: 1, t: 0 };
    S.nurseSaved = 0;
    let nonUrg = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    // 隨機主訴可能落在危急：重抽到真正不緊急的案件
    for (let i = 0; i < 30 && !(nonUrg.nurseTriage && nonUrg.nurseTriage.nonUrgent); i++)
      nonUrg = makeInc('sport', cPos.c, cPos.a, 'city', true, mkProbe());
    const critScreen = makeInc('majortrauma', cPos.c, cPos.a, 'city', true, mkProbe());
    const cardHtml = dNurseTriage(nonUrg);
    const leftBefore = nonUrg.left;
    S.inc = [nonUrg, critScreen];
    handleIncidentClick(nonUrg, { ntriage: 'defer' });
    const deferOk = nonUrg.nurseTriage.action === 'defer' && nonUrg.left >= leftBefore + 119;
    nonUrg.nurseTriage.hiddenCrit = 0;
    handleIncidentClick(nonUrg, { ntriage: 'advise' });
    const adviseOk = !S.inc.includes(nonUrg) && S.nurseSaved === 1;

    let escInc = makeInc('kidfever', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: medIdxByImp('發熱待查'), als: false } });
    // 偶爾會抽到語言不通或危急的報案：重抽到不緊急的
    for (let i = 0; i < 30 && !(escInc.nurseTriage && escInc.nurseTriage.nonUrgent); i++)
      escInc = makeInc('kidfever', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: medIdxByImp('發熱待查'), als: false } });
    S.inc = [escInc];
    escInc.nurseTriage.hiddenCrit = 1;
    handleIncidentClick(escInc, { ntriage: 'advise' });
    const escOk = escInc.nurseTriage.action === 'escalated' && escInc.nurseTriage.nonUrgent === 0 && !!escInc.pm.als;
    const nurseOk =
      !!cardHtml.includes('data-ntriage="advise"') &&
      !!cardHtml.includes('data-ntriage="defer"') &&
      !!critScreen.nurseTriage &&
      critScreen.nurseTriage.flaggedCrit === 1 &&
      critScreen.nurseTriage.nonUrgent === 0 &&
      deferOk &&
      adviseOk &&
      escOk;

    // 6) 新主訴：極度不緊急 TTAS 5、稍不緊急 TTAS 4 藏危急（頭暈→小腦中風）、STEMI／中風差分立繪與醫囑禁忌
    const mi = (imp) => medIdxByImp(imp);
    // 抽到語言不通的報案會改變派遣，重抽
    const mkCc = (imp) => { let i; do i = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi(imp), als: false, ohca: false } }); while (i.pm.lang); return i; };
    const nu5 = mkCc('門診檢驗異常待追蹤');
    const nu4 = mkCc('眩暈待查（周邊或中樞）');
    const ttasOk = nu5.nurseTriage && nu5.nurseTriage.ttas === 5 && nu4.nurseTriage && nu4.nurseTriage.ttas === 4;
    S.inc = [nu4];
    nu4.nurseTriage.hiddenCrit = 1;
    handleIncidentClick(nu4, { ntriage: 'advise' });
    const hidOk = MED[nu4.pm.cc].imp === '疑似小腦中風' && nu4.log.some((e) => /小腦中風/.test(e.s));
    const nNu5 = MED.filter((m) => m.nu === 5).length;
    const nNu4 = MED.filter((m) => m.nu === 4).length;
    const dxs = MED.filter((m) => m.dx).map((m) => m.dx);
    const dxArtOk = dxs.every((dx) => {
      const i = MED.findIndex((m) => m.dx === dx);
      const inc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: i, als: true } });
      inc.rev = 1;
      const h = portraitEmsHTML(inc);
      const cat = emsDxCat(dx);
      // 未開設判讀複訓時顯示現場判讀（可能判錯）與判讀來源
      const rd = emsDxRead(inc);
      return (
        h.includes(EMS_DX_ART[rd.read].lbl) &&
        h.includes('EMS ' + cat + ' ') &&
        (!rd.src || h.includes(EMS_DX_SRC_N[rd.src]))
      );
    });
    // 右心室梗塞：已核定 NTG、無判讀能力 → 照給（禁忌）；核定 12 導程判讀且 EMT-P 在場 → 避開
    const Pp = emsSkillEnsure();
    const unl0 = Object.assign({}, Pp.unlocked);
    const sk0 = Pp.skill;
    Pp.skill = 40;
    const rvInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('急性下壁合併右心室梗塞'), als: true, ohca: false } });
    const medic = Object.assign({}, amb, { code: '91', tp: 1, volEms: 0, st: 'work' });
    Pp.unlocked = Object.assign({}, unl0, { ntg_sl: 1 });
    delete Pp.unlocked.stemi_read;
    // 初判誤讀（沒加做 V4R）的案號與判讀正確的案號；誤讀依案號雜湊固定
    let misId = 1;
    while (emsIdHash(misId, 7) >= 0.6) misId++;
    let okId = 1;
    while (emsIdHash(okId, 7) < 0.6) okId++;
    rvInc.id = misId;
    const apA = emsAppliedOrders(rvInc, [medic]);
    const shownA = emsShownDx(rvInc, [medic]);
    Pp.unlocked.stemi_read = 1;
    const apB = emsAppliedOrders(rvInc, [medic]);
    delete Pp.unlocked.stemi_read;
    rvInc.id = okId;
    const apC = emsAppliedOrders(rvInc, [medic]);
    // 下壁梗塞誤讀成右心室梗塞、但血壓穩定：右心室梗塞非絕對禁忌，NTG 照給
    const infInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('急性下壁心肌梗塞'), als: true, ohca: false } });
    infInc.id = 1;
    while (emsIdHash(infInc.id, 7) >= 0.15) infInc.id++;
    const apD = emsAppliedOrders(infInc, [medic]);
    // 只有 EMT-2：12 導程上傳醫療指導醫師群組，判斷為急性心肌梗塞，依流程協助給 NTG（右心室梗塞合併低血壓 → 禁忌照給）
    const emt2 = Object.assign({}, amb, { code: '91', tp: 0, volEms: 0, st: 'work' });
    rvInc.id = misId;
    const apT = emsAppliedOrders(rvInc, [emt2]);
    const shownE = emsShownDx(Object.assign({}, rvInc));
    // 右心室梗塞但現場血壓穩定：NTG 可謹慎給予
    rvInc.pm.vs1 = { bp: '126/80', hr: 70, sp: 96, bt: 36.5, av: 'A' };
    Pp.unlocked.stemi_read = 1;
    const apF = emsAppliedOrders(rvInc, [medic]);
    delete rvInc.pm.vs1;
    Pp.unlocked = unl0;
    Pp.skill = sk0;
    const ciOk =
      apA.read.mis &&
      !apA.read.rev &&
      apA.read.src === 'tp' &&
      apA.ciGiven.some((c) => c.id === 'ntg_sl') &&
      !apA.ids.includes('ntg_sl') &&
      shownA.mis &&
      /下壁/.test(shownA.imp) &&
      !/右心室/.test(shownA.imp) &&
      /EMT-P/.test(shownA.note) &&
      apB.read.rev &&
      apB.held.length > 0 &&
      !apB.ciGiven.length &&
      !apC.read.mis &&
      apC.held.length > 0 &&
      !apD.misHeld.length &&
      apD.ids.includes('ntg_sl') &&
      apT.read.src === 'tele' &&
      apT.read.read === 'teleAmi' &&
      apT.ciGiven.some((c) => c.id === 'ntg_sl') &&
      /醫療指導/.test(shownE.imp + shownE.f) &&
      apF.ids.includes('ntg_sl') &&
      !apF.ciGiven.length;
    // 7) 創傷／小兒差分、專屬案類接主訴、報案講不清楚（小朋友報案、惡作劇、SWATTING、謊報病情）
    const nTr = MED.filter((m) => /^tr/.test(m.dx || '')).length;
    const nPeds = MED.filter((m) => /^p/.test(m.dx || '')).length;
    const strokeK = makeInc('stroke', cPos.c, cPos.a, 'city', true, mkProbe());
    const kindCcOk = strokeK.pm.cc !== undefined && isEmsCritical(strokeK) && strokeK.need.some((g) => g.als);
    const kid = makeInc('kidcall', cPos.c, cPos.a, 'city', true, mkProbe(), {
      pm: { cc: mi('疑似急性腦中風'), alsH: 1, unk: 1, als: false },
    });
    const kidHidOk = !isEmsCritical(kid) && !kid.nurseTriage && kid.log.some((e) => /小朋友/.test(e.s)) && kid.addrAt >= 9;
    const blsU = Object.assign({}, amb, { tp: 0, cs: '測試91', inc: kid.id, st: 'work', x: kid.ax, y: kid.ay });
    S.inc = [kid];
    S.ix.m.set(kid.id, [blsU]);
    reveal(kid, blsU);
    const kidRevOk = !!kid.req && kid.req.als === 1 && kid.pm.als === true && isEmsCritical(kid);
    const pr = makeInc('prank', cPos.c, cPos.a, 'city', true, mkProbe());
    const prDisgOk = pr.nm !== KIND.prank.n && KIND.prank.disguise.includes(pr.nm);
    reveal(pr, blsU);
    const prRevOk = pr.nm === KIND.prank.n && emsEvaluateCase(pr, 1) === null;
    S.ix.m.delete(kid.id);
    let prClosed = false;
    for (let i = 0; i < 20 && !prClosed; i++) {
      const p2 = makeInc('prank', cPos.c, cPos.a, 'city', true, mkProbe());
      S.inc = [p2];
      handleIncidentClick(p2, { cb: 1 });
      prClosed = !S.inc.includes(p2);
    }
    const sw = makeInc('swat', cPos.c, cPos.a, 'city', true, mkProbe());
    const swCb = unclearCallback(sw);
    const swOk = isEmsCritical(sw) && /網路電話/.test(swCb.msg) && !swCb.closePrank && sw.log.some((e) => /網路電話/.test(e.s));
    let kidCbOk = false;
    for (let i = 0; i < 20 && !kidCbOk; i++) {
      const k2 = makeInc('kidcall', cPos.c, cPos.a, 'city', true, mkProbe());
      unclearCallback(k2);
      kidCbOk = k2.pm.cbOk === 1 && !k2.pm.unk;
    }
    const unclearOk = kidHidOk && kidRevOk && prDisgOk && prRevOk && prClosed && swOk && kidCbOk;
    // 8) 內科差分：心律不整／過敏／中毒的初判誤讀與禁忌、PHPLS 小兒證照
    const nMedDx = MED.filter((m) => /^(ar|al|tx|ab|gu|v)[A-Z]/.test(m.dx || '')).length;
    /** 找初判會（或不會）誤讀的案號 @param {string} dx @param {boolean} want */
    const idFor = (dx, want) => {
      let id = 1;
      while (emsIdHash(id, 7) < EMS_DX_MISREAD[dx][1] !== want) id++;
      return id;
    };
    const medIncOf = (imp, id) => {
      const x = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi(imp), als: true, ohca: false } });
      x.id = id;
      return x;
    };
    const unl1 = Object.assign({}, Pp.unlocked);
    const sk1 = Pp.skill;
    Pp.skill = 40;
    Pp.unlocked = Object.assign({}, unl1, { adenosine_iv: 1, epi_im: 1, haloperidol: 1, midazolam: 1 });
    delete Pp.unlocked.basic_diag;
    const preInc = medIncOf('預激症候群合併心房顫動', idFor('arWctIrr', true));
    const apP = emsAppliedOrders(preInc, [medic]);
    const anaInc = medIncOf('過敏性休克（食物誘發）', idFor('alAna', true));
    const apN = emsAppliedOrders(anaInc, [medic]);
    const epsInc = medIncOf('藥物引起之錐體外症候群', idFor('txEps', true));
    const apE = emsAppliedOrders(epsInc, [medic]);
    Pp.unlocked.basic_diag = 1;
    const apP2 = emsAppliedOrders(preInc, [medic]);
    const apN2 = emsAppliedOrders(anaInc, [medic]);
    // 特殊差分：子癇誤判癲癇漏給硫酸鎂、巴拉刈誤判照給高濃度氧、高滲狀態誤判中風照給溶栓
    Object.assign(Pp.unlocked, { magnesium_sulfate: 1, hfnc: 1, msu: 1 });
    delete Pp.unlocked.basic_diag;
    const eclInc = medIncOf('子癇（妊娠高血壓併抽搐）', idFor('obEclampsia', true));
    const apEc = emsAppliedOrders(eclInc, [medic]);
    const apPq = emsAppliedOrders(medIncOf('巴拉刈中毒', idFor('txPq', true)), [medic]);
    const apHh = emsAppliedOrders(medIncOf('高血糖高滲狀態', idFor('mdHhs', true)), [medic]);
    Pp.unlocked.basic_diag = 1;
    const apEc2 = emsAppliedOrders(eclInc, [medic]);
    const apHh2 = emsAppliedOrders(medIncOf('高血糖高滲狀態', idFor('mdHhs', true)), [medic]);
    Pp.unlocked = unl1;
    Pp.skill = sk1;
    const medDxOk =
      nMedDx >= 24 &&
      apP.ciGiven.some((c) => c.id === 'adenosine_iv' && c.sev === 4) &&
      apP2.read.rev &&
      !apP2.ciGiven.length &&
      !apP2.ids.includes('adenosine_iv') &&
      apN.missed.length > 0 &&
      !apN.ids.includes('epi_im') &&
      apN2.ids.includes('epi_im') &&
      apE.ciGiven.some((c) => c.id === 'haloperidol');
    const bxInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('重量級病患呼吸衰竭'), als: true, ohca: false } });
    const bx1 = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('重量級病患跌倒無法起身'), als: false, ohca: false } });
    const msInc = medIncOf('疑似麻疹', 1);
    const ciOf = (imp, rd) => emsCaseCi(new Set(EMS_MED_TAGS[imp]), new Set(EMS_DX_READ_TAGS[rd]), 120);
    const ciPq = ciOf('巴拉刈中毒', 'txUnk');
    const ciHh = ciOf('高血糖高滲狀態', 'strokeRead');
    const specOk =
      apEc.missed.length > 0 &&
      !apEc.ids.includes('magnesium_sulfate') &&
      apEc2.ids.includes('magnesium_sulfate') &&
      apPq.read.read === 'txUnk' &&
      ciPq.hfnc.real &&
      !ciPq.hfnc.seen &&
      apHh.read.read === 'strokeRead' &&
      ciHh.alteplase.real &&
      !ciHh.alteplase.seen &&
      ciHh.alteplase.sev === 4 &&
      apHh2.read.read === 'mdHhs' &&
      bxInc.need.some((g) => g.k === 'aerial') &&
      bx1.need.some((g) => g.k === 'manpower') &&
      emsCaseDownWait(msInc) > 0 &&
      emsCaseDownWait(eclInc) === 0;
    // 電梯受困：預設轉電梯公司，內有急病才由消防破門＋救護；演唱會改消防車煙火駐點
    let liftSp = null,
      liftN = null;
    for (let i = 0; i < 40 && !(liftSp && liftN); i++) {
      const L = makeInc('lift', cPos.c, cPos.a, 'city', true, mkProbe());
      if (L.pm.special) liftSp = L;
      else liftN = L;
    }
    const liftOk =
      KIND.lift.defl === '電梯公司' &&
      !!liftSp &&
      !!liftN &&
      liftSp.need.some((g) => g.k === 'ems') &&
      liftSp.pm.cc !== undefined &&
      !liftN.need.some((g) => g.k === 'ems');
    const dutyOk = DUTY.some((t) => t.ev && KIND[t.ev[0]] && t.ev[2]) && !DUTY.some((t) => /救護站/.test(t.n));
    const ph = CERT_BY.phpls;
    const pedInc = makeInc('ems', cPos.c, cPos.a, 'city', true, mkProbe(), { pm: { cc: mi('哮吼（中重度）') } });
    const phplsOk =
      !!ph &&
      ph.pre.includes('emt2') &&
      ph.fx.some((f) => certFxHit(f, pedInc, KIND[pedInc.k])) &&
      !ph.fx.some((f) => certFxHit(f, preInc, KIND[preInc.k]));
    const newCcOk2 = nTr >= 10 && nPeds >= 10 && kindCcOk && unclearOk;
    const newCcOk = newCcOk2 && ttasOk && hidOk && nNu5 >= 10 && nNu4 >= 10 && dxs.length >= 11 && dxArtOk && ciOk && medDxOk && phplsOk && specOk && liftOk && dutyOk;

    return {
      ok: ohcaFiveOk && emsPortraitsOk && blsQuietOk && critPreOk && nurseOk && newCcOk,
      newCcOk, nTr, nPeds, kindCcOk, kidHidOk, kidRevOk, prDisgOk, prRevOk, prClosed, swOk, kidCbOk, ttasOk, hidOk, nNu5, nNu4, nDx: dxs.length, dxArtOk, ciOk, nMedDx, medDxOk, phplsOk, specOk, liftOk, dutyOk,
      ohcaFiveOk,
      emsKindsN: emsKinds.length,
      emsPortraitsOk,
      blsQuietOk,
      critPreOk,
      nurseOk,
      deferOk,
      adviseOk,
      escOk,
    };
  })()`);
})();
check(
  '10. EMS Phase 1（OHCA 五態與 ROSC 回傳、全 EMS 立繪、無線電防洗版＋危急預告、分流護理師篩檢）',
  emsPhase1Check.ok,
  emsPhase1Check,
);
