// 歷史火場：底部指揮列、手機停靠列與點擊處理（自 tac-hist-ui.js 拆出）
'use strict';

// ===== 總指揮總覽：底部精簡指揮列 HTML =====
function tacHistBotHTML(inc) {
  const H = tacHistEnsure(inc);
  if (typeof tacHistMapEnsure === 'function') tacHistMapEnsure(inc);
  const staged = tacHistStageUnits(inc);
  const medQ = H.med ? H.med.queue.length : 0;
  const medSp = tacHistSpaceOf(inc, 'treat');
  const routeTxt = H.routes && H.routes.metrics ? H.routes.metrics.status : '尚未規劃進出場路線';
  return (
    '<div class="th-bot">' +
    '<div class="th-bot-l"><b>🏛 總指揮模式</b><span>' +
    esc('🅿 集結 ' + staged.length + ' 車 · 🚑 ' + routeTxt + ' · 🩺 待送 ' + medQ + ' 名') +
    '</span></div>' +
    '<div class="th-bot-r">' +
    '<button data-thauto="1" title="一鍵依風向與空間參數完成全戰區站點配置與單向救護動線">🧭 智慧配置</button>' +
    (medSp ? '<button data-thstn="treat">🩺 醫療站 2D' + (medQ ? ' (' + medQ + ')' : '') + '</button>' : '') +
    '</div></div>' +
    tacHistMobDockHTML(inc, staged)
  );
}

// 手機版總覽底部觸控 Dock：下一步一行＋進行中進度＋常用四鍵（指揮面板／智慧配置／分派／工具）
function tacHistMobDockHTML(inc, staged) {
  const st = tacHistNextSteps(inc);
  const prog = tacHistPhaseProg(inc);
  const s = st[0];
  const mp = TAC.mPane || '';
  const urg = !!(s && s.urg);
  return (
    '<div class="tmob-dock th-mdock mob-only">' +
    (s
      ? '<div class="th-mnext' +
        (urg ? ' urg' : '') +
        '"><span><i>' +
        (urg ? '⚠' : '👉') +
        '</i>' +
        esc(s.t) +
        '</span>' +
        (s.b ? '<button ' + s.b + '>' + s.bl + '</button>' : '') +
        '</div>'
      : '') +
    (prog.length ? '<div class="th-mprog">' + esc(prog.slice(0, 2).join(' · ')) + '</div>' : '') +
    '<div class="tmob-bar">' +
    '<button data-tmpane="side" class="' +
    (mp === 'side' ? 'on' : '') +
    (urg ? ' alert' : '') +
    '">📋 指揮面板' +
    (urg ? '<b class="bdg urg">!</b>' : '') +
    '</button>' +
    '<button data-thauto="1">🧭 智慧配置</button>' +
    '<button data-thbal="1"' +
    (staged.length ? '' : ' disabled') +
    '>⚡ 分派' +
    (staged.length ? '<b class="bdg">' + staged.length + '</b>' : '') +
    '</button>' +
    '<button data-tmpane="tools" class="' +
    (mp === 'tools' ? 'on' : '') +
    '">⚙ 工具</button>' +
    '</div></div>'
  );
}

// 手機窄螢幕（與 CSS 斷點 820px 一致）
function tacMob() {
  return isPhone();
}

// 歷史性案件按鈕點擊處理（供 tac-view.js 統一分派）
function tacHistClick(inc, D) {
  if (!inc || !inc.tac) return false;
  if (D.thov) {
    tacHistOpenOverview(inc);
    return true;
  }
  if (D.thotab) {
    const H = tacHistEnsure(inc);
    if (H) H.ovTab = D.thotab;
    return true;
  }
  if (D.thstn) {
    if (typeof tacHistOpenStation === 'function') tacHistOpenStation(inc, D.thstn);
    return true;
  }
  if (D.thlv) {
    tacHistDeclare(inc);
    return true;
  }
  if (D.thsv) {
    tacHistSurvey(inc, D.thsv);
    return true;
  }
  if (D.thdrag) {
    const H = tacHistEnsure(inc);
    if (H && tacHistLocked(H, D.thdrag)) {
      const meta = tacHistStnMeta(D.thdrag);
      msg = '「' + (meta ? meta.n : D.thdrag) + '」須宣告歷史性案件後才能開設';
      return true;
    }
    if (H && H.map) {
      H.map.selStn = H.map.selStn === D.thdrag ? null : D.thdrag;
      if (H.routes) H.routes.mode = null;
      // 手機：選好站點就收起面板，讓玩家直接點地圖空間
      if (H.map.selStn && tacMob()) TAC.mPane = '';
      const meta = tacHistStnMeta(D.thdrag);
      msg = H.map.selStn
        ? '已選取「' + (meta ? meta.n : D.thdrag) + '」，請點選地圖上的綠色可設空間或直接拖曳放置'
        : '已取消站點選取';
    }
    return true;
  }
  if (D.thplace) {
    const [stnKey, spId] = String(D.thplace).split(':');
    if (tacHistPlaceStation(inc, stnKey, spId)) {
      const H = tacHistEnsure(inc);
      if (H && H.map) H.map.selStn = null;
    }
    return true;
  }
  if (D.thrm) {
    tacHistRemoveStation(inc, D.thrm);
    return true;
  }
  if (D.thpol) {
    const [spId, dStr] = String(D.thpol).split(':');
    tacHistAdjPolice(inc, spId, +dStr);
    return true;
  }
  if (D.thambmode) {
    if (typeof tacHistSetAmbMode === 'function') tacHistSetAmbMode(inc, D.thambmode);
    return true;
  }
  if (D.thrauto) {
    const H = tacHistEnsure(inc);
    if (H && H.routes && typeof tacHistRouteAutoOne === 'function') {
      H.routes.mode = null;
      H.routes._anchorMode = null;
      tacHistRouteAutoOne(inc, 'out', true);
      if (tacHistSpaceOf(inc, 'treat2')) tacHistRouteAutoOne(inc, 'out2', true);
      tacHistRouteAutoOne(inc, 'in', true);
      tacHistRouteAutoOne(inc, 'fireIn', true);
      tacHistRouteEval(inc);
      msg = '⚡ 已自動補全消救／救護與醫療站後送動線：' + (H.routes.metrics ? H.routes.metrics.status : '');
      tSideH = tBotH = '';
    }
    return true;
  }
  if (D.thtrfa) {
    if (typeof tacHistAutoPostTraffic === 'function') tacHistAutoPostTraffic(inc);
    return true;
  }
  if (D.thpolreq) {
    if (typeof tacHistReqPolSup === 'function') tacHistReqPolSup(inc, D.thpolreq);
    return true;
  }
  if (D.thrmode) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.mode = H.routes.mode === D.thrmode ? null : D.thrmode;
      H.routes._anchorMode = null;
      if (H.map) H.map.selStn = null;
      const modeHints = {
        fireIn: '🚒 請點擊起訖道路格（或按住拖曳）規劃【消救進場道】（聯外入口 → 集結區）',
        in: '🚑 請點擊起訖道路格（或按住拖曳）規劃【救護進場／接駁道】（入口／集結 → 醫療站）',
        out: '🏥 請點擊起訖道路格（或按住拖曳）規劃【主醫療站①出場往醫院道】',
        out2: '🏥 請點擊起訖道路格（或按住拖曳）規劃【第二醫療站②出場往醫院道】',
      };
      msg = modeHints[H.routes.mode] || '已結束路線繪製模式';
    }
    return true;
  }
  if (D.thrclr) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.fireIn = [];
      H.routes.inbound = [];
      H.routes.outbound = [];
      H.routes.outbound2 = [];
      H.routes.mode = null;
      H.routes._anchorMode = null;
      tacHistRouteEval(inc);
      msg = '已清除全部消救與救護後送動線';
    }
    return true;
  }
  if (D.thmreg !== undefined) {
    tacHistMedRegister(inc, +D.thmreg);
    return true;
  }
  if (D.thmregall) {
    tacHistMedRegAll(inc);
    return true;
  }
  if (D.thmhosp) {
    const [pid, hi] = String(D.thmhosp).split(':').map(Number);
    tacHistMedSetHosp(inc, pid, hi);
    return true;
  }
  if (D.thmpol) {
    tacHistMedSetPolicy(inc, D.thmpol);
    return true;
  }
  if (D.thmtab) {
    const H = tacHistEnsure(inc);
    if (H && H.med) H.med.medTab = D.thmtab;
    return true;
  }
  if (D.thmboost !== undefined) {
    if (typeof tacHistMedBoostTreat === 'function') tacHistMedBoostTreat(inc, +D.thmboost);
    return true;
  }
  if (D.thmord) {
    const [pid, dir] = String(D.thmord).split(':').map(Number);
    if (typeof tacHistMedMoveOrder === 'function') tacHistMedMoveOrder(inc, pid, dir);
    return true;
  }
  if (D.thmpair !== undefined) {
    if (typeof tacHistMedTogglePair === 'function') tacHistMedTogglePair(inc, +D.thmpair);
    return true;
  }
  if (D.thminc !== undefined && typeof tacHistMediaIncPick === 'function') {
    tacHistMediaIncPick(inc, +D.thminc);
    return true;
  }
  if (D.thfam && typeof tacHistFamilyProcess === 'function') {
    tacHistFamilyProcess(inc);
    return true;
  }
  if (D.thlz && typeof tacHistLzCall === 'function') {
    tacHistLzCall(inc, D.thlz);
    return true;
  }
  if (D.thvol && typeof tacHistVolAssign === 'function') {
    const [role, dStr] = String(D.thvol).split(':');
    tacHistVolAssign(inc, role, +dStr);
    return true;
  }
  if (D.thsrole) {
    if (typeof tacHistToggleRoleAll === 'function') tacHistToggleRoleAll(inc, D.thsrole);
    return true;
  }
  if (D.threst) {
    if (typeof tacHistRecallFatigued === 'function') tacHistRecallFatigued(inc);
    return true;
  }
  if (D.thauto) {
    tacHistAutoUpwind(inc);
    return true;
  }
  if (D.thmorg) {
    tacHistToggleMorgue(inc);
    return true;
  }
  if (D.thsup) {
    tacHistReqSupply(inc);
    return true;
  }
  if (D.thpress !== undefined && typeof tacHistPressPick === 'function') {
    tacHistPressPick(inc, +D.thpress);
    return true;
  }
  if (D.thtake !== undefined) {
    tacHistSetCmd(inc, +D.thtake, 'player');
    return true;
  }
  if (D.thai !== undefined) {
    tacHistSetCmd(inc, +D.thai, 'ai');
    return true;
  }
  if (D.thsend) {
    const [uid, sIdx] = String(D.thsend).split(':').map(Number);
    tacHistSendFromStage(inc, uid, sIdx);
    return true;
  }
  if (D.thret !== undefined) {
    tacHistRecallToStage(inc, +D.thret);
    return true;
  }
  if (D.thbal) {
    tacHistBalanceStage(inc);
    return true;
  }
  if (D.thhold) {
    const H = tacHistEnsure(inc);
    if (H) {
      H.stageHold = H.stageHold ? 0 : 1;
      msg = H.stageHold ? '新到增援車輛將先進入待命集結區' : '新到增援車輛將直接編入分區';
      if (!H.stageHold && tacHistStageUnits(inc).length) tacHistBalanceStage(inc);
    }
    return true;
  }
  return false;
}
