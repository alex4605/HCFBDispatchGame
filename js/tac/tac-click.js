// 戰術畫面的按鈕（data-* 分派）與鍵盤快捷鍵
'use strict';

// 戰術畫面的按鈕：點擊時依 data-* 屬性分派（新增時加進 TAC_CLICK）
const TAC_CLICK = [
  'tdec',
  'tall',
  'tmall',
  'tpow',
  'tdcm',
  'tdcs',
  'tdw',
  'tsop',
  'talarm',
  'tunsop',
  'tsug',
  'tsugall',
  'tidle',
  'tbmin',
  'tfin',
  'tsys',
  'troe',
  'troeopen',
  'tfl',
  'ttab',
  'tsq',
  'tord',
  'tpause',
  'texit',
  'thand',
  'tabdrill',
  'tamb',
  'tstn',
  'trole',
  'task',
  'treq',
  'tlv',
  'telev',
  'tspd',
  'tsnd',
  'ttic',
  'text',
  'tret',
  'twsp',
  'troad',
  'tap',
  'tepa',
  'tma',
  'tpg',
  'trbrief',
  'tstrat',
  'tsec',
  'tsecmv',
  'thov',
  'thtake',
  'thai',
  'thsend',
  'thret',
  'thbal',
  'thhold',
  'thotab',
  'thauto',
  'thlv',
  'thsv',
  'thmorg',
  'thsup',
  'thpress',
  'thstn',
  'thdrag',
  'thplace',
  'thrm',
  'thpol',
  'thrmode',
  'thrclr',
  'thmreg',
  'thmregall',
  'thmhosp',
  'thmpol',
  'thmtab',
  'thmboost',
  'thmord',
  'thmpair',
  'thminc',
  'thfam',
  'thlz',
  'thvol',
  'thsrole',
  'threst',
  'thambmode',
  'thrauto',
  'thtrfa',
  'thpolreq',
  'tsfx',
  'thelp',
  'tmpane',
  'tmcancel',
];
const TAC_CLICK_SEL = TAC_CLICK.map((k) => '[data-' + k + ']').join(',');
document.getElementById('tac').addEventListener('click', (e) => {
  const b = evEl(e).closest(TAC_CLICK_SEL);
  if (!b) return;
  const D = b.dataset;
  if (D.tmpane) {
    TAC.mPane = TAC.mPane === D.tmpane ? '' : D.tmpane;
    tTopH = tBotH = tSideH = '';
    tacUI();
    requestAnimationFrame(sizeTac);
    return;
  }
  if (D.tmcancel) {
    TAC.ord = null;
    TAC.guideTgt = null;
    TAC.pin = null;
    TAC.hov = null;
    msg = '已取消目標選擇';
    tBotH = '';
    tacUI();
    return;
  }
  msg = '';
  const ic = S.inc.find((i) => i.id === TAC.id);
  if (ic && ic.tac) {
    const B = ic.tac;
    if (D.tamb) tacAmbReq(ic, B);
    if (D.tsys) tacSysTog(ic, B, D.tsys);
    if (D.task) tacAsk(ic, B, D.task);
    if (D.treq) tacReinf(ic, B, D.treq);
    if (D.tlv) tacUpgradeLv(ic, B, +D.tlv);
    if (D.tepa) epaCall(ic);
    if (D.text) tacExtCall(ic, B, D.text);
    if (D.tret) tacRetTog(ic, +D.tret);
    if (D.tma) maCall(ic, D.tma);
    if (D.twsp) {
      msg = wspClick(ic, D.twsp) || '供水鏈已調整';
      tSideH = '';
    }
    if (tacHistClick(ic, D)) {
      tTopH = tWarnH = tBotH = tSideH = '';
      tacUI();
      return;
    }
    if (D.tsec !== undefined) {
      if (ic.tacS) tacSecSwitch(ic, +D.tsec);
      else tacHistInspect(ic, +D.tsec);
      tacUI();
      return;
    }
    if (D.tsecmv !== undefined) tacSecMove(ic, B, +D.tsecmv);
    if (D.telev && B.elev && !B.elOn && !(B.elT > 0)) {
      B.elT = 10;
      radio(ic, '受理', '消防專用升降機切換消防模式中。');
    }
  }
  if (D.tspd) {
    TAC.spd = +D.tspd;
  }
  if (D.troad) {
    TAC.road = !TAC.road;
    TAC.rv = null;
    tTopH = '';
    tacUI();
    return;
  }
  if (D.ttic) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) tacTicToggle(ic.tac);
    tTopH = '';
    tacUI();
    return;
  }
  if (D.tsnd) {
    sirenToggle();
    sfxSyncHeaderBtn();
    tTopH = '';
    tacUI();
    return;
  }
  if (D.tsfx) {
    sfxPopToggle();
    return;
  }
  if (D.thelp) {
    helpToggle();
    return;
  }
  if (D.troeopen) {
    roeOpen('inc');
    return;
  }
  if (D.troe) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) {
      ic.tac.roe = D.troe;
      ic.tac.roeSet = 1;
      tacRoe(ic.tac).entryMode = D.troe;
      const desc =
        D.troe === 'dctrl'
          ? '門控進入（在門口反覆開關門、短促射水冷卻後才進去；較慢，悶燒空間不易爆燃）'
          : '破壞進入（較快，悶燒空間容易爆燃）';
      radio(ic, '受理', '進入方式 ROE：' + desc + '。');
      tBotH = '';
    }
  }
  if (D.tap) {
    TAC.autoPause = !TAC.autoPause;
  }
  if (D.tbmin) {
    TAC.bmin = !TAC.bmin;
    tBotH = '';
    tacUI();
    return;
  }
  if (ic && ic.tac) {
    const B = ic.tac;
    if (D.tstn) {
      if (B.st[D.tstn]) {
        tacStnClose(ic, B, D.tstn);
        if (D.tstn === 'air') B.airOff = 1;
        if (D.tstn === 'icp') B.icpOff = 1;
        if (D.tstn === 'stage') (B.staffOff || (B.staffOff = {})).stage = 1;
      } else {
        if (D.tstn === 'icp') B.icpOff = 0;
        if (D.tstn === 'stage' && B.staffOff) delete B.staffOff.stage;
        tacStnOpen(ic, B, D.tstn);
      }
    }
    if (D.trole) {
      const nxt = !B.role[D.trole];
      if (!nxt) (B.staffOff || (B.staffOff = {}))[D.trole] = 1;
      else if (B.staffOff) delete B.staffOff[D.trole];
      tacRoleSet(ic, B, D.trole, nxt);
    }
    if (D.talarm && !B.alarmOff) {
      const q = B.sq.find((x) => x.f >= 0 && !x.down);
      B.alarmOff = 1;
      radio(ic, q ? q.cs : '現場', '住警器已按下靜音，警報解除，現場通訊恢復清楚。');
    }
    if (D.tsop) {
      B.sop = B.sop === 1 ? 2 : B.sop === 2 ? 0 : 1;
      if (!B.sop) for (const q of B.sq) q.pc = 1;
      radio(
        ic,
        '指揮官',
        B.sop === 1
          ? '各組依到場標準作業（SOP）行動，另有指示再下令。'
          : B.sop === 2
            ? 'SOP 只管安全與後勤（佔水、救護、RIT），攻擊與搜索由指揮官下令。'
            : '取消 SOP，各組待命，等指揮官下令。',
      );
    }
    if (D.tunsop) {
      const id = /^\d+$/.test(D.tunsop) ? +D.tunsop : D.tunsop,
        q = B.sq.find((x) => x.u === id);
      if (q) {
        q.pc = 0;
        q.pcI = 0;
        msg = q.cs + ' 已交回 SOP 接手';
        radio(ic, '指揮官', q.cs + ' 交回標準作業（SOP）自動調度。');
      }
    }
    if (D.tsug) {
      const q = B.sq.find((x) => x.u === TAC.sq);
      if (q && !tacDoSuggest(ic, B, q)) msg = q.cs + '：目前沒有合適的建議任務';
    }
    if (D.tsugall) {
      let n = 0;
      for (const q of tacIdleQ(ic, B)) if (tacDoSuggest(ic, B, q)) n++;
      msg = n ? '已套用 ' + n + ' 組建議任務' : '目前沒有合適的建議任務';
    }
    if (D.tidle) {
      const l = tacIdleQ(ic, B);
      if (l.length) {
        const i = l.findIndex((q) => q.u === TAC.sq);
        tacSel(B, l[(i + 1) % l.length].u);
      }
    }
    if (D.tfin) tacFinishGo(ic, B, D.tfin);
    if (D.tdcm) {
      const d = tacDcn(B);
      d.mode = d.mode === 'dry' ? 'wet' : 'dry';
      radio(
        ic,
        '除污站',
        '除污方式改為' + (d.mode === 'dry' ? '乾除污（脫除外層防護衣、刷除、吸附）' : '濕除污（沖淋、中和）') + '。',
      );
    }
    if (D.tdcs) {
      const d = tacDcn(B),
        ss = ['n', 'e', 's', 'w'];
      if (ss.length) {
        d.side = ss[(ss.indexOf(d.side) + 1) % ss.length];
        if (B.st.decon) B.st.decon.side = d.side;
        radio(
          ic,
          '除污站',
          '除污站移到' + TAC_SDN[d.side] + '側' + (tacDownSide(B, d.side) ? '（下風處！）' : '') + '。',
        );
      }
    }
    if (D.tdw) tacDwSet(ic, B, D.tdw);
    if (D.tdec !== undefined) tacDecPick(ic, B, +D.tdec);
    if (D.tmall) {
      TAC.mAll = !TAC.mAll;
      tBotH = '';
    }
    if (D.tall) {
      TAC.allCmd = !TAC.allCmd;
      tBotH = '';
    }
    if (D.tpow) tacPowReq(ic, B);
    if (D.tpg && B.psych) {
      tacPsychPickGuide(B, D.tpg);
    }
  }
  if (D.ttab) {
    TAC.tab = D.ttab;
    tacUI();
    return;
  }
  if (D.tstrat) {
    TAC.stratOp = !TAC.stratOp;
    tacUI();
    return;
  }
  if (D.trbrief !== undefined) {
    trainFold(D.trbrief);
    tacUI();
    return;
  }
  if (D.tfl) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) {
      tacFloor(ic.tac, +D.tfl);
      tacUI();
    }
    return;
  }
  if (D.texit) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.hist) {
      const now = Date.now();
      if (ic.hist.exitArmAt && now < ic.hist.exitArmAt) {
        ic.hist.exitArmAt = 0;
        tacClose();
        return;
      }
      ic.hist.exitArmAt = now + 4000;
      msg = '防誤觸確認：4 秒內再點一次「返回指揮中心」即可離開歷史性案件';
      tTopH = '';
      tacUI();
      setTimeout(() => {
        if (ic && ic.hist && ic.hist.exitArmAt && Date.now() >= ic.hist.exitArmAt) {
          ic.hist.exitArmAt = 0;
          tTopH = '';
          if (TAC.open && TAC.id === ic.id) tacUI();
        }
      }, 4100);
      return;
    }
    tacClose();
    return;
  }
  if (D.thand) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) tacHandoff(ic, ic.tac);
    return;
  }
  if (D.tabdrill) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic) sdayAbortDrill(ic);
    return;
  }
  if (D.tpause) {
    paused = !paused;
    if (!paused) TAC.pmsg = '';
    $('btnPause').textContent = paused ? '繼續' : '暫停';
  }
  if (D.tsq) {
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc) {
      const id = /^\d+$/.test(D.tsq) ? +D.tsq : D.tsq;
      if (e.shiftKey || e.ctrlKey || e.metaKey) tacToggle(inc.tac, id);
      else tacSel(inc.tac, id);
    }
  }
  if (D.tord) tacCmd(D.tord);
  tTopH = tWarnH = tBotH = tSideH = '';
  tacUI();
});
document.addEventListener('keydown', (e) => {
  if (!TAC.open || /INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName)) return;
  if (typeof helpOn !== 'undefined' && helpOn) return;
  if (typeof sfxPopOn !== 'undefined' && sfxPopOn) return;
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (typeof roeOn !== 'undefined' && roeOn) {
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
    } else tacClose();
  } else if (k === 'tab' || k === '`') {
    e.preventDefault();
    if (k === 'tab' && !e.shiftKey && inc.hist) {
      const Bs = tacHistBoards(inc);
      if (inc.hist.view === 'ov') tacHistInspect(inc, 0);
      else if (inc.tacS && (inc.tacA || 0) + 1 < Bs.length) tacSecSwitch(inc, (inc.tacA || 0) + 1);
      else tacHistOpenOverview(inc);
    } else if (k === 'tab' && !e.shiftKey && inc.tacS && inc.tacS.length > 1) {
      const next = ((inc.tacA || 0) + 1) % inc.tacS.length;
      tacSecSwitch(inc, next);
    } else {
      const idle = inc.tac.sq.filter((q) => (q.task === 'idle' || q.task === 'hold') && !q.down && !q.gone);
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
    paused = !paused;
    if (!paused) TAC.pmsg = '';
    $('btnPause').textContent = paused ? '繼續' : '暫停';
  } else if (k === '0') {
    tacTicToggle(inc.tac);
  } else if (/^[1-9]$/.test(k)) {
    const q = inc.tac.sq[+k - 1];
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
