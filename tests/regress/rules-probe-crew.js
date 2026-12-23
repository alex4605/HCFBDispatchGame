'use strict';
// 規則探針：民力科長、RTF 警力與音效、人物立繪；在頁面內執行，結果由 rules.js 判定

module.exports = () => ({
  civChief: (() => {
    const prevCiv = S.civ ? JSON.parse(JSON.stringify(S.civ)) : null;
    const prevLod = S.lod ? JSON.parse(JSON.stringify(S.lod)) : null;
    const prevMoney = S.money;
    const prevDay = S.day;
    S.civ = null;
    S.money = 1200;
    S.day = 5;
    const c = civEnsure();
    // 機能型義消採累積進度制：1 次專訓只累進進度不直接跳級，多次專訓才升級
    civRunTrain('urban', 'spec_resc');
    const rescLv1 = c.sectors.urban.specs.resc;
    const rescPr1 = c.sectors.urban.specProg.resc;
    for (let k = 0; k < 4 && c.sectors.urban.specs.resc < 1; k++) {
      S.day += 7;
      S.money += 300;
      civRunTrain('urban', 'spec_resc');
    }
    const rescLvAfter = c.sectors.urban.specs.resc;
    // 督察室同案同車組由受傷惡化為殉職時，不重複計入受傷累計
    S.lod = null;
    const mockInc = { id: 8888, k: 'mfire', nm: '民宅火警', addr: '測試路' };
    const mockQ = { u: 77, cs: '測試11', n: 3 };
    lodRegister(mockInc, null, mockQ, 'injury', '測試熱傷');
    lodRegister(mockInc, null, mockQ, 'lodd', '測試殉職');
    const lodUpDedup = S.lod.tot.inj === 0 && S.lod.tot.lodd === 1 && S.lod.cases.length === 1;
    // 重置民力科狀態測試科長建議
    S.civ = null;
    S.money = 1200;
    S.day = 5;
    const c2 = civEnsure();
    // 鄉間老化時，科長推薦補世代斷層
    c2.sectors.rural.youth = 30;
    const advGen = civChiefAdvise();
    // 切換為補世代斷層自動代理，執行每日自動排程後青壯年應上升且留存不跌破安全底線
    civChiefSetMode('gen');
    civChiefSetReserve(400);
    const y0 = c2.sectors.rural.youth;
    civChiefDaily();
    const y1 = c2.sectors.rural.youth;
    const html = civChiefHTML();
    // 安全底線保護：經費低於底線時科長不自動扣款
    S.money = 350;
    const mBefore = S.money;
    civChiefDaily();
    const reserveHeld = S.money === mBefore;
    // 訓練優先方向建議訓練類項目
    S.money = 1200;
    S.day = 15;
    const advTr = civChiefAdvise('train');
    // 危機自動代批
    c2.chief.autoCrisis = 1;
    c2.crisis = { type: 'rural_gap', sec: 'rural', day: S.day };
    civChiefDaily();
    const crisisAutoCleared = c2.crisis === null;
    // 還原狀態
    S.civ = prevCiv;
    S.lod = prevLod;
    S.money = prevMoney;
    S.day = prevDay;
    return {
      recGen: advGen.recMode,
      yUp: y1 > y0,
      reserveHeld,
      trKind: advTr.next ? advTr.next.kind : '',
      crisisAutoCleared,
      specCumul: rescLv1 === 0 && rescPr1 > 0 && rescPr1 < 100 && rescLvAfter === 1,
      lodUpDedup,
      htmlOk: html.includes('data-civmode=') && html.includes('data-civchief='),
    };
  })(),
  rtfPolAndSfx: (() => {
    // 1) RTF 警力動態增援：同時 1～3 台在路上、非固定間隔、SWAT／NPASOG 維持較晚抵達、多車同步鳴笛
    const ic = window.spawnK({ k: 'lonewolf' });
    tacInit(ic);
    const B = ic.tac;
    const R = B.rtf;
    tacRtfReinforce(ic, B, R, 0.5);
    const initEnroute = R.polQ.length;
    // 測試多台同時在倒數 < 20s 內可輸出多組重疊 yelp 聲部
    const mockInc = {
      id: 9909,
      pol: 2,
      polT: 0,
      tac: {
        rtf: {
          pol: [{ id: 1 }],
          maxPol: 8,
          cleared: 0,
          polQ: [
            { id: 1, tier: 'patrol', eta: 6 },
            { id: 2, tier: 'patrol', eta: 12 },
          ],
        },
      },
    };
    const multiYelp = sirenWanted(mockInc).filter((x) => x[1] === 'yelp').length;
    // 比較巡邏與特勤 ETA 分布（SWAT／NPASOG 明顯較晚）
    const pEtas = [],
      sEtas = [],
      nEtas = [];
    for (let i = 0; i < 8; i++) {
      pEtas.push(tacRtfRollEta(R, 'patrol', 0));
      sEtas.push(tacRtfRollEta(R, 'swat', 0));
      nEtas.push(tacRtfRollEta(R, 'npasog', 0));
    }
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const variedPatrol = new Set(pEtas.map((x) => Math.round(x))).size >= 3;
    const idx = S.inc.indexOf(ic);
    if (idx >= 0) S.inc.splice(idx, 1);

    // 2) 無線電拍馬音聲學規格與新增音效皆可呼叫不拋錯
    const P = SFX_PTT_SPEC;
    let sfxOk = true;
    try {
      const prevUn = SFX.unlocked;
      SFX.unlocked = true;
      SFX.cd = {};
      sfxPtt('order');
      sfxPtt('disp');
      sfxLowAir();
      sfxBreach();
      sfxGun('rifle');
      sfxGun('smg');
      sfxFlashbang();
      sfxWater();
      sfxRescue();
      sfxClear();
      chatSay('指揮官', '各單位注意，測試通聯。');
      chatSpeak('受理', '救護車請前往現場。');
      chatFlush();
      SFX.unlocked = prevUn;
    } catch {
      sfxOk = false;
    }
    // 3) 水線由車尾接出並向車尾後方延伸（戰術畫面 tacVehRear／tacHoseOut 與現場畫面 scVehRear）
    const prevTv = TAC.tv;
    TAC.tv = {
      9901: { x: 200, y: 300, vert: 0, s: 's', len: 40, wid: 14 },
      9902: { x: 100, y: 200, vert: 1, s: 'w', len: 40, wid: 14 },
    };
    const rHz = tacVehRear(9901, [200, 300], 0, 9);
    const rVt = tacVehRear(9902, [100, 200], 0, 9);
    TAC.tv = prevTv;
    const scR = scVehRear(
      { x: 10, y: 10, ox: 0, oy: 0, hd: 0, code: '11' },
      20,
      (x) => x * 20,
      (y) => y * 20,
      0.4,
      0,
    );
    const rearHoseOk =
      rHz.p[0] > 215 &&
      rHz.out[0] > rHz.p[0] &&
      rVt.p[1] > 215 &&
      rVt.out[1] > rVt.p[1] &&
      scR.p[0] < 210 &&
      scR.out[0] < scR.p[0];

    // 4) 救護車固定比例尾門（無底盤等級差異，約 60% 掀蓋／40% 對開）＋側滑門繪製與戰略模式 radio chatter
    let liftCnt = 0,
      barnCnt = 0;
    for (let id = 1; id <= 100; id++) {
      if (tacAmbDoorType({ id, code: '91' }) === 'lift') liftCnt++;
      else barnCnt++;
    }
    const sameAcrossTier =
      tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 1 } }) === tacAmbDoorType({ id: 12, code: '91', cfg: { ch: 3 } });
    let ambDoorDrawOk = true;
    try {
      const cv2 = document.createElement('canvas');
      cv2.width = 160;
      cv2.height = 120;
      const g3 = cv2.getContext('2d');
      g3.translate(80, 60);
      const liftId = Array.from({ length: 20 }, (_, i) => i + 1).find(
        (id) => tacAmbDoorType({ id, code: '91' }) === 'lift',
      );
      const barnId = Array.from({ length: 20 }, (_, i) => i + 1).find(
        (id) => tacAmbDoorType({ id, code: '91' }) === 'barn',
      );
      tacAmbDoors(g3, { id: liftId, code: '91' }, 44, 16, 1, 'all');
      tacAmbDoors(g3, { id: barnId, code: '91' }, 44, 16, 1, 'all');
    } catch {
      ambDoorDrawOk = false;
    }
    const ambDoorOk = liftCnt >= 45 && liftCnt <= 75 && barnCnt >= 25 && sameAcrossTier && ambDoorDrawOk;
    // 戰略模式（!TAC.open）無線電紀錄應排入背景通聯佇列
    const prevTacOpen = TAC.open;
    const prevUn2 = SFX.unlocked;
    const prevChat = SFX.chat;
    const prevPau = paused;
    TAC.open = false;
    SFX.unlocked = true;
    SFX.chat = true;
    paused = true; // 暫停狀態不實際發聲但應進入排程驗證
    chatFlush();
    const mockStratInc = { id: 9912, log: [], t0: 0 };
    sel = 9912;
    radio(mockStratInc, '苓和11', '水線佈設完成，開始出水。');
    // paused=true 時 chatSpeak 回傳 0 並消費該句；改測 chatSay 帶 strat 旗標可安全執行
    const prevQ = CHAT.q.length;
    CHAT.busy = true;
    radio(mockStratInc, '指揮官', '各單位注意，回報現場火勢。');
    const stratChatQueued =
      CHAT.q.length > prevQ && !!(CHAT.q[CHAT.q.length - 1].opt && CHAT.q[CHAT.q.length - 1].opt.strat);
    CHAT.busy = false;
    chatFlush();
    TAC.open = prevTacOpen;
    SFX.unlocked = prevUn2;
    SFX.chat = prevChat;
    paused = prevPau;

    // 5) 鬥毆（brawl）專屬徒手快打戰術情境、全巡邏警力控場無死鎖結案＋Canvas／UI／立繪驗證
    const prevSelB = sel;
    const bIc = window.spawnK({ k: 'brawl' });
    bIc.pm = bIc.pm || {};
    bIc.pm.sc = ['夜市有人互毆，有一方倒在地上', '我們已經到場，還有人在叫囂'];
    bIc.rev = 1;
    tacInit(bIc);
    const bB = bIc.tac,
      bR = bB && bB.rtf;
    let brawlCleared = false,
      brawlDraw1 = true,
      brawlDrawOk = false,
      brawlNoGunSfx = true,
      brawlEmsRefuseOk = false,
      brawlPickPatrol = false;
    const gWin = globalThis;
    const prevShot = typeof gWin.sfxGun === 'function' ? gWin.sfxGun : null;
    if (bR) {
      tacRtfReinforce(bIc, bB, bR, 0.5);
      const initQPatrol = bR.polQ.every((q) => q.tier === 'patrol');
      brawlPickPatrol = tacRtfPickTier(bR, 6, 4) === 'patrol';
      // 檢查熱區 EMS 拒入與非槍戰指引訊息
      const hotTh = bR.threats.find((t) => t.state !== 'down');
      if (hotTh) {
        const cMsg = tacEmsCan(bB, { ty: 'ems' }, 'search', hotTh.f, hotTh.c);
        brawlEmsRefuseOk = typeof cMsg === 'string' && /推打|互毆|衝突|快打|控場/.test(cMsg);
      }
      // 先打開戰術畫面渲染一次進行中的鬥毆與辣椒水／拳擊視覺
      try {
        tacOpen(bIc);
        const th0 = bR.threats[0];
        if (th0) {
          const tp0 = tacRtfPos(bB, th0);
          bR.shots.push({
            f: th0.f,
            x0: tp0[0] - 0.3,
            y0: tp0[1],
            x1: tp0[0],
            y1: tp0[1],
            fromPol: 1,
            tier: 'patrol',
            melee: 1,
            spray: 1,
            fist: 1,
            t: 0.3,
            maxT: 0.44,
          });
        }
        drawTac();
      } catch {
        brawlDraw1 = false;
      }
      if (prevShot)
        gWin.sfxGun = () => {
          brawlNoGunSfx = false;
        };
      try {
        for (let s = 0; s < 260; s++) {
          for (const q of bR.polQ) q.eta = Math.min(q.eta, 0.15);
          tacRtfStep(bIc, bB, 0.5);
          // 槍聲由 tac-siren.js 依新出現的射擊統一發出：街頭快打全是近身肢體衝突，不該有槍聲
          if (typeof gWin.sirenShots === 'function') gWin.sirenShots();
          if (bR.cleared) {
            brawlCleared = true;
            break;
          }
        }
        drawTac();
        const bPor = portraitRtfHTML(bIc, bB, { compact: 1 });
        const bHtml = tacWatRtfHTML(bIc, bB);
        const bSop = tacCloseItems(bIc, bB);
        brawlDrawOk =
          brawlDraw1 &&
          typeof bPor === 'string' &&
          bPor.includes('快打') &&
          typeof bHtml === 'string' &&
          bHtml.includes('街頭快打') &&
          Array.isArray(bSop) &&
          bSop.some((x) => x.tx.includes('衝突'));
      } finally {
        if (prevShot) gWin.sfxGun = prevShot;
        tacClose('test');
      }
      brawlNoGunSfx = brawlNoGunSfx && initQPatrol;
    }
    sel = prevSelB;
    const bIdx = S.inc.indexOf(bIc);
    if (bIdx >= 0) S.inc.splice(bIdx, 1);
    const brawlTacOk = !!(
      bB &&
      bB.k === 'brawl' &&
      bB.T &&
      bB.T.site === 'nightmkt' &&
      bB.sc.k === 'rtf' &&
      bR &&
      bR.mode === 'fist' &&
      bR.maxPol === 4 &&
      bR.threats.length >= 3 &&
      bR.threats.length <= 5 &&
      bR.threats.every((t) => t.unarmed === 1 && !t.wpn && !t.knife) &&
      bR.threats.some((t) => t.fac === 0) &&
      bR.threats.some((t) => t.fac === 1) &&
      bR.pol.every((p) => p.tier === 'patrol') &&
      bR.locks.size === 0 &&
      brawlCleared &&
      bR.sweepDone === 1 &&
      brawlPickPatrol &&
      brawlEmsRefuseOk &&
      brawlDrawOk &&
      brawlNoGunSfx
    );

    // 6) smokerep（發電機白煙查證／真火警）、tree（路樹／招牌＋勾掛電線斷電＋鏈鋸清除）與 polinj（警方已控場戒護救護）
    const rmInc = (x) => {
      const j = S.inc.indexOf(x);
      if (j >= 0) S.inc.splice(j, 1);
    };
    // spawn 抽到無分隊可達的格子時會回傳 undefined，重試幾次避免亂數序列變動造成測試誤判
    const spawnK = (k) => {
      return window.spawnK({ k });
    };
    const srF = spawnK('smokerep');
    srF.pm = srF.pm || {};
    srF.pm.real = 0;
    srF.rev = 1;
    tacInit(srF);
    const srR = spawnK('smokerep');
    srR.pm = srR.pm || {};
    srR.pm.real = 1;
    srR.rev = 1;
    tacInit(srR);
    const smokerepOk = !!(
      srF.tac &&
      srF.tac.hoax === true &&
      srR.tac &&
      srR.tac.hoax === false &&
      srR.tac.cells.some((c) => c.h > 0.1)
    );
    rmInc(srF);
    rmInc(srR);

    const trS = spawnK('tree');
    trS.pm = trS.pm || {};
    trS.pm.sc = ['招牌掉下來卡在電線上', '下面是人行道，目前沒有人受傷'];
    trS.rev = 1;
    tacInit(trS);
    const tB = trS.tac;
    const treePwRefuse = !!(
      tB &&
      tB.pwScn &&
      tB.pwOn &&
      /帶電|斷電/.test(tacMinorRefuse(tB, { ty: 'resc' }, 'extr', 0, tB.treeC, [[0, tB.treeC]]))
    );
    const treeCanOk = !!(tB && tacMinorCan(tB, { ty: 'resc' }, 'extr', 0, tB.treeC) === '');
    const treeNotReady = !!(tB && !tacMinorReadyDone(tB));
    let treeDrawOk = true;
    try {
      tacOpen(trS);
      drawTac();
      const qMock = { ty: 'resc', cs: '測試救助', wk: 0, task: 'extr' };
      tB.pwOn = false;
      const clT = tacCel(tB, 0, tB.treeC);
      if (clT) clT.pin = 0;
      tacMinorTask(trS, tB, qMock, 'extr', clT, 6);
      drawTac();
    } catch {
      treeDrawOk = false;
    } finally {
      tacClose('test');
    }
    const treeOk = !!(
      tB &&
      tB.treeSign === 1 &&
      treePwRefuse &&
      treeCanOk &&
      treeNotReady &&
      tB.treeClr === 1 &&
      tacMinorReadyDone(tB) &&
      treeDrawOk
    );
    rmInc(trS);

    const pi = window.spawnK({ k: 'polinj' });
    pi.pm = pi.pm || {};
    pi.pm.sc = ['店門口有人被玻璃割傷，我們已經控制場面', '手臂割得蠻深的，我們先用毛巾壓住'];
    pi.rev = 1;
    tacInit(pi);
    const pB = pi.tac,
      pR = pB && pB.rtf;
    const pVic = pB && pB.cells.find((x) => x.vic > 0);
    const polinjOk = !!(
      pB &&
      pB.T &&
      pB.T.site === 'shop' &&
      pR &&
      pR.polinj &&
      pR.cleared === 1 &&
      pR.sweepDone === 1 &&
      pR.maxPol === 2 &&
      pR.pol.length === 2 &&
      pR.pol.every((p) => p.tier === 'patrol') &&
      pR.threats.every((t) => t.state === 'down' && t.unarmed === 1) &&
      pVic &&
      tacRtfZone(pB, pVic.f, pVic.c) === 'cold' &&
      tacEmsCan(pB, { ty: 'ems', f: -1, c: 0 }, 'search', pVic.f, pVic.c) === ''
    );
    rmInc(pi);
    const extraTacOk = smokerepOk && treeOk && polinjOk;

    return {
      initEnroute,
      multiYelp,
      pAvg: +avg(pEtas).toFixed(1),
      sAvg: +avg(sEtas).toFixed(1),
      nAvg: +avg(nEtas).toFixed(1),
      variedPatrol,
      pttOrdDur: P.order.totalDur,
      pttDispDur: P.disp.totalDur,
      pttGapMax: Math.max(P.order.gap, P.disp.gap),
      pttAtk: P.order.t1.atk,
      pttDecMin: Math.min(P.order.t1.decay, P.disp.t1.decay),
      pttDecMax: Math.max(P.order.t2.decay, P.disp.t2.decay),
      pttFMin: Math.min(P.order.t1.f0, P.disp.t1.f0),
      pttFMax: Math.max(P.order.t2.f1, P.disp.t2.f1),
      pttFiltOk: P.hpFreq > 0 && P.bpFreq >= 1300 && P.bpFreq <= 1900,
      rearHoseOk,
      ambDoorOk,
      stratChatQueued,
      sfxOk,
      brawlTacOk,
      extraTacOk,
    };
  })(),
  portraitsABC: (() => {
    const hasSvg = (s) => typeof s === 'string' && s.includes('<svg') && s.includes('</svg>');
    const eodW = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 0.5, disarmed: 0 } });
    const eodD = portraitEodHTML({ pol: 2 }, { eod: { found: 1, pol: 2, disarm: 1, disarmed: 1 } });
    const epa = portraitEpaHTML({ epa: 3 }, { chemK: 1, chem: { n: '液氨' }, dwn: { r: 0.1, mode: 'shelter' } });
    const pio = portraitPioneerHTML({ pio: 2, pioAed: 1 });
    const citN = portraitCitHTML(
      { pol: 2 },
      { psych: { health: { role: 'nurse', nm: '衛生局公衛護理師', coAssess: 1 } } },
    );
    const citD = portraitCitHTML({ pol: 1, polT: 20 }, { psych: { dvMode: 1, polArrived: 0 } });
    const wit = portraitForcedWitnessHTML({ k: 'forced', pol: 1, polT: 15 }, { sc: { k: 'forced' }, witOK: 0 });
    const ohcaVf = portraitOhcaHTML({
      k: 'cardiac',
      rev: 1,
      work: 10,
      dur: 100,
      pm: { ohca: 1, ohcaShockable: 1 },
    });
    const ohcaRosc = portraitOhcaHTML({
      k: 'cardiac',
      work: 85,
      dur: 100,
      dai: 'cpr',
      pio: 2,
      pm: { ohca: 1, ohcaRosc: 1 },
    });
    const birth = portraitBirthHTML({ k: 'birth', work: 70, dur: 100, dai: 'birth' });
    const rtfM = portraitRtfHTML(
      { k: 'terror', pol: 2 },
      { rtf: { threats: [{ state: 'down' }], pol: [{ tier: 'marine' }], maxPol: 8, cleared: 1, sweepDone: 0 } },
    );
    const hqRoles = ['civ_chief', 'inspector', 'prev_insp', 'councilor', 'reporter', 'vol_cadre', 'owner'];
    const hqAllOk = hqRoles.every((k) => hasSvg(portraitHqBannerHTML(k, '測試標題', '說明')));
    const mapOk =
      portraitHazDlgRole('lobby') === 'councilor' &&
      portraitHazDlgRole('pub') === 'reporter' &&
      portraitHazDlgRole('grace') === 'owner' &&
      portraitFiEvtRole('tv_show') === 'reporter' &&
      portraitCivCrisisRole('leak_photo') === 'reporter' &&
      portraitCivCrisisRole('pol_lobby') === 'councilor';
    const hospSet = new Set();
    const H0 = HOSP[0];
    const ambs = S.units.filter((u) => isAmb(u)).slice(0, 5);
    const saved = ambs.map((u) => [u.st, u.x, u.y]);
    ambs.forEach((u, i) => {
      u.st = i < 3 ? 'give' : 'clean';
      u.x = H0.p[0] + (H0.w || 1) / 2;
      u.y = H0.p[1] + (H0.h || 1) + 0.5;
    });
    hospSite(H0, 56, hospSet);
    ambs.forEach((u, i) => {
      u.st = saved[i][0];
      u.x = saved[i][1];
      u.y = saved[i][2];
    });
    return {
      eodOk: hasSvg(eodW) && eodW.includes('50%') && hasSvg(eodD) && eodD.includes('安全拆解排除'),
      epaOk: hasSvg(epa) && epa.includes('液氨') && epa.includes('下風處'),
      pioOk: hasSvg(pio) && pio.includes('AED'),
      citOk:
        hasSvg(citN) &&
        citN.includes('聯合評估') &&
        hasSvg(citD) &&
        citD.includes('趕赴隔離中') &&
        citD.includes('113'),
      witOk: hasSvg(wit) && wit.includes('門外待命'),
      ohcaOk: hasSvg(ohcaVf) && ohcaVf.includes('VF') && hasSvg(ohcaRosc) && ohcaRosc.includes('ROSC'),
      birthOk: hasSvg(birth) && birth.includes('線上生產指導中'),
      rtfOk: hasSvg(rtfM) && rtfM.includes('ROCMCSSC'),
      hqAllOk,
      mapOk,
      hospErOk: hospSet.size === 5,
    };
  })(),
});
