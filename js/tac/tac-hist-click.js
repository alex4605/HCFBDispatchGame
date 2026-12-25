// 歷史火場：底部指揮列、手機停靠列與點擊處理（自 tac-hist-ui.js 拆出）
'use strict';

// ===== 總指揮總覽：底部精簡指揮列 HTML =====
function tacHistBotHTML(inc) {
  const H = tacHistEnsure(inc);
  tacHistMapEnsure(inc);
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
    tacQuickDock(inc, null) +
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

/** 歷史性案件的按鈕；處理完由 tac-click.js 重畫 @type {Record<string, (v: any, inc: any, B: any) => any>} */
const TAC_HIST_CLICK = {
  thov(v, inc) {
    tacHistOpenOverview(inc);
  },
  thotab(v, inc) {
    const H = tacHistEnsure(inc);
    if (H) H.ovTab = v;
  },
  thstn(v, inc) {
    tacHistOpenStation(inc, v);
  },
  thlv(v, inc) {
    if (tacHistReady(inc)) tacHistDeclare(inc);
  },
  thsplit(v, inc) {
    tacSecSplit(inc);
  },
  thdep(v, inc) {
    const H = tacHistEnsure(inc);
    if (H) H.depOn = !(H.depOn ?? tacSecRaw(inc).filter((u) => u.st === 'work' && u.tsec !== -1).length <= 6);
  },
  thsv(v, inc) {
    tacHistSurvey(inc, v);
  },
  thdrag(v, inc) {
    const H = tacHistEnsure(inc);
    if (H && H.map) {
      H.map.selStn = H.map.selStn === v ? null : v;
      if (H.routes) H.routes.mode = null;
      // 手機：選好站點就收起面板，讓玩家直接點地圖空間
      if (H.map.selStn && tacMob()) TAC.mPane = '';
      const meta = tacHistStnMeta(v);
      msg = H.map.selStn
        ? '已選取「' + (meta ? meta.n : v) + '」，請點選地圖上的綠色可設空間或直接拖曳放置'
        : '已取消站點選取';
    }
  },
  thplace(v, inc) {
    const [stnKey, spId] = String(v).split(':');
    if (tacHistPlaceStation(inc, stnKey, spId)) {
      const H = tacHistEnsure(inc);
      if (H && H.map) H.map.selStn = null;
    }
  },
  thrm(v, inc) {
    tacHistRemoveStation(inc, v);
  },
  thpol(v, inc) {
    const [spId, dStr] = String(v).split(':');
    tacHistAdjPolice(inc, spId, +dStr);
  },
  thambmode(v, inc) {
    tacHistSetAmbMode(inc, v);
  },
  thrauto(v, inc) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.mode = null;
      H.routes._anchorMode = null;
      tacHistRouteAutoOne(inc, 'out', true);
      if (tacHistSpaceOf(inc, 'treat2')) tacHistRouteAutoOne(inc, 'out2', true);
      tacHistRouteAutoOne(inc, 'in', true);
      tacHistRouteAutoOne(inc, 'fireIn', true);
      H.routes.auto = 1;
      tacHistRouteEval(inc);
      msg = '⚡ 已自動補全消救／救護與醫療站後送動線：' + (H.routes.metrics ? H.routes.metrics.status : '');
    }
  },
  thtrfa(v, inc) {
    tacHistAutoPostTraffic(inc);
  },
  thpolreq(v, inc) {
    tacHistReqPolSup(inc, v);
  },
  thrmode(v, inc) {
    const H = tacHistEnsure(inc);
    if (H && H.routes) {
      H.routes.mode = H.routes.mode === v ? null : v;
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
  },
  thrclr(v, inc) {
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
  },
  thmreg(v, inc) {
    tacHistMedRegister(inc, +v);
  },
  thmregall(v, inc) {
    tacHistMedRegAll(inc);
  },
  thmhosp(v, inc) {
    const [pid, hi] = String(v).split(':').map(Number);
    tacHistMedSetHosp(inc, pid, hi);
  },
  thmpol(v, inc) {
    tacHistMedSetPolicy(inc, v);
  },
  thmtab(v, inc) {
    const H = tacHistEnsure(inc);
    if (H && H.med) H.med.medTab = v;
  },
  thmboost(v, inc) {
    tacHistMedBoostTreat(inc, +v);
  },
  thmord(v, inc) {
    const [pid, dir] = String(v).split(':').map(Number);
    tacHistMedMoveOrder(inc, pid, dir);
  },
  thmpair(v, inc) {
    tacHistMedTogglePair(inc, +v);
  },
  thminc(v, inc) {
    tacHistMediaIncPick(inc, +v);
  },
  thfam(v, inc) {
    tacHistFamilyProcess(inc);
  },
  thlz(v, inc) {
    tacHistLzCall(inc);
  },
  thvol(v, inc) {
    const [role, dStr] = String(v).split(':');
    tacHistVolAssign(inc, role, +dStr);
  },
  thsrole(v, inc) {
    tacHistToggleRoleAll(inc, v);
  },
  threst(v, inc) {
    tacHistRecallFatigued(inc);
  },
  thauto(v, inc) {
    tacHistAutoUpwind(inc);
  },
  thmorg(v, inc) {
    tacHistToggleMorgue(inc);
  },
  thpress(v, inc) {
    tacHistPressPick(inc, +v);
  },
  thtake(v, inc) {
    tacHistSetCmd(inc, +v, 'player');
  },
  thai(v, inc) {
    tacHistSetCmd(inc, +v, 'ai');
  },
  thsend(v, inc) {
    const [uid, sIdx] = String(v).split(':').map(Number);
    tacHistSendFromStage(inc, uid, sIdx);
  },
  thret(v, inc) {
    tacHistRecallToStage(inc, +v);
  },
  thbal(v, inc) {
    tacHistBalanceStage(inc);
  },
  thhold(v, inc) {
    const H = tacHistEnsure(inc);
    if (H) {
      H.stageHold = H.stageHold ? 0 : 1;
      msg = H.stageHold ? '新到增援車輛將先進入待命集結區' : '新到增援車輛將直接編入分區';
      if (!H.stageHold && tacHistStageUnits(inc).length) tacHistBalanceStage(inc);
    }
  },
};
