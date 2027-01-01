// 戰術畫面的按鈕（對照表見 js/ui/click-table.js；歷史性案件的在 tac-hist-click.js）與鍵盤快捷鍵
'use strict';

/** 重畫戰術面板；CLICK_SOFT 時保留各區塊的內容快取，只換有變的部分 @param {any} r */
function tacRedraw(r) {
  if (r !== CLICK_SOFT) tTopH = tWarnH = tBotH = tSideH = '';
  tacUI();
}
function tacPauseToggle() {
  paused = !paused;
  if (!paused) TAC.pmsg = '';
  $('btnPause').textContent = paused ? '繼續' : '暫停';
}
/** 小組代號：車輛是數字，其餘（警察、義消等）是文字 @param {string} v */
const tacSqId = (v) => (/^\d+$/.test(v) ? +v : v);

/** 離開戰術畫面；歷史性案件要在 4 秒內點兩次 @param {any} inc */
function tacExitClick(inc) {
  const H = inc && inc.hist;
  if (S.side === 'quick' && inc && !inc.tac?.done) return quickExit();
  if (!H) {
    tacClose();
    return;
  }
  const now = Date.now();
  if (H.exitArmAt && now < H.exitArmAt) {
    H.exitArmAt = 0;
    tacClose();
    return;
  }
  H.exitArmAt = now + 4000;
  msg = '防誤觸確認：4 秒內再點一次「返回指揮中心」即可離開歷史性案件';
  tTopH = '';
  tacUI();
  setTimeout(() => {
    if (inc.hist && inc.hist.exitArmAt && Date.now() >= inc.hist.exitArmAt) {
      inc.hist.exitArmAt = 0;
      tTopH = '';
      if (TAC.open && TAC.id === inc.id) tacUI();
    }
  }, 4100);
}

/** 只動版面、不會清掉目前訊息的按鈕 @type {Record<string, (v: any, inc: any, e: any) => any>} */
const TAC_PANE_CLICK = {
  tmpane(v) {
    TAC.mPane = TAC.mPane === v ? '' : v;
    tTopH = tBotH = tSideH = '';
    tacUI();
    requestAnimationFrame(sizeTac);
    return CLICK_OWN;
  },
  tcmdbar() {
    tacBarToggle();
    return CLICK_OWN;
  },
};

/** 畫面與操作設定；inc 可能不存在，e 為點擊事件 @type {Record<string, (v: any, inc: any, e: any) => any>} */
const TAC_VIEW_CLICK = {
  tmcancel() {
    TAC.ord = null;
    TAC.guideTgt = null;
    TAC.pin = null;
    TAC.hov = null;
    msg = '已取消目標選擇';
    tBotH = '';
    return CLICK_SOFT;
  },
  tspd(v) {
    tacPaceSet(+v);
  },
  tpace() {
    tacPaceToggle();
    tTopH = '';
    return CLICK_SOFT;
  },
  troad(v, inc) {
    // 道路現場本來就在同一張圖上：這顆只切換遠近
    if (tacRsInc(inc)) tacRsLook(inc, !tacRsFar());
    else {
      TAC.road = !TAC.road;
      TAC.rv = null;
    }
    tTopH = '';
    return CLICK_SOFT;
  },
  ttic(v, inc) {
    if (inc && inc.tac) tacTicToggle(inc.tac);
    tTopH = '';
    return CLICK_SOFT;
  },
  tsnd() {
    sirenToggle();
    tTopH = '';
    return CLICK_SOFT;
  },
  tsfx() {
    titleOpen('snd', true);
    return CLICK_OWN;
  },
  thelp() {
    helpToggle();
    return CLICK_OWN;
  },
  troeopen() {
    roeOpen('inc');
    return CLICK_OWN;
  },
  tap() {
    TAC.autoPause = !TAC.autoPause;
  },
  tbmin() {
    TAC.bmin = !TAC.bmin;
    tBotH = '';
    return CLICK_SOFT;
  },
  tftab(v) {
    TAC.flTab = v;
    return CLICK_SOFT;
  },
  ttab(v) {
    TAC.tab = v;
    return CLICK_SOFT;
  },
  tstrat() {
    TAC.stratOp = !TAC.stratOp;
    return CLICK_SOFT;
  },
  trbrief(v) {
    trainFold(v);
    return CLICK_SOFT;
  },
  tfl(v, inc) {
    if (!inc || !inc.tac) return CLICK_OWN;
    tacFloor(inc.tac, +v);
    return CLICK_SOFT;
  },
  texit(v, inc) {
    tacExitClick(inc);
    return CLICK_OWN;
  },
  thand(v, inc) {
    if (inc && inc.tac) tacHandoff(inc, inc.tac);
    return CLICK_OWN;
  },
  tabdrill(v, inc) {
    if (inc) sdayAbortDrill(inc);
    return CLICK_OWN;
  },
  tpause() {
    tacPauseToggle();
  },
  tsq(v, inc, e) {
    if (!inc) return;
    if (e.shiftKey || e.ctrlKey || e.metaKey) tacToggle(inc.tac, tacSqId(v));
    else tacSel(inc.tac, tacSqId(v));
  },
  tord(v) {
    tacCmd(v);
  },
};

/** 現場指揮：站台、職務、SOP、增援與外部單位；B 為目前的戰術面板 @type {Record<string, (v: any, inc: any, B: any) => any>} */
const TAC_OPS_CLICK = {
  rr(v, inc, B) {
    msg = tacRrDo(inc, B, v);
  },
  tamb(v, inc, B) {
    tacAmbReq(inc, B);
  },
  trtf(v, inc, B) {
    if (v === 'cast') tacRtfCast(inc, B);
    else tacRtfPrio(inc, B, v);
  },
  tsys(v, inc, B) {
    tacSysTog(inc, B, v);
  },
  tborrow(v, inc) {
    borrowOpen(inc);
  },
  treq(v, inc, B) {
    tacReinf(inc, B, v);
  },
  tlv(v, inc, B) {
    tacUpgradeLv(inc, B, +v);
  },
  tepa(v, inc) {
    epaCall(inc);
  },
  text(v, inc, B) {
    tacExtCall(inc, B, v);
  },
  tfoff(v, inc) {
    const u = findUnit(+v);
    if (u && u.inc === inc.id) tacFleetPress(inc, u);
  },
  tbrief() {
    TAC.brief = !TAC.brief;
  },
  tsee(v, inc, B) {
    const [f, c] = v.split(':').map(Number);
    tacFocusSee(inc, B, f, c);
    return CLICK_SOFT;
  },
  tsend(v, inc, B) {
    const [f, c] = v.split(':').map(Number);
    tacFocusSend(inc, B, f, c);
  },
  tfstay(v, inc) {
    const u = findUnit(+v);
    if (u) tacFleetStay(inc, u);
  },
  tret(v, inc) {
    tacRetTog(inc, +v);
  },
  tma(v, inc) {
    maCall(inc, v);
  },
  tfoam(v, inc, B) {
    msg = wagFoamSet(inc, B, String(v)) || msg;
  },
  twye(v, inc) {
    msg = wyeClick(inc);
  },
  twsp(v, inc) {
    msg = wspClick(inc, v) || '供水鏈已調整';
  },
  tsec(v, inc) {
    if (inc.tacS) tacSecSwitch(inc, +v);
    else tacHistInspect(inc, +v);
    return CLICK_SOFT;
  },
  tsecmv(v, inc, B) {
    tacSecMove(inc, B, +v);
  },
  tgarb(v, inc, B) {
    msg = (B.garb && tacGarbGo(inc, B, v)) || msg;
  },
  tbus(v, inc, B) {
    msg = (B.busf && tacBusGo(inc, B, v)) || msg;
  },
  tktv(_v, inc, B) {
    tacKtvCut(inc, B);
  },
  tcard(_v, inc, B) {
    tacHotelAsk(inc, B);
  },
  tduct(_v, inc, B) {
    tacDuctOff(inc, B);
  },
  troll(_v, inc, B) {
    tacRollGo(inc, B);
  },
  thoist(_v, inc, B) {
    tacHoistDown(inc, B);
  },
  tmrow(_v, inc, B) {
    tacMrowPull(inc, B);
  },
  tsand(_v, inc, B) {
    msg = tacSandScan(inc, B) || msg;
  },
  tbarn(_v, inc, B) {
    tacBarnOpen(inc, B);
  },
  tpact(v, inc, B) {
    tacPactDo(inc, B, v);
  },
  tair(v, inc, B) {
    tacAirDo(inc, B, v);
  },
  tcine(v, inc, B) {
    tacCineGo(inc, B, v);
  },
  tpop(_v, inc, B) {
    tacPopHold(inc, B);
  },
  tgasx(_v, inc, B) {
    msg = tacGasxGo(inc, B) || msg;
  },
  tridge(_v, inc, B) {
    tacRidgeAsk(inc, B);
  },
  tidol(v, inc, B) {
    tacIdolSet(inc, B, /** @type {'esc' | 'hold'} */ (v));
  },
  tps(v, inc, B) {
    tacPsTog(inc, B, v);
  },
  tdef(v, inc, B) {
    if (v === 'back') tacDefUndo(inc, B);
    else if (!tacDefGo(inc, B)) msg = tacDefWhy(B);
  },
  texc(v, inc, B) {
    tacExcCall(inc, B);
  },
  tfill(v, inc, B) {
    if (B.fill) tacFillSet(inc, B, v);
  },
  telev(v, inc, B) {
    if (!B.elev || B.elOn || B.elT > 0) return;
    B.elT = 10;
    radio(inc, '受理', '消防專用升降機切換消防模式中。');
  },
  tstn(v, inc, B) {
    if (B.st[v]) {
      tacStnClose(inc, B, v);
      if (v === 'air') B.airOff = 1;
      if (v === 'icp') B.icpOff = 1;
      if (v === 'stage') (B.staffOff || (B.staffOff = {})).stage = 1;
    } else {
      if (v === 'icp') B.icpOff = 0;
      if (v === 'stage' && B.staffOff) delete B.staffOff.stage;
      tacStnOpen(inc, B, v);
    }
  },
  trole(v, inc, B) {
    const nxt = !B.role[v];
    if (!nxt) (B.staffOff || (B.staffOff = {}))[v] = 1;
    else if (B.staffOff) delete B.staffOff[v];
    tacRoleSet(inc, B, v, nxt);
  },
  talarm(v, inc, B) {
    if (B.alarmOff) return;
    const q = B.sq.find((x) => x.f >= 0 && !x.down);
    B.alarmOff = 1;
    radio(inc, q ? q.cs : '現場', '住警器已按下靜音，警報解除，現場通訊恢復清楚。');
  },
  tsop(v, inc, B) {
    B.sop = B.sop === 1 ? 2 : B.sop === 2 ? 0 : 1;
    if (!B.sop) for (const q of B.sq) q.pc = 1;
    radio(
      inc,
      '指揮官',
      B.sop === 1
        ? '各組依到場標準作業（SOP）行動，另有指示再下令。'
        : B.sop === 2
          ? 'SOP 只管安全與後勤（佔水、救護、RIT），攻擊與搜索由指揮官下令。'
          : '取消 SOP，各組待命，等指揮官下令。',
    );
  },
  tnz(v, inc, B) {
    const q = B.sq.find((x) => x.u === tacSqId(v));
    if (q) tacNzTurn(inc, B, q);
  },
  tunsop(v, inc, B) {
    const q = B.sq.find((x) => x.u === tacSqId(v));
    if (q) {
      q.pc = 0;
      q.pcI = 0;
      msg = q.cs + ' 已交回 SOP 接手';
      radio(inc, '指揮官', q.cs + ' 交回標準作業（SOP）自動調度。');
    }
  },
  tsug(v, inc, B) {
    const q = B.sq.find((x) => x.u === TAC.sq);
    if (q && !tacDoSuggest(inc, B, q)) msg = q.cs + '：目前沒有合適的建議任務';
  },
  tsugall(v, inc, B) {
    let n = 0;
    for (const q of tacIdleQ(inc, B)) if (tacDoSuggest(inc, B, q)) n++;
    msg = n ? '已套用 ' + n + ' 組建議任務' : '目前沒有合適的建議任務';
  },
  tidle(v, inc, B) {
    const l = tacIdleQ(inc, B);
    if (l.length) {
      const i = l.findIndex((q) => q.u === TAC.sq);
      tacSel(B, l[(i + 1) % l.length].u);
    }
  },
  tfin(v, inc, B) {
    tacFinishGo(inc, B, v);
  },
  tdcm(v, inc, B) {
    const d = tacDcn(B);
    d.mode = d.mode === 'dry' ? 'wet' : 'dry';
    radio(
      inc,
      '除污站',
      '除污方式改為' + (d.mode === 'dry' ? '乾除污（脫除外層防護衣、刷除、吸附）' : '濕除污（沖淋、中和）') + '。',
    );
  },
  tdcs(v, inc, B) {
    const d = tacDcn(B),
      ss = ['n', 'e', 's', 'w'];
    d.side = ss[(ss.indexOf(d.side) + 1) % ss.length];
    if (B.st.decon) B.st.decon.side = d.side;
    radio(inc, '除污站', '除污站移到' + TAC_SDN[d.side] + '側' + (tacDownSide(B, d.side) ? '（下風處！）' : '') + '。');
  },
  tdw(v, inc, B) {
    tacDwSet(inc, B, v);
  },
  tdec(v, inc, B) {
    tacDecPick(inc, B, +v);
  },
  tmall() {
    TAC.mAll = !TAC.mAll;
  },
  tall() {
    TAC.allCmd = !TAC.allCmd;
  },
  // 詢問民眾：'對象:題目'，題目省略就從頭問起
  tciv(v, inc, B) {
    const [id, k] = v.split(':');
    tacAskGo(inc, B, id, k);
  },
  till(v, inc, B) {
    tacIllClick(inc, B, v);
  },
  tshcg(v, inc, B) {
    if (!tacSea(B)) return;
    if (v === 'auto') tacSeaAuto(inc, B);
    else tacShipCgSet(inc, B, v, 'ply');
  },
  tshsec(v, inc, B) {
    if (tacSea(B)) tacSeaSecSet(inc, B, v);
  },
  tshpump(v, inc, B) {
    if (B.ship) tacShipPump(inc, B, v);
  },
  tshtow(v, inc, B) {
    if (B.ship) tacShipTow(inc, B, v);
  },
  tshseal(v, inc, B) {
    if (B.ship) tacShipSealTog(inc, B);
  },
  tshsk(v, inc, B) {
    if (B.ship) tacShipSkClick(v, inc, B);
  },
  tpow(v, inc) {
    powCall(inc, '現場請求斷電，');
  },
  tduo(v, inc, B) {
    tacDuoPick(inc, B, v);
  },
  tcrowd(v, inc, B) {
    if (B.psych) tacCrowdClear(inc, B, v);
  },
  tpg(v, inc, B) {
    if (B.psych) tacPsychPickGuide(B, v);
  },
};

const TAC_CLICK_SEL = clickSel(TAC_PANE_CLICK, TAC_VIEW_CLICK, TAC_OPS_CLICK, TAC_HIST_CLICK);
domEl('tac').addEventListener('click', (e) => {
  const b = evEl(e).closest(TAC_CLICK_SEL);
  if (!b) return;
  const D = b.dataset,
    inc = findInc(TAC.id);
  if (clickRun(TAC_PANE_CLICK, D, inc, tacRedraw, e)) return;
  msg = '';
  TAC.clkN = (TAC.clkN || 0) + 1;
  if (clickRun(TAC_VIEW_CLICK, D, inc, tacRedraw, e)) return;
  if (inc && inc.tac) {
    if (clickRun(TAC_HIST_CLICK, D, inc, tacRedraw, inc.tac)) return;
    if (clickRun(TAC_OPS_CLICK, D, inc, tacRedraw, inc.tac)) return;
  }
  tacRedraw(0);
});
document.addEventListener('keydown', (e) => {
  if (!TAC.open || /INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName)) return;
  if (helpOn) return;
  const inc = findInc(TAC.id);
  if (!inc) return;
  const k = e.key.toLowerCase();
  if (tacCamKey(e)) {
    tacMenuClose();
    return;
  }
  if (tacMenuClose() && k === 'escape') return;
  if (k === 'escape') {
    if (TAC.mPane && !TAC.ord && !WMU.on && !borrowOn && !roeOn) {
      TAC.mPane = '';
      tTopH = tSideH = tBotH = '';
      tacUI();
      return;
    }
    if (WMU.on) {
      wmClose();
      return;
    }
    if (borrowOn) {
      borrowClose();
      return;
    }
    if (roeOn) {
      roeClose();
      return;
    }
    if (TAC.ord) {
      TAC.ord = null;
      TAC.guideTgt = null;
    } else if (TAC.pin) {
      TAC.pin = null;
      TAC.hov = null;
    } else if (inc.hist) {
      // 歷史性案件按 Esc 僅退回總指揮總覽或取消手拉模式，絕不誤觸離開案件
      if (inc.hist.view !== 'ov') {
        tacHistOpenOverview(inc);
      } else {
        if (inc.hist.routes) {
          inc.hist.routes.mode = null;
          inc.hist.routes._drawing = null;
        }
        if (inc.hist.map) inc.hist.map.selStn = null;
        inc.hist.drag = null;
        inc.hist.exitArmAt = 0;
        msg = '已留在總指揮總覽（若要離開歷史性案件，請雙擊右上「返回指揮中心」）';
      }
    } else if (inc.train) {
      // 訓練離開就中止：Esc 只提醒，不直接放棄
      msg = '訓練還在進行。要離開請按右上「返回指揮中心」';
    } else if (S.side === 'quick') quickExit();
    else tacClose();
  } else if (k === 'tab' || k === '`') {
    e.preventDefault();
    if (k === 'tab' && !e.shiftKey && inc.hist) {
      const Bs = tacHistBoards(inc);
      if (inc.hist.view === 'ov') tacHistInspect(inc, 0);
      else if (inc.tacS && (inc.tacA || 0) + 1 < Bs.length) tacSecSwitch(inc, (inc.tacA || 0) + 1);
      else tacHistOpenOverview(inc);
    } else if (k === 'tab' && !e.shiftKey && tacSecKnownN(inc) > 1) {
      const next = ((inc.tacA || 0) + 1) % tacSecKnownN(inc);
      tacSecSwitch(inc, next);
    } else {
      const idle = (inc.tac ? inc.tac.sq : []).filter(
        (q) => (q.task === 'idle' || q.task === 'hold') && !q.down && !q.gone,
      );
      if (idle.length) {
        const curIdx = idle.findIndex((q) => q.u === TAC.sq);
        const nxt = idle[(curIdx + 1) % idle.length];
        tacSel(inc.tac, nxt.u);
      } else {
        msg = '目前沒有待命中的小組';
      }
    }
  } else if (k === ' ') {
    e.preventDefault();
    tacPauseToggle();
  } else if (k === '0') {
    tacTicToggle(inc.tac);
  } else if (/^[1-9]$/.test(k)) {
    const q = inc.tac && inc.tac.sq[+k - 1];
    if (q) tacSel(inc.tac, q.u);
  } else if (k === '[' || k === 'pagedown') {
    e.preventDefault();
    tacFloor(inc.tac, -1);
  } else if (k === ']' || k === 'pageup') {
    e.preventDefault();
    tacFloor(inc.tac, 1);
  } else if (TAC_KEYS[k]) {
    msg = '';
    tacCmd(TAC_KEYS[k]);
  } else return;
  tTopH = tWarnH = tBotH = '';
  tacUI();
});
