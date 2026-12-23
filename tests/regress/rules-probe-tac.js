'use strict';
// 規則探針：戰術頁修正、歷史性案件與沉浸感；在頁面內執行，結果由 rules.js 判定

module.exports = () => ({
  tacBugAndHist: (() => {
    // 1) plug 止漏進度讀取 B.leak.pw，不會卡在 0%
    const incP = { id: 99101, k: 'chemfire', pm: {}, log: [], need: [], rev: 1 };
    const BP = {
      F: 1,
      bf: 0,
      W: 1,
      L: { N: [{ c: 0, ty: 'room', nb: [], wl: [], gx: 0, gy: 0, gw: 1, gh: 1 }], GW: 2, GH: 2 },
      cells: [{ f: 0, c: 0, ty: 'room', h: 0, s: 0, cz: 0.5, hz: 2, srch: 1, s2: 0 }],
      chem: { n: '氯氣', lv: 3, ph: 'g' },
      chemK: 1,
      leak: { f: 0, c: 0, on: 1, pw: 0 },
      st: {},
      role: {},
      sq: [],
      pts: [],
      sd: {
        n: { road: 1, big: 1, nm: '路' },
        s: { road: 1, big: 1, nm: '路' },
        w: { road: 0, big: 0, nm: '' },
        e: { road: 0, big: 0, nm: '' },
      },
      arr: 's',
      ev: [],
    };
    const qP = {
      u: 901,
      cs: '化災1',
      ty: 'hazmat',
      f: 0,
      c: 0,
      tf: 0,
      tc: 0,
      mt: 0,
      task: 'plug',
      wk: 0,
      air: 1,
      hp: 1,
    };
    BP.sq.push(qP);
    tacPlug(incP, BP, qP, 7);
    const plugProg = tacTaskProg(incP, BP, qP);
    // 2) 整裝儲存 rdyDur，途中開集結區縮短剩餘時間且進度條不歸零
    const prevT = S.t;
    S.t = 100;
    const qG = {
      u: 902,
      cs: '11',
      ty: 'pump',
      f: -1,
      c: 0,
      tf: -1,
      tc: 0,
      mt: 0,
      task: 'idle',
      wk: 0,
      air: 1,
      hp: 1,
    };
    BP.sq.push(qG);
    BP.park = null;
    BP.parkT = 0;
    BP.T = { nofire: 0 };
    tacParkStep(incP, BP, 0.1);
    const initRdy = qG.rdy;
    const initDur = qG.rdyDur;
    S.t = 103;
    const gearBeforeStage = tacTaskProg(incP, BP, qG);
    BP.st.stage = { side: 's', staff: 1 };
    BP.parkT = 0;
    tacParkStep(incP, BP, 0.1);
    const gearAfterStage = tacTaskProg(incP, BP, qG);
    const rdyShortened = qG.rdy < initRdy;
    // 3) 大量除污（mdecon）可同時 3 組除污、第 4 組排隊
    BP.st.decon = { side: 'n' };
    BP.dcn = { mode: 'wet', side: 'n' };
    BP.wind = { d: [0, 1], nm: '北風' };
    const dqs4 = [1, 2, 3, 4].map((i) => ({
      u: 910 + i,
      cs: '除污組' + i,
      ty: 'pump',
      f: -1,
      c: 0,
      tf: -1,
      tc: 0,
      mt: 0,
      task: 'decon',
      wk: 0,
      cont: 2,
      air: 1,
      hp: 1,
    }));
    BP.sq = dqs4.slice();
    for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
    const decon1Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
    const decon1Wait = dqs4.filter((q) => q.dqw).length;
    BP.st.mdecon = { side: 'n', u: 999 };
    for (const q of dqs4) tacDeconStep(incP, BP, q, 2);
    const decon3Act = dqs4.filter((q) => !q.dqw && q.wk > 0).length;
    const decon3Wait = dqs4.filter((q) => q.dqw).length;
    S.t = prevT;
    // 4) 歷史性案件 Phase 1：總覽、Staging Area、分區 AI 預設與 Take Over 接管
    S.spawn = 999;
    const prevInc = S.inc.slice();
    S.inc = [];
    for (const z in POOL) for (const lv in POOL[z]) POOL[z][lv] = ['derail'];
    for (const z in POOLB) for (const lv in POOLB[z]) POOLB[z][lv] = ['derail'];
    for (let i = 0; i < 9 && !S.inc.length; i++) spawn();
    const incH = S.inc[0];
    let histRes = { ok: 0 };
    if (incH) {
      const avail = S.units
        .filter((u) => u.st === 'idle' && (u.code === '11' || u.code === '71' || u.code === '91'))
        .slice(0, 5);
      avail.slice(0, 4).forEach((u) => {
        u.inc = incH.id;
        u.st = 'work';
        u.x = incH.ax;
        u.y = incH.ay;
        u.tsec = undefined;
      });
      incH.rev = 1;
      reindex();
      tacInit(incH);
      tacOpen(incH);
      const openView = incH.hist && incH.hist.view;
      const defAi0 = tacHistCmdOf(incH, incH.tacS[0]) === 'ai';
      const defAi1 = tacHistCmdOf(incH, incH.tacS[1]) === 'ai';
      // 新到增援進入 Staging Area (u.tsec === -1)
      const uNew = avail[4];
      uNew.inc = incH.id;
      uNew.st = 'work';
      uNew.x = incH.ax;
      uNew.y = incH.ay;
      uNew.tsec = undefined;
      reindex();
      tacSecAssign(incH, false);
      const stagedNew = uNew.tsec === -1 && tacHistStageUnits(incH).some((u) => u.id === uNew.id);
      // 繪製總覽畫布與檢驗點擊熱區 + 面板 HTML（Phase 1 + Phase 2）
      drawTac();
      const ovHits =
        TAC.hits.some((h) => h.t === 'hsec') &&
        !TAC.hits.some((h) => h.t === 'htake') &&
        tacSideHTML(incH).includes('id="thsc0"') &&
        TAC.hits.some((h) => h.t === 'hbal') &&
        tacBotHTML(incH).includes('data-thauto') &&
        TAC.hits.some((h) => h.t === 'hsup') &&
        TAC.hits.some((h) => h.t === 'hsite');
      const ovHtmlOk = tacSideHTML(incH).includes('待命集結區') && tacBotHTML(incH).includes('總指揮模式');
      // Phase 2: 自動上風配置、後送分流倍率、上風/下風倍率、遺體暫置處與輜重補給
      const B0 = incH.tacS[0];
      B0.wind = { d: [0, 1], nm: '北風' }; // 上風=北(n)，下風=南(s)
      B0.cells[0].h = 0.5;
      B0.st.icp = { u: null, side: 'n', t: S.t, staff: 0 };
      B0.st.treat = { u: null, side: 'n', t: S.t, staff: 0 };
      B0.st.rehab = { u: null, side: 'n', t: S.t, staff: 0 };
      tacHistAutoUpwind(incH, true);
      const autoUpOk =
        incH.hist.zones.icp === 'n' &&
        incH.hist.zones.treat === 'n' &&
        incH.hist.zones.rehab === 'n' &&
        incH.hist.evacSide &&
        incH.hist.evacSide !== incH.hist.stageSide &&
        incH.hist.zones.morgue !== incH.hist.zones.media;
      // 只比較「後送道是否與集結區分側」：先清掉自動畫的進出路線，路線流量倍率依案發地形而異，不在此比較
      const evSide = incH.hist.evacSide;
      if (incH.hist.routes) {
        incH.hist.routes.inbound = [];
        incH.hist.routes.outbound = [];
        tacHistRouteEval(incH);
      }
      incH.hist.evacSide = evSide;
      const evacFast = tacHistEvacMult(incH);
      incH.hist.evacSide = incH.hist.stageSide;
      const evacSame = tacHistEvacMult(incH);
      const icpUp = tacHistIcpMult(incH, B0);
      const treatUp = tacHistTreatMult(incH, B0);
      const rehabUp = tacHistRehabMult(incH, B0);
      incH.hist.zones.icp = 's';
      for (const B of tacHistBoards(incH)) if (B.st && B.st.icp) B.st.icp.side = 's';
      incH.hist.zones.treat = 's';
      for (const B of tacHistBoards(incH)) if (B.st && B.st.treat) B.st.treat.side = 's';
      incH.hist.zones.rehab = 's';
      for (const B of tacHistBoards(incH)) if (B.st && B.st.rehab) B.st.rehab.side = 's';
      const icpDn = tacHistIcpMult(incH, B0);
      const treatDn = tacHistTreatMult(incH, B0);
      const rehabDn = tacHistRehabMult(incH, B0);
      // 遺體暫置處吸收 exposed 罹難者，並只在歷史性案件 ICS 出現
      B0.lost = 2;
      tacHistStep(incH, 1);
      const expBefore = incH.hist.morgue.exposed;
      incH.pol = POL_ST.here;
      const morgOpenOk =
        tacHistToggleMorgue(incH, true) &&
        incH.hist.morgue.open === 1 &&
        incH.hist.morgue.exposed === 0 &&
        incH.hist.morgue.bodies === 2;
      const morgIcsHist = tacIcsHTML(incH, B0).includes('遺體暫置處');
      const morgDrawOk = !!tacStnHist(tctx, 'morgue', S.t, B0);
      // 戰區輜重消耗與補給車補滿
      B0.pts.push({ id: 999, sev: 'red', hp: 0.9, t: S.t });
      // 空氣站已由地圖同步開設時會自動灌充，故以「未設空氣站的分區」驗證換瓶消耗
      const air0 = incH.hist.logi.air;
      tacHistAirUse(incH, { st: {} });
      const airDrop = incH.hist.logi.air < air0 || air0 === 0;
      tacHistStep(incH, 10);
      const medDrop = incH.hist.logi.med < 100;
      const supReqOk = tacHistReqSupply(incH, true) && incH.hist.logi.reqT > 0;
      tacHistStep(incH, 26);
      const supFullOk = incH.hist.logi.air === 100 && incH.hist.logi.med === 100 && incH.hist.logi.rehab === 100;
      // 檢驗空間・輜重分頁 HTML
      incH.hist.ovTab = 'site';
      const siteTabOk = tacSideHTML(incH).includes('後送①') && tacSideHTML(incH).includes('氣瓶暨輜重搬運存量');
      incH.hist.ovTab = 'cmd';
      // Phase 3: 風向突變、聯訪記者會決策、分區 AI 緊急求助、戰區 AAR 第五維評分、戰史與局本部啟動
      const prevSel = sel;
      sel = incH.id;
      const detailHistBtn = detailHTML().includes('進入歷史性案件總指揮');
      sel = prevSel;
      const prevWind = B0.wind.d.slice();
      const shiftOk = tacHistWindShift(incH, true) && B0.wind.d[0] * prevWind[0] + B0.wind.d[1] * prevWind[1] <= 0.2;
      tacHistAutoUpwind(incH, true);
      const pressTrig = tacHistTriggerPress(incH, true) && tacSideHTML(incH).includes('現場聯合記者會');
      const pressOk = tacHistPressPick(incH, 2, true) && incH.hist.ev.evacBoost === 0.9;
      B0.mayday = 1;
      tacHistScanEsc(incH);
      const escOk = incH.hist.ev.escSec === 0 && tacSideHTML(incH).includes('分區指揮官求助');
      B0.mayday = 0;
      const repH = tacReport(incH, B0);
      const aarOk = repH.hist === true && typeof repH.sc.hist === 'number' && repH.sc.hist >= 0 && repH.sc.hist <= 100;
      const prevLog = S.histLog;
      S.histLog = [];
      tacHistLogRecord(incH, repH);
      const hqHtmlOk =
        tacHistHqLaunchHTML().includes('歷史性重大災難模擬啟動') &&
        tacHistHqLogHTML().includes('本局歷史性案件戰史紀錄');
      const launchErr = tacHistLaunchScenario('terror');
      const launchOk = !launchErr && S.inc.some((x) => x.k === 'terror');
      S.inc = S.inc.filter((x) => x.k !== 'terror');
      S.histLog = prevLog;
      // 從集結區派往分區 1
      const sentOk =
        tacHistSendFromStage(incH, uNew.id, 1, true) && uNew.tsec === 1 && incH.tacS[1].sq.some((q) => q.u === uNew.id);
      // 從分區 1 調回集結區
      const recOk = tacHistRecallToStage(incH, uNew.id, true) && uNew.tsec === -1;
      // Take Over 分區 0，確認分區 0 為 player 而分區 1 仍為 ai
      tacHistSetCmd(incH, 0, 'player', true);
      const takeOk =
        incH.hist.view === 'sec' &&
        tacHistIsPlayerCmd(incH, incH.tacS[0]) === true &&
        tacHistIsPlayerCmd(incH, incH.tacS[1]) === false;
      const banOk = tacSideHTML(incH).includes('玩家親自指揮中');
      // 交回分區 AI
      tacHistSetCmd(incH, 0, 'ai', true);
      const handBackOk = tacHistIsPlayerCmd(incH, incH.tacS[0]) === false;
      // 關閉戰術畫面時，集結區車輛自動平衡分派
      tacClose('test');
      const closeReleased = uNew.tsec >= 0;
      // 還原測試案件與單位
      avail.forEach((u) => {
        u.inc = null;
        u.st = 'idle';
        u.tsec = undefined;
        u.tsecT = 0;
      });
      S.inc = prevInc;
      reindex();
      histRes = {
        ok: 1,
        openView,
        defAi0,
        defAi1,
        stagedNew,
        ovHits,
        ovHtmlOk,
        autoUpOk,
        evacFast,
        evacSame,
        icpUp,
        icpDn,
        treatUp,
        treatDn,
        rehabUp,
        rehabDn,
        expBefore,
        morgOpenOk,
        morgIcsHist,
        morgDrawOk,
        airDrop,
        medDrop,
        supReqOk,
        supFullOk,
        siteTabOk,
        detailHistBtn,
        shiftOk,
        pressTrig,
        pressOk,
        escOk,
        aarOk,
        hqHtmlOk,
        launchOk,
        sentOk,
        recOk,
        takeOk,
        banOk,
        handBackOk,
        closeReleased,
      };
    }
    return {
      plugP: plugProg ? plugProg.p : -1,
      leakPw: BP.leak.pw,
      initDur,
      gearBefore: gearBeforeStage ? gearBeforeStage.p : -1,
      gearAfter: gearAfterStage ? gearAfterStage.p : -1,
      rdyShortened,
      decon1Act,
      decon1Wait,
      decon3Act,
      decon3Wait,
      histRes,
    };
  })(),
  immersion: (() => {
    // 1) 高危無線電通聯動態（語速／音高／底噪／靜噪尾音遞增＋關鍵詞判讀＋高危插隊）
    const sp0 = CHAT_STRESS_SPEC[0],
      sp1 = CHAT_STRESS_SPEC[1],
      sp2 = CHAT_STRESS_SPEC[2];
    const specMono =
      sp0.rateMul < sp1.rateMul &&
      sp1.rateMul < sp2.rateMul &&
      sp0.pitchMul < sp1.pitchMul &&
      sp1.pitchMul < sp2.pitchMul &&
      sp0.bedGain < sp1.bedGain &&
      sp1.bedGain < sp2.bedGain &&
      sp0.tailGain < sp1.tailGain &&
      sp1.tailGain < sp2.tailGain;
    const stressClsOk =
      chatStress('各單位例行回報，人員清點正常。') === 0 &&
      chatStress('現場火勢猛烈、請求增援水箱車。') === 1 &&
      chatStress('MAYDAY！二樓受困請求支援！') === 2 &&
      chatStress('同仁氣瓶殘壓不足，立即撤出！') === 2 &&
      chatStress('室內疑似閃燃，全員低姿勢！') === 2 &&
      chatStress('現場員警負傷，急需救護支援！') === 2 &&
      chatStress('前線交火中，救護組維持掩蔽！') === 2;
    const prevUn = SFX.unlocked,
      prevCh = SFX.chat,
      prevBusy = CHAT.busy;
    SFX.unlocked = true;
    SFX.chat = true;
    CHAT.busy = true;
    chatFlush();
    chatSay('苓和11', '例行回報現場正常。', { strat: 1 });
    chatSay('成德11', 'MAYDAY！火場閃燃！', { strat: 1, bg: true });
    const critPriorityOk = CHAT.q.length === 2 && CHAT.q[0].s.includes('MAYDAY');
    CHAT.busy = prevBusy;
    chatFlush();
    SFX.unlocked = prevUn;
    SFX.chat = prevCh;

    // 2) 最放大地圖圖層：靠近出勤車警笛（到場即關）＋靠近準備出勤分隊出勤鈴（救護 Pi-Po／火警急促鈴）
    const prevCam = { x: cam.x, y: cam.y, zoom };
    const prevTac = TAC.open;
    TAC.open = false;
    const uFire = S.units.find((u) => !isAmb(u) && u.st === 'idle');
    const uAmb = S.units.find((u) => isAmb(u) && u.st === 'idle');
    const fireInc = window.spawnK({ k: 'mfire' });
    const emsInc = window.spawnK({ k: 'ems' });
    const stFire = SPOT[uFire.si];
    const stAmb = SPOT[uAmb.si];
    const savedF = [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn];
    const savedA = [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn];
    const otherTurns = S.units
      .filter((u) => u !== uFire && u !== uAmb && (u.si === uFire.si || u.si === uAmb.si) && u.turn > 0)
      .map((u) => [u, u.turn]);
    for (const [u] of otherTurns) u.turn = 0;
    // 縮小時（cell() < SC_MAP）不應發出地圖警笛或分隊鈴
    zoom = 0.4;
    uFire.st = 'go';
    uFire.turn = 0;
    uFire.inc = fireInc.id;
    uFire.x = stFire.p[0];
    uFire.y = stFire.p[1];
    const zoomOutEmpty = cell() < (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) && sirenWantedMap().length === 0;
    // 切到最放大圖層（cell() >= SC_MAP）並置中於行進中消防車
    const curC = Math.max(0.01, cell());
    const targetC = (typeof SC_MAP !== 'undefined' ? SC_MAP : 56) + 8;
    zoom = Math.max(zoom, (zoom * targetC) / curC);
    const centerOn = (gx, gy) => {
      const c = cell();
      cam.x = (gx + 0.5) * c - cw / 2;
      cam.y = (gy + 0.5) * c - ch / 2;
    };
    centerOn(uFire.x, uFire.y);
    const mapTruckOn = sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id && /^wail/.test(x[1]));
    // 車輛到場（work）後警笛立即關閉
    uFire.st = 'work';
    const mapTruckOff = !sirenWantedMap().some((x) => x[0] === 'mu' + uFire.id);
    // 救護車趕赴時發出 hilo
    uAmb.st = 'go';
    uAmb.turn = 0;
    uAmb.inc = emsInc.id;
    uAmb.x = stAmb.p[0];
    uAmb.y = stAmb.p[1];
    centerOn(uAmb.x, uAmb.y);
    const mapAmbOn = sirenWantedMap().some((x) => x[0] === 'mu' + uAmb.id && x[1] === 'hilo');
    // 準備出勤分隊（u.turn > 0）：火警→st_fire、救護→st_ems
    uFire.st = 'go';
    uFire.turn = 6;
    centerOn(stFire.p[0], stFire.p[1]);
    const stFireBell = sirenWantedMap().some((x) => x[0] === 'st' + uFire.si + '-st_fire' && x[1] === 'st_fire');
    uFire.st = 'idle';
    uFire.turn = 0;
    uAmb.st = 'go';
    uAmb.turn = 6;
    centerOn(stAmb.p[0], stAmb.p[1]);
    const stEmsBell = sirenWantedMap().some((x) => x[0] === 'st' + uAmb.si + '-st_ems' && x[1] === 'st_ems');
    let bellSynthOk = true;
    try {
      const v1 = sirenVoice('st_fire', 1, 0);
      const v2 = sirenVoice('st_ems', 2, 0);
      if (v1) sirenKill('t-st-f', v1);
      if (v2) sirenKill('t-st-e', v2);
      sfxStationBell('st_fire');
      sfxStationBell('st_ems');
      sirenStopAll();
    } catch {
      bellSynthOk = false;
    }
    for (const [u, t0] of otherTurns) u.turn = t0;
    [uFire.st, uFire.x, uFire.y, uFire.inc, uFire.turn] = savedF;
    [uAmb.st, uAmb.x, uAmb.y, uAmb.inc, uAmb.turn] = savedA;
    cam.x = prevCam.x;
    cam.y = prevCam.y;
    zoom = prevCam.zoom;
    TAC.open = prevTac;

    // 3) 無線電緊急度文本差分（radioUrgency／radioPhaseLine／radioFormatStrat／CMD_URG／AMB_URG）
    const calmInc = { id: 99201, k: 'ems', left: 110, max: 120, al: 1, pm: {}, need: [], phs: ['初步評估'] };
    const tenseInc = { id: 99202, k: 'mfire', left: 50, max: 120, al: 2, pm: {}, need: [], phs: ['入室攻擊'] };
    const critInc = {
      id: 99203,
      k: 'mfire',
      left: 15,
      max: 120,
      al: 3,
      dry: 1,
      pm: { trap: 2 },
      need: [],
      phs: ['入室攻擊'],
    };
    const urg0 = radioUrgency(calmInc);
    const urg1 = radioUrgency(tenseInc);
    const urg2 = radioUrgency(critInc);
    const ph0 = radioPhaseLine(calmInc, '入室攻擊');
    const ph1 = radioPhaseLine(tenseInc, '入室攻擊');
    const ph2 = radioPhaseLine(critInc, '入室攻擊');
    const fmt0 = radioFormatStrat('成德11', '回報現場狀況正常', 0);
    const fmt2 = radioFormatStrat('成德11', '請求支援水線', 2);
    const poolsNonEmpty =
      !!pickFit(CMD_URG[1], tenseInc) &&
      !!pickFit(CMD_URG[2], critInc) &&
      !!pickFit(AMB_URG['火警'][1], tenseInc) &&
      !!pickFit(AMB_URG['火警'][2], critInc) &&
      AMB_URG['救護'][2].length === 0 &&
      !!pickFit(AMB_URG['救助'][2], tenseInc);

    // 4) 指揮中心下方輿情區（新聞跑馬燈＋網路即時評論＋收合切換）
    opinionReset();
    opinionEvent('close', fireInc, { rg: 2 });
    opinionEvent('timeout', emsInc, { pen: 5 });
    // 網路評論預設收合；展開後檢查評論卡片
    const opDefColl = OPINION.collapsed === true;
    opinionUpdate();
    if (OPINION.collapsed) opinionToggle();
    const opBar = document.getElementById('opinionBar');
    const heads = opinionHeadlines();
    const comms = opinionComments();
    const opDomOk = !!(
      opBar &&
      opBar.querySelector('.op-marquee') &&
      opBar.querySelectorAll('.op-card').length === 4 &&
      heads.length >= 3 &&
      comms.length === 4
    );
    const opReacts =
      heads.some((h) => h.text.includes(fireInc.nm || KIND[fireInc.k].n) || h.tag === '輿情焦點') &&
      comms.some((c) => c.incId === fireInc.id || c.incId === emsInc.id);
    opinionToggle();
    const opCollapsedOk = !!(opBar && opBar.classList.contains('collapsed') && OPINION.collapsed);
    opinionToggle();
    const opExpandedOk = !!(opBar && !opBar.classList.contains('collapsed') && !OPINION.collapsed);
    // 5) 戰略近鏡頭警車比例、俯視等比例小人與車輛過彎圓弧動畫
    const prevScOnMap = _scOnMap;
    _scOnMap = true;
    const ppm72 = scPpm(72, true);
    const polL72 = 4.7 * ppm72,
      polW72 = 1.85 * ppm72;
    const ambDim72 = tacVehDim('91', ppm72, 0, uAmb, true);
    const laneW72 = 3.4 * ppm72;
    const polScaleOk =
      Math.abs(ppm72 - 72 / MAP_SIG_CELL_M) < 0.01 &&
      polW72 < laneW72 * 0.7 &&
      polL72 < ambDim72[0] &&
      polW72 <= ambDim72[1] * 1.05;
    // 戰略地圖不再畫俯視人員（人員由立繪與戰術模式呈現），只留車輛停放
    const topDownPersonOk = typeof figure === 'undefined' && typeof stryker === 'undefined';
    _scOnMap = prevScOnMap;
    const arcTest = { p1: [20, 20], d1: [1, 0], d2: [0, 1], R: 0.44, off1: 0.085, off2: 0.085 };
    const a0 = mapEvalCornerArc(arcTest, 0, true),
      aM = mapEvalCornerArc(arcTest, 0.5, true),
      a1 = mapEvalCornerArc(arcTest, 1, true);
    const turnArcOk =
      Math.abs(a0.hd) < 0.05 &&
      aM.hd > 0.5 &&
      aM.hd < 1.1 &&
      Math.abs(a1.hd - Math.PI / 2) < 0.05 &&
      aM.wx < 20 &&
      aM.wy > 20;

    // 清除測試產生的假案件
    for (const x of [fireInc, emsInc]) {
      const j = S.inc.indexOf(x);
      if (j >= 0) S.inc.splice(j, 1);
    }
    opinionReset();
    opinionUpdate();
    return {
      specMono,
      stressClsOk,
      critPriorityOk,
      zoomOutEmpty,
      mapTruckOn,
      mapTruckOff,
      mapAmbOn,
      stFireBell,
      stEmsBell,
      bellSynthOk,
      stEmsSpec:
        SIREN_TYPE.st_ems.hiDur === 0.55 &&
        SIREN_TYPE.st_ems.loDur === 0.55 &&
        SIREN_TYPE.st_ems.dur === 2 * (SIREN_TYPE.st_ems.hiDur + SIREN_TYPE.st_ems.loDur),
      stFireSpec:
        !!SIREN_TYPE.st_fire.bell &&
        SIREN_TYPE.st_fire.rateHz >= 10 &&
        SIREN_TYPE.st_fire.dur >= 1 &&
        SIREN_TYPE.st_fire.dur <= 2,
      urgOk: urg0 === 0 && urg1 === 1 && urg2 === 2,
      phaseDiffOk: ph0 === '' && ph1 === '' && ph2 !== '' && !/各組依分工|進度隨時回報|階段。/.test(ph2),
      fmtDiffOk: fmt0 !== fmt2 && fmt2.includes('緊急') && fmt2.endsWith('！'),
      poolsNonEmpty,
      opDomOk,
      opReacts,
      opCollapsedOk,
      opExpandedOk,
      opDefColl,
      polScaleOk,
      topDownPersonOk,
      turnArcOk,
    };
  })(),
});
