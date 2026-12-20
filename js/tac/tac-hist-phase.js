// ===== 歷史性案件分階段開設：副作用層 =====
// 規則（勘查／搭設時間、洽借成敗、宣告門檻、每幀推進）在 src/sim/hist-phase.ts，
// 這裡負責無線電、訊息、預定站點進駐與自動配置。

// 已進駐且搭設完成的站點空間（效果判定用；動線規劃仍用 tacHistSpaceOf）
function tacHistLiveOf(inc, k) {
  const sp = tacHistSpaceOf(inc, k);
  return sp && tacHistRdy(sp, k) >= 1 ? sp : null;
}

function tacHistSvFail(inc, sp) {
  return histSvFail(inc.id, sp);
}

function tacHistSvActive(H) {
  return H && H.map ? histSvActive(H.map.spaces) : 0;
}

// 派員勘查／洽借某空間（人力不足時排入佇列）
function tacHistSurvey(inc, spId, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return false;
  const sp = H.map.spaces.find((s) => s.id === spId);
  if (!sp) return false;
  const sv = tacHistSvOf(sp);
  if (sv === 2) return true;
  if (sv === 3) {
    if (!silent) msg = sp.name + '：' + (TAC_HIST_SV_NO[sp.ty] || '管理單位婉拒借用') + '，請改選其他空間';
    return false;
  }
  if (!H.svQ) H.svQ = [];
  if (sv === 1 || H.svQ.includes(spId)) return true;
  if (tacHistSvActive(H) < TAC_HIST_SV_MAX) tacHistSvBegin(inc, sp, silent);
  else {
    H.svQ.push(spId);
    if (!silent) msg = '勘查人員都已外出，「' + sp.name + '」排入勘查佇列';
  }
  tSideH = tBotH = '';
  return true;
}

function tacHistSvBegin(inc, sp, silent) {
  histSvBegin(sp);
  if (!silent) tacHistSvBeginSay(inc, sp);
}

function tacHistSvBeginSay(inc, sp) {
  const how = sp.indoor || sp.special ? '並洽詢管理單位借用' : '確認場地與出入動線';
  msg = '已派員前往「' + sp.name + '」勘查（約 ' + Math.round(sp.svD) + ' 秒）';
  radio(inc, '總指揮', '派員前往「' + sp.name + '」勘查，' + how + '。');
}

// 勘查結束：回報結果、預定站點進駐（玩家預定直接進駐，自動配置則重新配置）
function tacHistSvDone(inc, sp, fail, loud) {
  const H = inc.hist;
  if (loud) {
    radio(
      inc,
      '勘查組',
      fail
        ? '「' + sp.name + '」' + (TAC_HIST_SV_NO[sp.ty] || '管理單位婉拒借用') + '，無法使用，請改選其他空間。'
        : '「' +
            sp.name +
            '」勘查完成' +
            (sp.indoor || sp.special ? '，管理單位同意借用' : '') +
            '，可容納 ' +
            sp.size +
            ' 處站點。',
    );
  }
  const W = H.want || {};
  let reAuto = 0;
  for (const k of Object.keys(W)) {
    const w = W[k];
    if (w.sp !== sp.id) continue;
    delete W[k];
    if (w.auto) reAuto = 1;
    else if (!fail) tacHistPlaceStation(inc, k, sp.id, !loud);
    else if (loud) {
      const meta = tacHistStnMeta(k);
      msg = '「' + (meta ? meta.n : k) + '」預定地「' + sp.name + '」無法借用，請改選其他空間';
    }
  }
  if (reAuto && typeof tacHistAutoPlanMap === 'function') tacHistAutoPlanMap(inc, true);
  tTopH = tSideH = tBotH = '';
}

// 預定站點（空間勘查完成後自動進駐）
function tacHistWant(inc, k, spId, auto) {
  const H = inc.hist;
  if (!H.want) H.want = {};
  H.want[k] = { sp: spId, auto: auto ? 1 : 0 };
  return tacHistSurvey(inc, spId, !!auto);
}

// 災情指標與是否建議宣告
function tacHistEscInfo(inc) {
  const H = inc.hist;
  const Bs = tacHistBoards(inc);
  const vic = Bs.reduce((a, B) => a + (B.vtot || 0), 0);
  const staged = typeof tacHistStageUnits === 'function' ? tacHistStageUnits(inc).length : 0;
  const big = inc.k === 'terror' || !!inc.mci || Bs.length >= 3;
  const o = { secs: Bs.length, vic, staged, big, t: (H && H.lvT) || 0 };
  return { secs: o.secs, vic, staged, rec: histEscRec(o) };
}

// 宣告提升為歷史性案件
function tacHistDeclare(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H || tacHistLv(H) >= 1) return false;
  H.lv = 1;
  H.lvAt = S.t;
  // 市府應變中心開設，警察局加派一組管制警力
  const P = typeof tacHistPolSupEnsure === 'function' ? tacHistPolSupEnsure(inc) : null;
  if (P) P.baseBonus = (P.baseBonus || 0) + 1;
  radio(
    inc,
    '總指揮',
    '宣告提升為歷史性案件：請求市府災害應變中心開設，警察局、衛生局及志工團體進駐；周邊空間由總指揮統一徵用。',
  );
  if (!silent) msg = '📣 已宣告歷史性案件：可開設氣瓶區、聯訪處、家屬區、遺體暫置處、降落場並申請保安大隊';
  tTopH = tSideH = tBotH = '';
  return true;
}

// 每幀推進：自動宣告（背景 AI）、勘查倒數、勘查佇列、站點搭設
function tacHistPhaseStep(inc, dt, activePlayer) {
  const H = inc.hist;
  if (!H || !H.map || dt <= 0) return;
  if (tacHistLv(H) < 1) {
    H.lvT = (H.lvT || 0) + dt;
    if (!activePlayer && H.lvT >= TAC_HIST_AUTO_DECLARE_T) tacHistDeclare(inc, true);
  }
  if (!H.svQ) H.svQ = [];
  const loud = !!activePlayer;
  for (const e of histPhaseAdvance(inc.id, H.map.spaces, H.svQ, dt)) {
    if (e.t === 'svDone') tacHistSvDone(inc, e.sp, e.fail, loud);
    else if (e.t === 'svStart') {
      if (loud) tacHistSvBeginSay(inc, e.sp);
    } else if (e.t === 'built') {
      const meta = tacHistStnMeta(e.k);
      if (loud) radio(inc, meta ? meta.n : e.k, '已於「' + e.sp.name + '」完成開設，開始運作。');
      tTopH = tSideH = tBotH = '';
    }
  }
}

// 進行中的勘查／搭設清單（給「下一步」卡顯示）
function tacHistPhaseProg(inc) {
  const H = inc.hist;
  const out = [];
  if (!H || !H.map) return out;
  const W = H.want || {};
  for (const sp of H.map.spaces) {
    if (sp.sv === 1) {
      const ks = Object.keys(W).filter((k) => W[k].sp === sp.id);
      out.push(
        '🔍 勘查' +
          sp.name +
          ' ' +
          Math.round(((sp.svT || 0) / (sp.svD || 30)) * 100) +
          '%' +
          (ks.length ? '（預定 ' + ks.map((k) => tacHistStnMeta(k)?.sh || k).join('、') + '）' : ''),
      );
    }
    for (const k of sp.stations) {
      const r = tacHistRdy(sp, k);
      if (r < 1) out.push('🏗 ' + (tacHistStnMeta(k)?.sh || k) + ' 搭設 ' + Math.round(r * 100) + '%');
    }
  }
  const qN = (H.svQ || []).length;
  if (qN) out.push('⏳ 另 ' + qN + ' 處待勘查');
  return out;
}

// 測試／除錯用：立即完成所有勘查與搭設
function tacHistFinishAll(inc) {
  const H = inc && inc.hist;
  if (!H || !H.map) return;
  if (tacHistLv(H) < 1) tacHistDeclare(inc, true);
  for (let i = 0; i < 6; i++) {
    if (H.svQ) {
      for (const id of H.svQ.splice(0)) {
        const sp = H.map.spaces.find((s) => s.id === id);
        if (sp && tacHistSvOf(sp) === 0) histSvBegin(sp);
      }
    }
    const act = H.map.spaces.filter((s) => s.sv === 1);
    if (!act.length) break;
    for (const sp of act) {
      const fail = tacHistSvFail(inc, sp);
      sp.sv = fail ? 3 : 2;
      sp.svT = sp.svD;
      tacHistSvDone(inc, sp, fail, false);
    }
  }
  for (const sp of H.map.spaces) {
    if (!sp.rdy) continue;
    for (const k of Object.keys(sp.rdy)) sp.rdy[k] = 1;
  }
  tacHistSyncStations(inc);
}
